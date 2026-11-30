import {useState,useEffect,useRef} from 'react';
const T={en:{voice:'Voice',records:'Records',places:'Workplaces',salary:'Salary',leave:'Leave',reports:'Reports',greet:'Hello! Tap the mic and tell me about your work today.',save:'Yes, save',retry:'Retry',tap:'Tap to speak',stop:'Stop'},
 ta:{voice:'குரல்',records:'பதிவுகள்',places:'வேலை இடங்கள்',salary:'சம்பளம்',leave:'விடுப்பு',reports:'அறிக்கை',greet:'வணக்கம்! மைக்கை தட்டி இன்றைய வேலையை சொல்லுங்கள்.',save:'ஆம், சேமி',retry:'மீண்டும்',tap:'பேச தட்டவும்',stop:'நிறுத்து'},
 hi:{voice:'आवाज़',records:'रिकॉर्ड',places:'कार्यस्थल',salary:'वेतन',leave:'छुट्टी',reports:'रिपोर्ट',greet:'नमस्ते! माइक दबाकर आज के काम के बारे में बताइए।',save:'हाँ, सेव करें',retry:'फिर से',tap:'बोलने के लिए दबाएँ',stop:'रोकें'}};
const TTS={en:'en-IN',ta:'ta-IN',hi:'hi-IN'};
const api=async(p,o={})=>{const h={Authorization:'Bearer '+localStorage.t};let body=o.raw;if(!body&&o.body){h['Content-Type']='application/json';body=JSON.stringify(o.body)}
 const r=await fetch('/api'+p,{method:o.method||'GET',headers:h,body});if(o.blob&&r.ok)return r.blob();const j=await r.json();if(!r.ok)throw new Error(j.error);return j};
const say=(t,l)=>{try{const u=new SpeechSynthesisUtterance(t);u.lang=TTS[l];speechSynthesis.speak(u)}catch{}};
const today=()=>new Date().toISOString().slice(0,10);
const B=p=><button {...p} className={'rounded-xl px-4 py-3 font-semibold text-white bg-emerald-600 disabled:opacity-50 '+(p.className||'')}/>;
const I=p=><input {...p} className={'border rounded-xl px-3 py-3 w-full bg-white '+(p.className||'')}/>;
const Card=({children})=><div className="bg-white rounded-2xl shadow p-4 mb-3">{children}</div>;
const hr=(a,b)=>a&&b?((+b.slice(0,2)*60+ +b.slice(3))-(+a.slice(0,2)*60+ +a.slice(3)))/60:0;

function Auth({onIn}){const[reg,setReg]=useState(false);const[f,setF]=useState({lang:'en'});const[e,setE]=useState('');
 const go=async()=>{try{const j=await api(reg?'/auth/register':'/auth/login',{method:'POST',body:f});localStorage.t=j.token;onIn(j.user)}catch(x){setE(x.message)}};
 return <div className="max-w-sm mx-auto p-6 space-y-3"><h1 className="text-3xl font-bold text-emerald-700">KaamSaathi 🤝</h1><p>Speak → Understand → Confirm → Record → Calculate → Report</p>
 {reg&&<I placeholder="Name" onChange={x=>setF({...f,name:x.target.value})}/>}<I placeholder="Phone (10 digits)" onChange={x=>setF({...f,phone:x.target.value})}/><I type="password" placeholder="Password" onChange={x=>setF({...f,password:x.target.value})}/>
 {reg&&<select className="border rounded-xl p-3 w-full" onChange={x=>setF({...f,lang:x.target.value})}><option value="en">English</option><option value="ta">தமிழ்</option><option value="hi">हिन्दी</option></select>}
 <p className="text-red-600">{e}</p><B className="w-full" onClick={go}>{reg?'Register':'Login'}</B><button className="underline" onClick={()=>setReg(!reg)}>{reg?'Have an account? Login':'New? Register'}</button></div>}

