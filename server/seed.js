import 'dotenv/config';import mongoose from 'mongoose';import bcrypt from 'bcryptjs';
import {User,Workplace,Attendance,Payment,Leave,Audit} from './models.js';
await mongoose.connect(process.env.MONGO_URI||'mongodb://127.0.0.1:27017/kaamsaathi');
for(const m of [User,Workplace,Attendance,Payment,Leave,Audit])await m.deleteMany();
const mk=async(name,phone,pw,role,lang)=>User.create({name,phone,role,lang,verified:true,hash:await bcrypt.hash(pw,10)});
await mk('Admin','9000000001','admin123','admin','en');const sup=await mk('Mrs. Lakshmi (Employer)','9000000002','sup123','supervisor','ta');const w=await mk('Muthu','9000000003','worker123','worker','ta');
const A=await Workplace.create({worker:w.id,employer:sup.id,name:'House A',job:'Cleaning',wageType:'hourly',rate:80}),B=await Workplace.create({worker:w.id,name:'Site B',job:'Construction',wageType:'daily',rate:700});
const day=n=>new Date(Date.now()-n*864e5).toISOString().slice(0,10);
for(let i=1;i<=6;i++){await Attendance.create({worker:w.id,workplace:A.id,date:day(i),start:'08:00',end:'13:00',hours:5,overtime:0,status:i>3?'verified':'pending'});
 await Attendance.create({worker:w.id,workplace:B.id,date:day(i),start:'09:00',end:'19:00',hours:10,overtime:2})}
await Payment.create({worker:w.id,workplace:A.id,amount:500,type:'advance',date:day(4),recordedBy:w.id});
await Leave.create({worker:w.id,from:day(10),to:day(9),reason:'Fever'});
console.log('Seeded. Worker 9000000003/worker123, Supervisor 9000000002/sup123, Admin 9000000001/admin123');process.exit();
