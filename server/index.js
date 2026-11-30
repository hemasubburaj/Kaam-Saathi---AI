import 'dotenv/config';import express from 'express';import mongoose from 'mongoose';import bcrypt from 'bcryptjs';import jwt from 'jsonwebtoken';import cors from 'cors';import PDFDocument from 'pdfkit';
import {User,Workplace,Attendance,Payment,Leave,Audit} from './models.js';
const SECRET=process.env.JWT_SECRET;if(!SECRET)throw new Error('Set JWT_SECRET');
const AI=!!process.env.OPENAI_API_KEY;
const app=express();app.use(cors());app.use(express.json());
const err=(m,status=400)=>Object.assign(new Error(m),{status});
const wrap=f=>(q,s,n)=>Promise.resolve(f(q,s,n)).catch(e=>s.status(e.status||500).json({error:e.message}));
const auth=(...roles)=>wrap(async(q,s,n)=>{let p;try{p=jwt.verify((q.headers.authorization||'').slice(7),SECRET)}catch{throw err('Unauthorized',401)}
 q.user=await User.findById(p.id);if(!q.user)throw err('Unauthorized',401);if(roles.length&&!roles.includes(q.user.role))throw err('Forbidden',403);n()});
const tok=u=>({token:jwt.sign({id:u.id},SECRET,{expiresIn:'7d'}),user:{id:u.id,name:u.name,role:u.role,lang:u.lang,verified:u.verified}});
const mins=t=>{if(!/^\d{1,2}:\d{2}$/.test(t||''))throw err('Time must be HH:MM');const[h,m]=t.split(':').map(Number);return h*60+m};
const calc=(start,end)=>{const d=mins(end)-mins(start);if(d<=0)throw err('End must be after start');const hours=+(d/60).toFixed(2);return{hours,overtime:Math.max(0,+(hours-8).toFixed(2))}};
const okDate=d=>{if(!/^\d{4}-\d{2}-\d{2}$/.test(d||''))throw err('Date must be YYYY-MM-DD');return d};
// ---- auth
app.post('/api/auth/register',wrap(async(q,s)=>{const{name,phone,password,lang}=q.body;if(!name||!/^\d{10}$/.test(phone||'')||(password||'').length<6)throw err('Name, 10-digit phone, password(6+) required');
 if(await User.findOne({phone}))throw err('Phone already registered',409);s.json(tok(await User.create({name,phone,lang,hash:await bcrypt.hash(password,10)})))}));
app.post('/api/auth/login',wrap(async(q,s)=>{const u=await User.findOne({phone:q.body.phone});if(!u||!await bcrypt.compare(q.body.password||'',u.hash))throw err('Invalid credentials',401);s.json(tok(u))}));
app.get('/api/me',auth(),(q,s)=>s.json(tok(q.user).user));
// ---- workplaces
app.get('/api/workplaces',auth('worker'),wrap(async(q,s)=>s.json(await Workplace.find({worker:q.user.id}))));
app.post('/api/workplaces',auth('worker'),wrap(async(q,s)=>{const{name,job,wageType,rate,otMultiplier}=q.body;if(!name||!['daily','hourly'].includes(wageType)||!(+rate>0))throw err('Name, wage type and agreed rate are required');
 s.json(await Workplace.create({worker:q.user.id,name,job,wageType,rate:+rate,otMultiplier:+otMultiplier||1.5}))}));
// ---- attendance
app.get('/api/attendance',auth('worker'),wrap(async(q,s)=>s.json(await Attendance.find({worker:q.user.id}).populate('workplace','name').sort({date:-1}).limit(200))));
app.post('/api/attendance',auth('worker'),wrap(async(q,s)=>{const{workplace,date,start,end,source,transcript}=q.body;okDate(date);
 if(!await Workplace.findOne({_id:workplace,worker:q.user.id}))throw err('Unknown workplace');
 s.json(await Attendance.create({worker:q.user.id,workplace,date,start,end,...calc(start,end),source:source==='voice'?'voice':'manual',transcript}))}));
app.patch('/api/attendance/:id',auth('worker'),wrap(async(q,s)=>{const a=await Attendance.findOne({_id:q.params.id,worker:q.user.id});if(!a)throw err('Not found',404);
 const start=q.body.start||a.start,end=q.body.end||a.end,date=okDate(q.body.date||a.date);Object.assign(a,{start,end,date,...calc(start,end),status:'pending'});s.json(await a.save())}));
// ---- payments
app.get('/api/payments',auth('worker'),wrap(async(q,s)=>s.json(await Payment.find({worker:q.user.id}).populate('workplace','name').sort({date:-1}))));
app.post('/api/payments',auth('worker'),wrap(async(q,s)=>{const{workplace,amount,type,date}=q.body;okDate(date);if(!(+amount>0))throw err('Amount required');
 if(!await Workplace.findOne({_id:workplace,worker:q.user.id}))throw err('Unknown workplace');s.json(await Payment.create({worker:q.user.id,workplace,amount:+amount,type:type==='advance'?'advance':'salary',date,recordedBy:q.user.id}))}));