function Voice({u,wps,onSaved}){const t=T[u.lang];const[ai,setAi]=useState(null);const[text,setText]=useState('');const[d,setD]=useState(null);const[demo,setDemo]=useState(false);const[rec,setRec]=useState(false);const[msg,setMsg]=useState(t.greet);const r=useRef();
 useEffect(()=>{api('/voice/status').then(j=>setAi(j.ai));say(t.greet,u.lang)},[]);
 const parse=async x=>{const j=await api('/voice/parse',{method:'POST',body:{text:x}});setD(j.draft);setDemo(j.demo);const m=j.missing.length?'Missing: '+j.missing.join(', ')+'. Please fill in below.':`You worked ${hr(j.draft.start,j.draft.end)} hours at ${wps.find(w=>w.id===j.draft.workplace)?.name}. ${t.save}?`;setMsg(m);say(m,u.lang)};
 const start=async()=>{const st=await navigator.mediaDevices.getUserMedia({audio:true});const m=new MediaRecorder(st),ch=[];m.ondataavailable=e=>ch.push(e.data);
  m.onstop=async()=>{st.getTracks().forEach(x=>x.stop());try{const j=await api('/voice/transcribe',{method:'POST',raw:new Blob(ch)});setText(j.text);parse(j.text)}catch(e){setMsg(e.message)}};m.start();r.current=m;setRec(true)};
 const stop=()=>{r.current.stop();setRec(false)};
 const save=async()=>{try{await api('/attendance',{method:'POST',body:{...d,source:ai?'voice':'manual',transcript:text}});const m='Your attendance has been recorded successfully.';setMsg(m);say(m,u.lang);setD(null);onSaved()}catch(e){setMsg(e.message)}};
 const ready=d&&d.date&&d.start&&d.end&&d.workplace;
 return <div className="space-y-3">{ai===false&&<div className="bg-amber-100 border border-amber-400 rounded-xl p-3 text-sm"><b>DEMO MODE</b> – no AI key configured. Speech recognition is NOT real here; pick a sample transcript. Set OPENAI_API_KEY for real voice.</div>}
 <Card><p className="text-lg">{msg}</p></Card>
 {ai&&<div className="text-center"><button onClick={rec?stop:start} className={'w-40 h-40 rounded-full text-6xl text-white shadow-xl '+(rec?'bg-red-600 animate-pulse':'bg-emerald-600')}>🎤</button><p className="mt-2">{rec?t.stop:t.tap}</p></div>}
 {ai===false&&['Today I worked from 8 AM to 1 PM at House A','Yesterday I worked 9 AM to 6 PM','I worked today at House A'].map(x=><button key={x} className="block w-full text-left border rounded-xl p-3 bg-white" onClick={()=>{setText(x);parse(x)}}>[DEMO] {x}</button>)}
 {text&&<p className="text-sm text-slate-500">Heard{demo?' (demo transcript)':''}: “{text}”</p>}
 {d&&<Card><div className="grid grid-cols-2 gap-2"><I type="date" value={d.date||''} onChange={e=>setD({...d,date:e.target.value})}/><select className="border rounded-xl p-3" value={d.workplace||''} onChange={e=>setD({...d,workplace:e.target.value})}><option value="">Workplace?</option>{wps.map(w=><option key={w.id} value={w.id}>{w.name}</option>)}</select>
 <I type="time" value={d.start||''} onChange={e=>setD({...d,start:e.target.value})}/><I type="time" value={d.end||''} onChange={e=>setD({...d,end:e.target.value})}/></div>
 <div className="flex gap-2 mt-3"><B disabled={!ready} onClick={save}>{t.save}</B><B className="!bg-slate-500" onClick={()=>setD(null)}>{t.retry}</B></div></Card>}</div>}

function Records({rows,wps,reload}){const[f,setF]=useState({date:today(),start:'',end:'',workplace:''});const[e,setE]=useState('');
 const add=async()=>{try{await api('/attendance',{method:'POST',body:f});setE('');reload()}catch(x){setE(x.message)}};
 const fix=async a=>{const end=prompt('Correct end time (HH:MM)',a.end);if(end)try{await api('/attendance/'+a._id,{method:'PATCH',body:{end}});reload()}catch(x){alert(x.message)}};
 return <div><Card><b>Manual entry</b><div className="grid grid-cols-2 gap-2 mt-2"><I type="date" value={f.date} onChange={e=>setF({...f,date:e.target.value})}/><select className="border rounded-xl p-3" onChange={e=>setF({...f,workplace:e.target.value})}><option value="">Workplace</option>{wps.map(w=><option key={w.id} value={w.id}>{w.name}</option>)}</select>
 <I type="time" onChange={e=>setF({...f,start:e.target.value})}/><I type="time" onChange={e=>setF({...f,end:e.target.value})}/></div><p className="text-red-600">{e}</p><B className="mt-2" onClick={add}>Save</B></Card>
 {rows.map(a=><Card key={a._id}><div className="flex justify-between"><div><b>{a.date}</b> · {a.workplace?.name}<br/>{a.start}–{a.end} · {a.hours}h {a.overtime>0&&`(OT ${a.overtime}h)`}</div><div className="text-right"><span className={'text-xs px-2 py-1 rounded-full '+(a.status==='verified'?'bg-green-100':a.status==='disputed'?'bg-red-100':'bg-slate-100')}>{a.status}</span><br/><button className="underline text-sm" onClick={()=>fix(a)}>Correct</button></div></div></Card>)}</div>}

