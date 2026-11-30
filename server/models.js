import mongoose from 'mongoose';
const {Schema:S,model:M}=mongoose;const R=r=>({type:S.Types.ObjectId,ref:r});
export const User=M('User',new S({name:{type:String,required:true},phone:{type:String,unique:true,required:true},hash:{type:String,required:true},role:{type:String,enum:['worker','admin','supervisor'],default:'worker'},lang:{type:String,enum:['en','ta','hi'],default:'en'},verified:{type:Boolean,default:false}},{timestamps:true}));
// Wage agreement lives on the workplace: rate is REQUIRED (never assumed).
export const Workplace=M('Workplace',new S({worker:R('User'),employer:R('User'),name:{type:String,required:true},job:String,wageType:{type:String,enum:['daily','hourly'],required:true},rate:{type:Number,required:true,min:1},otMultiplier:{type:Number,default:1.5}},{timestamps:true}));
export const Attendance=M('Attendance',new S({worker:R('User'),workplace:R('Workplace'),date:String,start:String,end:String,hours:Number,overtime:Number,source:{type:String,default:'manual'},transcript:String,status:{type:String,enum:['pending','verified','disputed'],default:'pending'}},{timestamps:true}));
export const Payment=M('Payment',new S({worker:R('User'),workplace:R('Workplace'),amount:{type:Number,min:1},type:{type:String,enum:['salary','advance']},date:String,status:{type:String,enum:['confirmed','disputed'],default:'confirmed'},recordedBy:R('User')},{timestamps:true}));
export const Leave=M('Leave',new S({worker:R('User'),from:String,to:String,reason:String},{timestamps:true}));
export const Audit=M('Audit',new S({admin:R('User'),action:String,target:String,reason:{type:String,required:true},before:S.Types.Mixed,after:S.Types.Mixed},{timestamps:true}));
