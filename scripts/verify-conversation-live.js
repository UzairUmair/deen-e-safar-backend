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
 const env=loadEnv({...process.env,FIREBASE_PROJECT_ID:'deen-e-safar',CLIENT_ORIGIN:'http://127.0.0.1:3000',FREEMODEL_MAX_COMPLETION_TOKENS:'2048'});
 replica=await MongoMemoryReplSet.create({replSet:{count:1}});connection=await mongoose.createConnection(replica.getUri()).asPromise();
 const repo=new MongoRepository(connection,createModels(connection));await repo.initialize();
 const controls=createAIControls(connection,env);await controls.initialize();repo.aiControls=controls;
 const events=[];const provider=createAIProvider(env,{controls});
 const complete=provider.complete.bind(provider);provider.complete=async(...args)=>{const raw=await complete(...args);let parsed;try{parsed=JSON.parse(raw);}catch{}console.log(JSON.stringify({diagnostic:'visible JSON contract',keys:parsed?Object.keys(parsed):[],kind:parsed?.kind,sourceIdsCount:parsed?.sourceIds?.length}));return raw;};
 const service=aiService(repo,provider);
 const cases=[
  {question:'tum hai mere bare mai kia pata hai',language:'auto',context:[]},
  {question:'میں نے اپنا نام کیا بتایا تھا؟',language:'ur',context:[{role:'user',content:'My name is TestLearner. I enjoy learning languages.'},{role:'assistant',content:'Nice to meet you, TestLearner.'}]},
 ];
 for(const [index,input] of cases.entries()){
  const user=await repo.insert('User',{firebaseUid:'controlled-live-'+randomUUID(),status:'active'});
  const began=Date.now();
  const answer=await service.chat(user._id,{...input,requestId:randomUUID(),answerMode:'quick',historyEnabled:false},AbortSignal.timeout(50000),(event,value)=>{if(event==='usage')events.push(value);});
  if(answer.mode!=='conversation'||!answer.text||answer.citations.length)throw Object.assign(new Error('Conversation validation failed'),{code:'INVALID_CONVERSATION'});
  if(index===1&&!answer.text.includes('TestLearner'))throw Object.assign(new Error('Context name missing'),{code:'CONTEXT_MISSING'});
  console.log(JSON.stringify({case:index+1,success:true,mode:answer.mode,latencyMs:Date.now()-began,text:answer.text}));
 }
 console.log(JSON.stringify({success:true,logicalQuestions:cases.length,maxProviderAttempts:4,usage:events,ledger:await controls.diagnostics(),database:'isolated ephemeral replica set; no production records'}));
}catch(error){console.error(JSON.stringify({success:false,code:error.code,status:error.status,message:'Live conversation check failed. Provider details and credentials suppressed.'}));process.exitCode=1;}
finally{await connection?.close();await replica?.stop();}