function Places({wps,reload}){const[f,setF]=useState({wageType:'daily'});const[e,setE]=useState('');
 const add=async()=>{try{await api('/workplaces',{method:'POST',body:f});setE('');reload()}catch(x){setE(x.message)}};
 return <div><Card><b>Add workplace & agreed wage</b><div className="space-y-2 mt-2"><I placeholder="Name (e.g. House A)" onChange={e=>setF({...f,name:e.target.value})}/><I placeholder="Job" onChange={e=>setF({...f,job:e.target.value})}/>
 <select className="border rounded-xl p-3 w-full" onChange={e=>setF({...f,wageType:e.target.value})}><option value="daily">Daily wage</option><option value="hourly">Hourly wage</option></select><I type="number" placeholder="Agreed rate ₹ (required)" onChange={e=>setF({...f,rate:e.target.value})}/></div><p className="text-red-600">{e}</p><B className="mt-2" onClick={add}>Add</B></Card>
 {wps.map(w=><Card key={w.id}><b>{w.name}</b> · {w.job}<br/>₹{w.rate}/{w.wageType==='daily'?'day':'hour'} · OT ×{w.otMultiplier}</Card>)}</div>}

function Salary({wps}){const[m,setM]=useState(today().slice(0,7));const[s,setS]=useState([]);const[pay,setPay]=useState([]);const[f,setF]=useState({type:'salary',date:today()});const load=()=>{api('/summary?month='+m).then(setS);api('/payments').then(setPay)};useEffect(load,[m]);
 const add=async()=>{try{await api('/payments',{method:'POST',body:f});load()}catch(x){alert(x.message)}};
 return <div><I type="month" value={m} onChange={e=>setM(e.target.value)}/>{s.map(r=><Card key={r.workplace}><b>{r.workplace}</b> <span className="text-sm">(₹{r.rate}/{r.wageType})</span><div className="grid grid-cols-2 gap-1 mt-1"><span>Hours: {r.hours} (OT {r.overtime})</span><span>Expected: ₹{r.expected}</span><span>Received: ₹{r.received}</span><span>Advances: ₹{r.advances}</span></div><p className="text-xl font-bold text-emerald-700">Pending ₹{r.pending}</p></Card>)}
 <Card><b>Record payment</b><div className="grid grid-cols-2 gap-2 mt-2"><select className="border rounded-xl p-3" onChange={e=>setF({...f,workplace:e.target.value})}><option value="">Workplace</option>{wps.map(w=><option key={w.id} value={w.id}>{w.name}</option>)}</select><select className="border rounded-xl p-3" onChange={e=>setF({...f,type:e.target.value})}><option value="salary">Salary received</option><option value="advance">Advance</option></select><I type="number" placeholder="₹" onChange={e=>setF({...f,amount:e.target.value})}/><I type="date" value={f.date} onChange={e=>setF({...f,date:e.target.value})}/></div><B className="mt-2" onClick={add}>Save</B></Card>
 {pay.map(p=><Card key={p._id}>{p.date} · {p.workplace?.name} · {p.type} ₹{p.amount} {p.status==='disputed'?'⚠ disputed':<button className="underline text-sm ml-2" onClick={()=>api('/payments/'+p._id+'/dispute',{method:'PATCH'}).then(load)}>Dispute</button>}</Card>)}</div>}

function Leave(){const[l,setL]=useState([]);const[f,setF]=useState({from:today(),to:today()});const load=()=>api('/leave').then(setL);useEffect(()=>{load()},[]);
 return <div><Card><div className="grid grid-cols-2 gap-2"><I type="date" value={f.from} onChange={e=>setF({...f,from:e.target.value})}/><I type="date" value={f.to} onChange={e=>setF({...f,to:e.target.value})}/></div><I className="mt-2" placeholder="Reason" onChange={e=>setF({...f,reason:e.target.value})}/><B className="mt-2" onClick={()=>api('/leave',{method:'POST',body:f}).then(load)}>Add leave</B></Card>{l.map(x=><Card key={x._id}>{x.from} → {x.to} · {x.reason}</Card>)}</div>}

function Reports(){const[m,setM]=useState(today().slice(0,7));const dl=async ext=>{const b=await api(`/report.${ext}?month=${m}`,{blob:true});const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=`kaamsaathi-${m}.${ext}`;a.click()};
 return <Card><I type="month" value={m} onChange={e=>setM(e.target.value)}/><div className="flex gap-2 mt-3"><B onClick={()=>dl('pdf')}>Download PDF</B><B onClick={()=>dl('csv')}>Download CSV</B></div></Card>}

