import {randomUUID} from 'node:crypto';
import mongoose from 'mongoose';
import {MongoMemoryReplSet} from 'mongodb-memory-server';
import {createModels} from '../src/models/index.js';
import {MongoRepository} from '../src/repositories/mongoRepository.js';
import {createAIControls} from '../src/services/aiControls.js';
import {createAIProvider} from '../src/config/aiProvider.js';
import {loadEnv} from '../src/config/env.js';
import {aiService} from '../src/services/groqService.js';
if(process.env.AI_LIVE_TEST_ENABLED!=='true')throw new Error('Explicit live-test enablement required.');
let replica,connection;
try{
 const env=loadEnv({...process.env,FIREBASE_PROJECT_ID:'deen-e-safar',CLIENT_ORIGIN:'http://127.0.0.1:3000',FREEMODEL_MAX_COMPLETION_TOKENS:'4096'});
 replica=await MongoMemoryReplSet.create({replSet:{count:1}});connection=await mongoose.createConnection(replica.getUri()).asPromise();
 const repo=new MongoRepository(connection,createModels(connection));await repo.initialize();
 const controls=createAIControls(connection,env);await controls.initialize();repo.aiControls=controls;
 const events=[];const provider=createAIProvider(env,{controls});
 const complete=provider.complete.bind(provider);provider.complete=async(...args)=>{let raw;try{raw=await complete(...args);}catch(error){console.log(JSON.stringify({diagnostic:'provider failure',status:error.status,code:error.code,name:error.name,type:error.error?.type,providerCode:error.error?.code}));throw error;}let parsed;try{parsed=JSON.parse(raw);}catch{}console.log(JSON.stringify({diagnostic:'visible JSON contract',keys:parsed?Object.keys(parsed):[],kind:parsed?.kind,sourceIdsCount:parsed?.sourceIds?.length}));return raw;};
 const service=aiService(repo,provider,env);const history=[];
 const cases=[{question:'Yaar MUjhe Gazwae Badar Ke bare MAi Batao',language:'roman-ur',context:[]},{question:'Ye jang kyun hui thi? Asan alfaaz mai samjhao.',language:'roman-ur',context:[]}];
 for(const [index,input] of cases.entries()){
  const user=await repo.insert('User',{firebaseUid:'controlled-live-'+randomUUID(),status:'active'});
  const began=Date.now();
  const answer=await service.chat(user._id,{...input,context:history.slice(-4),requestId:randomUUID(),answerMode:'quick',historyEnabled:false},AbortSignal.timeout(50000),(event,value)=>{if(event==='usage')events.push(value);});
  if(answer.mode!=='education'||answer.verification!=='not-source-verified'||!answer.text||answer.citations.length)throw Object.assign(new Error('Conversation validation failed'),{code:'INVALID_CONVERSATION'});
  if(index===0&&!/badr|badar|بدر/i.test(answer.text))throw Object.assign(new Error('Topic missing'),{code:'TOPIC_MISSING'});
  history.push({role:'user',content:input.question},{role:'assistant',content:answer.text.slice(0,2000)});
  console.log(JSON.stringify({case:index+1,success:true,mode:answer.mode,verification:answer.verification,latencyMs:Date.now()-began,text:answer.text}));
 }
 console.log(JSON.stringify({success:true,logicalQuestions:cases.length,maxProviderAttempts:4,usage:events,ledger:await controls.diagnostics(),database:'isolated ephemeral replica set; no production records'}));
}catch(error){console.error(JSON.stringify({success:false,code:error.code,status:error.status,message:'Live educational explanation check failed. Provider details and credentials suppressed.'}));process.exitCode=1;}
finally{await connection?.close();await replica?.stop();}
