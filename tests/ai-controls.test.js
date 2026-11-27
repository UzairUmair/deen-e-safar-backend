import {test,before,after,beforeEach} from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import {MongoMemoryReplSet} from 'mongodb-memory-server';
import {createAIControls,budgetScopes} from '../src/services/aiControls.js';
import {answerMode,cacheable,exactReference,contextQuestion} from '../src/services/answerPolicy.js';
import {createAIProvider} from '../src/config/aiProvider.js';
let replica,connection,controls;
const env={AI_FREEMODEL_DAILY_TOKEN_BUDGET:1000,AI_FREEMODEL_CYCLE_TOKEN_BUDGET:5000,AI_GROQ_DAILY_TOKEN_BUDGET:2000,AI_USER_DAILY_TOKEN_BUDGET:1000,AI_MAX_CONCURRENT_REQUESTS:2};
before(async()=>{replica=await MongoMemoryReplSet.create({replSet:{count:1}});connection=await mongoose.createConnection(replica.getUri()).asPromise();controls=createAIControls(connection,env);await controls.initialize();},{timeout:240000});
after(async()=>{await connection?.close();await replica?.stop();});
beforeEach(async()=>{for(const model of Object.values(controls.models))await model.deleteMany({});});
test('atomic multi-scope reservations cannot overspend under simultaneous requests',async()=>{
  const results=await Promise.allSettled(Array.from({length:6},()=>controls.reserve('freemodel','alice',400)));
  assert.equal(results.filter(r=>r.status==='fulfilled').length,2);
  const budget=await controls.models.AIUsageBudget.findOne({_id:/^freemodel:day/}).lean();assert.equal(budget.reserved,800);
  for(const result of results)if(result.status==='fulfilled')await result.value.settle({inputTokens:50,outputTokens:50,totalTokens:100},'completed');
  const settled=await controls.models.AIUsageBudget.findOne({_id:budget._id}).lean();assert.equal(settled.consumed,200);assert.equal(settled.reserved,0);
});
test('provider scopes are separate but user daily allowance is shared',async()=>{
  const one=await controls.reserve('freemodel','alice',700);await one.settle({totalTokens:700},'completed');
  await assert.rejects(controls.reserve('groq','alice',400),{code:'BUDGET_EXHAUSTED'});
  await controls.reserve('groq','bob',900);
});