app.patch('/api/payments/:id/dispute',auth('worker'),wrap(async(q,s)=>{const p=await Payment.findOneAndUpdate({_id:q.params.id,worker:q.user.id},{status:'disputed'},{new:true});s.json(p)}));
// ---- wage engine
async function summary(worker,month){const out=[];for(const w of await Workplace.find({worker})){
 const at=await Attendance.find({worker,workplace:w._id,date:new RegExp('^'+month),status:{$ne:'disputed'}});
 const pay=await Payment.find({worker,workplace:w._id,date:new RegExp('^'+month),status:'confirmed'});
 const hr=w.wageType==='hourly'?w.rate:w.rate/8;let expected=0,hours=0,overtime=0;
 for(const a of at){hours+=a.hours;overtime+=a.overtime;expected+=(a.hours-a.overtime)*hr+a.overtime*hr*w.otMultiplier}
 const received=pay.filter(p=>p.type==='salary').reduce((x,p)=>x+p.amount,0),advances=pay.filter(p=>p.type==='advance').reduce((x,p)=>x+p.amount,0);
 const r=n=>Math.round(n*100)/100;out.push({workplace:w.name,rate:w.rate,wageType:w.wageType,hours:r(hours),overtime:r(overtime),expected:r(expected),received,advances,pending:r(expected-received-advances)})}return out}
const month=q=>/^\d{4}-\d{2}$/.test(q.query.month||'')?q.query.month:new Date().toISOString().slice(0,7);
app.get('/api/summary',auth('worker'),wrap(async(q,s)=>s.json(await summary(q.user.id,month(q)))));
// ---- leave
app.get('/api/leave',auth('worker'),wrap(async(q,s)=>s.json(await Leave.find({worker:q.user.id}).sort({from:-1}))));
app.post('/api/leave',auth('worker'),wrap(async(q,s)=>{okDate(q.body.from);okDate(q.body.to);s.json(await Leave.create({worker:q.user.id,from:q.body.from,to:q.body.to,reason:q.body.reason}))}));
// ---- reports
app.get('/api/report.csv',auth('worker'),wrap(async(q,s)=>{const m=month(q);const at=await Attendance.find({worker:q.user.id,date:new RegExp('^'+m)}).populate('workplace','name').sort({date:1});
 s.type('text/csv').send('date,workplace,start,end,hours,overtime,status\n'+at.map(a=>[a.date,`"${a.workplace?.name}"`,a.start,a.end,a.hours,a.overtime,a.status].join(',')).join('\n'))}));
app.get('/api/report.pdf',auth('worker'),wrap(async(q,s)=>{const m=month(q),rows=await summary(q.user.id,m);const d=new PDFDocument();s.type('application/pdf');d.pipe(s);
 d.fontSize(18).text(`KaamSaathi report - ${q.user.name} - ${m}`).moveDown();
 rows.forEach(r=>d.fontSize(11).text(`${r.workplace} (${r.wageType} @ Rs ${r.rate}): ${r.hours}h (OT ${r.overtime}h) | Expected Rs ${r.expected} | Received Rs ${r.received} | Advances Rs ${r.advances} | PENDING Rs ${r.pending}`).moveDown(.5));d.end()}));
// ---- voice: transcribe -> parse -> (client confirms) -> POST /api/attendance
app.get('/api/voice/status',(q,s)=>s.json({ai:AI}));
app.post('/api/voice/transcribe',auth('worker'),express.raw({type:'*/*',limit:'10mb'}),wrap(async(q,s)=>{if(!AI)throw err('AI not configured (demo mode)',503);
 const f=new FormData();f.append('file',new Blob([q.body]),'audio.webm');f.append('model','whisper-1');
 const r=await fetch('https://api.openai.com/v1/audio/transcriptions',{method:'POST',headers:{Authorization:'Bearer '+process.env.OPENAI_API_KEY},body:f});const j=await r.json();if(!r.ok)throw err(j.error?.message||'Whisper failed',502);s.json({text:j.text})}));
const demoParse=t=>{const d={date:null,start:null,end:null,workplace:null};const tm=[...t.matchAll(/(\d{1,2})(?::(\d{2}))?\s*(am|pm)/gi)].map(m=>{let h=+m[1]%12+(m[3].toLowerCase()==='pm'?12:0);return String(h).padStart(2,'0')+':'+(m[2]||'00')});
 d.start=tm[0]||null;d.end=tm[1]||null;const now=new Date();if(/today/i.test(t))d.date=now.toISOString().slice(0,10);if(/yesterday/i.test(t))d.date=new Date(now-864e5).toISOString().slice(0,10);
 d.workplace=t;return d};