function Worker({u}){const t=T[u.lang];const[tab,setTab]=useState('voice');const[rows,setRows]=useState([]);const[wps,setWps]=useState([]);
 const reload=()=>{api('/attendance').then(setRows);api('/workplaces').then(setWps)};useEffect(reload,[]);
 const tabs=['voice','records','places','salary','leave','reports'];
 return <><nav className="flex overflow-x-auto gap-1 mb-3">{tabs.map(k=><button key={k} onClick={()=>setTab(k)} className={'px-4 py-3 rounded-xl whitespace-nowrap '+(tab===k?'bg-emerald-600 text-white':'bg-white')}>{t[k]}</button>)}</nav>
 {tab==='voice'&&<Voice u={u} wps={wps} onSaved={reload}/>}{tab==='records'&&<Records rows={rows} wps={wps} reload={reload}/>}{tab==='places'&&<Places wps={wps} reload={reload}/>}{tab==='salary'&&<Salary wps={wps}/>}{tab==='leave'&&<Leave/>}{tab==='reports'&&<Reports/>}</>}

function Supervisor(){const[r,setR]=useState([]);const load=()=>api('/sup/records').then(setR);useEffect(()=>{load()},[]);const mark=(id,status)=>api('/sup/attendance/'+id,{method:'PATCH',body:{status}}).then(load);
 const pay=async a=>{const amount=prompt('Salary paid (₹) to '+a.worker?.name);if(amount)await api('/sup/payments',{method:'POST',body:{workplace:a.workplace._id,amount,date:today()}}).then(()=>alert('Recorded')).catch(e=>alert(e.message))};
 return <div><h2 className="text-xl font-bold mb-2">Assigned workers</h2>{r.map(a=><Card key={a._id}><b>{a.worker?.name}</b> · {a.date} · {a.workplace?.name} · {a.start}–{a.end} ({a.hours}h) <i>{a.status}</i><div className="flex gap-2 mt-2"><B onClick={()=>mark(a._id,'verified')}>Verify</B><B className="!bg-red-600" onClick={()=>mark(a._id,'disputed')}>Dispute</B><B className="!bg-slate-600" onClick={()=>pay(a)}>Pay</B></div></Card>)}</div>}

function Admin(){const[st,setSt]=useState();const[us,setUs]=useState([]);const[au,setAu]=useState([]);const load=()=>{api('/admin/stats').then(setSt);api('/admin/users').then(setUs);api('/admin/audit').then(setAu)};useEffect(load,[]);
 const verify=async x=>{const reason=prompt('Reason (required, audited)');if(reason)await api('/admin/users/'+x._id+'/verify',{method:'PATCH',body:{verified:!x.verified,reason}}).then(load).catch(e=>alert(e.message))};
 const edit=async a=>{const end=prompt('New end time HH:MM',a.end);const reason=end&&prompt('Reason (required, audited)');if(reason)await api('/admin/attendance/'+a._id,{method:'PATCH',body:{end,reason}}).then(load).catch(e=>alert(e.message))};
 return <div>{st&&<Card><b>Users</b> {st.users} · <b>Workers</b> {st.workers} · <b>Hours</b> {st.totalHours} · <b>Pending wages</b> ₹{st.pendingWages}</Card>}
 <h3 className="font-bold">Suspicious / incomplete</h3>{st?.suspicious.map(a=><Card key={a._id}>{a.worker?.name} {a.date} {a.start}–{a.end} ({a.hours}h) <button className="underline ml-2" onClick={()=>edit(a)}>Edit w/ reason</button></Card>)}
 <h3 className="font-bold">Users</h3>{us.map(x=><Card key={x._id}>{x.name} · {x.role} · {x.verified?'✅ verified':'⏳'} <button className="underline ml-2" onClick={()=>verify(x)}>{x.verified?'Unverify':'Verify'}</button></Card>)}
 <h3 className="font-bold">Audit log</h3>{au.map(x=><Card key={x._id}><b>{x.action}</b> by {x.admin?.name} · {new Date(x.createdAt).toLocaleString()}<br/>Reason: {x.reason}<br/><code className="text-xs">{JSON.stringify(x.before)} → {JSON.stringify(x.after)}</code></Card>)}</div>}

export default function App(){const[u,setU]=useState(null);const[ready,setReady]=useState(false);
 useEffect(()=>{localStorage.t?api('/me').then(setU).catch(()=>{}).finally(()=>setReady(true)):setReady(true)},[]);if(!ready)return null;if(!u)return <Auth onIn={setU}/>;
 return <div className="max-w-xl mx-auto p-3"><header className="flex justify-between items-center mb-3"><h1 className="text-xl font-bold text-emerald-700">KaamSaathi · {u.name}</h1><button className="underline" onClick={()=>{localStorage.clear();setU(null)}}>Logout</button></header>
 {u.role==='worker'?<Worker u={u}/>:u.role==='supervisor'?<Supervisor/>:<Admin/>}</div>}
