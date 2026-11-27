import assert from 'node:assert/strict';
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
 const env=loadEnv({...process.env,FIREBASE_PROJECT_ID:'deen-e-safar',CLIENT_ORIGIN:'http://127.0.0.1:3000',AI_PRIMARY_PROVIDER:'freemodel',AI_FALLBACK_ENABLED:'false'});
 replica=await MongoMemoryReplSet.create({replSet:{count:1}});connection=await mongoose.createConnection(replica.getUri()).asPromise();
 const repo=new MongoRepository(connection,createModels(connection));await repo.initialize();
 const controls=createAIControls(connection,env);await controls.initialize();repo.aiControls=controls;
 const user=await repo.insert('User',{firebaseUid:'controlled-followup-'+randomUUID(),status:'active'});
 // Reproduce the screenshot's accounted spending without writing production records.
 const prior=await controls.reserve('freemodel',user._id,22435);await prior.settle({totalTokens:22435},'completed');
 const service=aiService(repo,createAIProvider(env,{controls}),env),began=Date.now();let usage;
 const answer=await service.chat(user._id,{question:'Easy Wording Mai Samjhao',language:'roman-ur',answerMode:'quick',historyEnabled:true,requestId:randomUUID(),context:[{role:'user',content:'Yaar mujhe Gazwa e Badr ke bare mai batao'},{role:'assistant',content:'Badr Musalmanon aur Makkah ke Quraysh ke darmiyan aik aham jang thi. Abu Sufyan ka Quraysh ka tijarati qafila us ke pas-e-manzar ka hissa tha.'}]},AbortSignal.timeout(55000),(event,value)=>{if(event==='usage')usage=value;});
 assert.ok(answer.conversationId);assert.equal((await repo.find('AIMessage',{userId:user._id,conversationId:answer.conversationId},{limit:10})).length,2);assert.equal(answer.mode,'education');assert.equal(answer.verification,'not-source-verified');assert.equal(answer.citations.length,0);assert.match(answer.text,/badr|badar|بدر/i);assert.equal(usage.provider,'freemodel');
 assert.equal(await controls.models.AIRequestReservation.countDocuments({status:'reserved'}),0);
 console.log(JSON.stringify({success:true,provider:usage.provider,model:usage.model,latencyMs:Date.now()-began,usage,text:answer.text,logicalRequests:1,fallback:false,database:'isolated temporary replica set; prior usage fixture retained'}));
}catch(error){console.error(JSON.stringify({success:false,code:error.code,status:error.status,name:error.name,message:'Bounded FreeModel follow-up test failed; secrets and provider payload suppressed.'}));process.exitCode=1;}
finally{await connection?.close();await replica?.stop();}