app.post('/api/voice/parse',auth('worker'),wrap(async(q,s)=>{const text=String(q.body.text||'').slice(0,1000);const wps=await Workplace.find({worker:q.user.id});let d;
 if(AI){const today=new Date().toISOString().slice(0,10);const r=await fetch('https://api.openai.com/v1/chat/completions',{method:'POST',headers:{Authorization:'Bearer '+process.env.OPENAI_API_KEY,'Content-Type':'application/json'},
  body:JSON.stringify({model:process.env.OPENAI_MODEL||'gpt-4o-mini',response_format:{type:'json_object'},messages:[{role:'system',content:`Extract attendance from Tamil/English/Hindi/mixed speech. Today is ${today}. Reply JSON {"date":"YYYY-MM-DD"|null,"start":"HH:MM"|null,"end":"HH:MM"|null,"workplace":string|null}. Use null for anything not clearly said; never guess. Known workplaces: ${wps.map(w=>w.name).join(', ')}`},{role:'user',content:text}]})});
  const j=await r.json();if(!r.ok)throw err('LLM failed',502);d=JSON.parse(j.choices[0].message.content)}else d=demoParse(text);
 const n=String(d.workplace||'').toLowerCase();
 const w=wps.find(w=>n&&(n.includes(w.name.toLowerCase())||w.name.toLowerCase().includes(n)))||(wps.length===1?wps[0]:null);
 const draft={date:d.date,start:d.start,end:d.end,workplace:w?.id||null};s.json({draft,missing:Object.keys(draft).filter(k=>!draft[k]),demo:!AI})}));
// ---- supervisor
app.get('/api/sup/records',auth('supervisor'),wrap(async(q,s)=>{const ids=(await Workplace.find({employer:q.user.id})).map(w=>w.id);s.json(await Attendance.find({workplace:{$in:ids}}).populate('workplace','name').populate('worker','name').sort({date:-1}).limit(100))}));
app.patch('/api/sup/attendance/:id',auth('supervisor'),wrap(async(q,s)=>{if(!['verified','disputed'].includes(q.body.status))throw err('Bad status');const a=await Attendance.findById(q.params.id).populate('workplace');
 if(!a||String(a.workplace.employer)!==q.user.id)throw err('Not your worker',403);a.status=q.body.status;s.json(await a.save())}));
app.post('/api/sup/payments',auth('supervisor'),wrap(async(q,s)=>{const w=await Workplace.findOne({_id:q.body.workplace,employer:q.user.id});if(!w)throw err('Not your worker',403);if(!(+q.body.amount>0))throw err('Amount required');
 s.json(await Payment.create({worker:w.worker,workplace:w.id,amount:+q.body.amount,type:'salary',date:okDate(q.body.date),recordedBy:q.user.id}))}));
// ---- admin (every change needs a reason and is audited)
const audit=(u,action,target,reason,before,after)=>{if(!reason||reason.length<3)throw err('Reason required');return Audit.create({admin:u.id,action,target,reason,before,after})};
app.get('/api/admin/users',auth('admin'),wrap(async(q,s)=>s.json(await User.find().select('-hash').sort({createdAt:-1}))));
app.patch('/api/admin/users/:id/verify',auth('admin'),wrap(async(q,s)=>{const u=await User.findById(q.params.id);if(!u)throw err('Not found',404);const v=!!q.body.verified;await audit(q.user,'verify-user',u.id,q.body.reason,{verified:u.verified},{verified:v});u.verified=v;s.json(await u.save())}));
app.patch('/api/admin/attendance/:id',auth('admin'),wrap(async(q,s)=>{const a=await Attendance.findById(q.params.id);if(!a)throw err('Not found',404);const b=a.toObject(),start=q.body.start||a.start,end=q.body.end||a.end;
 const c=calc(start,end);await audit(q.user,'edit-attendance',a.id,q.body.reason,{start:b.start,end:b.end,hours:b.hours},{start,end,...c});Object.assign(a,{start,end,...c,status:'pending'});s.json(await a.save())}));
app.get('/api/admin/stats',auth('admin'),wrap(async(q,s)=>{const at=await Attendance.find().populate('worker','name').populate('workplace','name');
 const suspicious=at.filter(a=>a.hours>14||a.start<'04:00'||at.some(o=>o!==a&&o.worker?.id===a.worker?.id&&o.date===a.date&&o.workplace?.id===a.workplace?.id)).slice(0,30);
 const pend=(await Promise.all((await User.find({role:'worker'})).map(u=>summary(u.id,new Date().toISOString().slice(0,7))))).flat().reduce((x,r)=>x+Math.max(0,r.pending),0);
 s.json({users:await User.countDocuments(),workers:await User.countDocuments({role:'worker'}),totalHours:at.reduce((x,a)=>x+a.hours,0),pendingWages:Math.round(pend),suspicious})}));
app.get('/api/admin/audit',auth('admin'),wrap(async(q,s)=>s.json(await Audit.find().populate('admin','name').sort({createdAt:-1}).limit(100))));
await mongoose.connect(process.env.MONGO_URI||'mongodb://127.0.0.1:27017/kaamsaathi');
app.listen(process.env.PORT||4000,()=>console.log('KaamSaathi API up. AI:',AI));