test('budget rejection identifies the app scope and raising a configured limit preserves usage',async()=>{
 const first=await controls.reserve('freemodel','alice',800);await first.settle({totalTokens:800},'completed');
 const providerRoom=createAIControls(connection,{...env,AI_FREEMODEL_DAILY_TOKEN_BUDGET:5000});
 await assert.rejects(providerRoom.reserve('freemodel','alice',300),error=>error.code==='BUDGET_EXHAUSTED'&&error.details.scope==='user-daily'&&/app limit/.test(error.message)&&Boolean(error.details.resetAt));
 const raised=createAIControls(connection,{...env,AI_FREEMODEL_DAILY_TOKEN_BUDGET:5000,AI_USER_DAILY_TOKEN_BUDGET:2000});
 const next=await raised.reserve('freemodel','alice',300);await next.settle({totalTokens:100},'completed');
 const user=await controls.models.AIUsageBudget.findOne({_id:/^user:/}).lean();
 assert.equal(user.consumed,900);assert.equal(user.limit,2000);assert.equal(user.reserved,0);
 const provider=await controls.models.AIUsageBudget.findOne({_id:/^freemodel:day/}).lean();assert.equal(provider.consumed,900);
});
test('UTC daily and monthly windows reset independently',()=>{
  const old=budgetScopes(env,'freemodel','alice',new Date('2026-11-30T23:59:59Z'));
  const fresh=budgetScopes(env,'freemodel','alice',new Date('2026-12-01T00:00:00Z'));
  assert.notEqual(old[0].id,fresh[0].id);assert.notEqual(old[1].id,fresh[1].id);
});
test('restart and abandoned reservations conservatively retain unknown spending',async()=>{
  const reservation=await controls.reserve('freemodel','alice',600);
  await controls.models.AIRequestReservation.updateOne({_id:reservation.id},{$set:{expiresAt:new Date(0)}});
  const restarted=createAIControls(connection,env);await restarted.recover();await restarted.recover();
  const event=await controls.models.AIUsageEvent.findById(reservation.id).lean();assert.equal(event.accountedTokens,600);assert.equal(event.accuracy,'conservative-ceiling');assert.equal(event.totalTokens,undefined);
  assert.equal((await controls.models.AIUsageBudget.findOne({_id:/^freemodel:day/}).lean()).reserved,0);
});
test('settlement is idempotent; cancellation with known usage releases only unused reservation',async()=>{
  const row=await controls.reserve('freemodel','alice',600);await row.settle({totalTokens:80},'cancelled');await row.settle({totalTokens:80},'cancelled');
  assert.equal(await controls.models.AIUsageEvent.countDocuments(),1);
  assert.equal((await controls.models.AIUsageBudget.findOne({_id:/^freemodel:day/}).lean()).consumed,80);
});
test('distributed leases enforce user and app concurrency and release slots',async()=>{
  const release=await controls.lease('freemodel','alice');const second=await controls.lease('freemodel','bob');
  await assert.rejects(controls.lease('freemodel','alice'),{code:'AI_BUSY'});
  await assert.rejects(controls.lease('freemodel','carol'),{code:'AI_BUSY'});
  await release();const third=await controls.lease('freemodel','carol');await second();await third();
  assert.ok((await controls.models.AILease.find().lean()).every(row=>row.holders.length===0));
});
test('persistent idempotency scopes IDs to user and rejects payload changes',async()=>{
  let calls=0,finish;const wait=new Promise(resolve=>{finish=resolve;});
  const first=controls.once('alice','id',{q:'one',historyEnabled:true},async()=>{calls++;await wait;return {text:'answer'};});
  while(!await controls.models.AIRequest.countDocuments())await new Promise(resolve=>setTimeout(resolve,5));
  await assert.rejects(controls.once('alice','id',{q:'one',historyEnabled:true},async()=>{calls++;}),{code:'REQUEST_IN_PROGRESS'});
  await assert.rejects(controls.once('alice','id',{q:'other'},async()=>{}),{code:'IDEMPOTENCY_CONFLICT'});
  finish();await first;
  assert.deepEqual(await controls.once('alice','id',{q:'one',historyEnabled:true},async()=>{calls++;}),{text:'answer'});assert.equal(calls,1);
  await controls.once('bob','id',{q:'one',historyEnabled:true},async()=>{calls++;return {};});assert.equal(calls,2);
});
test('cache keys separate modes, languages and source versions; expiration enforced',async()=>{
  const key=controls.cacheKey(['q','ur','quick','hash1']);await controls.cache(key,{answer:'test'});
  assert.equal((await controls.cached(key)).answer,'test');
  for(const values of [['q','en','quick','hash1'],['q','ur','detailed','hash1'],['q','ur','quick','hash2']])assert.equal(await controls.cached(controls.cacheKey(values)),undefined);
  await controls.models.AIAnswerCache.updateOne({_id:key},{$set:{expiresAt:new Date(0)}});assert.equal(await controls.cached(key),undefined);
});
test('answer policy preserves intent, private context and reference-only lookups',()=>{
  assert.equal(answerMode({question:'Gazwa e Badar kyun hoi thi?'}),'detailed');
  assert.equal(answerMode({question:'explain',answerMode:'quick'}),'quick');
  assert.equal(cacheable({question:'What is Ramadan?'},[]),true);
  assert.equal(cacheable({question:'What is Ramadan?'},[{role:'user',content:'private'}]),false);
  assert.equal(cacheable({question:'My family needs help'},[]),false);
  assert.equal(exactReference('Show Quran 2:255').reference,'Quran 2:255');
  assert.equal(exactReference('Explain Quran 2:255'),null);
  assert.match(contextQuestion('Lekin ye kyun hoi thi?',[{role:'user',content:'Ghazwa e Badr'}]),/Badr/);
});
test('provider fallback reconciles independent budgets and records its reason',async()=>{
 const limits={...env,AI_FREEMODEL_DAILY_TOKEN_BUDGET:100000,AI_FREEMODEL_CYCLE_TOKEN_BUDGET:100000,AI_GROQ_DAILY_TOKEN_BUDGET:100000,AI_USER_DAILY_TOKEN_BUDGET:100000};
 const ledger=createAIControls(connection,limits);
 const provider=createAIProvider(limits,{controls:ledger,freemodel:{configured:true,async complete(){throw Object.assign(new Error(),{status:402});}},groq:{configured:true,async complete(_messages,_signal,options){options.onUsage({provider:'groq',inputTokens:20,outputTokens:30,totalTokens:50});return 'ok';}}});
 assert.equal(await provider.complete([],undefined,{userId:'alice'}),'ok');
 const events=await controls.models.AIUsageEvent.find().lean();assert.equal(events.length,2);
 const fallback=events.find(row=>row.provider==='groq');assert.equal(fallback.accountedTokens,50);assert.equal(fallback.fallbackReason,'HTTP_402');
 assert.equal(events.find(row=>row.provider==='freemodel').accuracy,'documented-rejection');
 assert.ok((await controls.models.AILease.find().lean()).every(row=>row.holders.length===0));
});
test('mid-request cancellation never falls back and charges uncertain usage conservatively',async()=>{
 const limits={...env,AI_FREEMODEL_DAILY_TOKEN_BUDGET:100000,AI_FREEMODEL_CYCLE_TOKEN_BUDGET:100000,AI_USER_DAILY_TOKEN_BUDGET:100000};
 let started, fallbackCalls=0;const begin=new Promise(resolve=>{started=resolve;});const controller=new AbortController();
 const provider=createAIProvider(limits,{controls:createAIControls(connection,limits),freemodel:{configured:true,complete:async(_messages,signal)=>{started();return new Promise((_resolve,reject)=>signal.addEventListener('abort',()=>reject(new DOMException('Cancelled','AbortError')),{once:true}));}},groq:{configured:true,complete:async()=>{fallbackCalls++;}}});
 const pending=provider.complete([],controller.signal,{userId:'alice'});const checked=assert.rejects(pending);await begin;controller.abort();await checked;
 assert.equal(fallbackCalls,0);const event=await controls.models.AIUsageEvent.findOne().lean();assert.equal(event.status,'cancelled');assert.equal(event.accuracy,'conservative-ceiling');
 assert.ok((await controls.models.AILease.find().lean()).every(row=>row.holders.length===0));
});

test('history-disabled idempotency retains no private answer',async()=>{
 await controls.once('alice','private',{question:'private context'},async()=>({text:'private answer'}));
 const row=await controls.models.AIRequest.findOne().lean();assert.equal(row.result,undefined);assert.ok(!JSON.stringify(row).includes('private answer'));
 await assert.rejects(controls.once('alice','private',{question:'private context'},async()=>{}),{code:'REQUEST_COMPLETED'});
});
