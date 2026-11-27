import {test} from 'node:test';
import assert from 'node:assert/strict';
import {aiService} from '../src/services/groqService.js';
import {religiousTopic,validateConversation,redactConversationText} from '../src/services/conversationService.js';
const signal=()=>new AbortController().signal;
const repo={async one(){return null;},async find(){return [];}};
const questions=['tum hai mere bare mai kia pata hai','What do you know about me?','Who are you?','What can you help with?','Can we talk for a bit?','I feel tired today.','Thanks for listening, that helped.','Tum mera naam jaante ho?','Mujhe baat kerni hai.','Aaj mera din mushkil tha.','Can you remember what I said earlier?','What is my email address?','Please speak in shorter sentences.','اس گفتگو میں آپ میرے بارے میں کیا جانتے ہیں؟','کیا ہم بات کر سکتے ہیں؟','What does Deen AI do?'];
for(const question of questions)test('ordinary model conversation: '+question,async()=>{
 let calls=0,payload;
 const provider={configured:true,async complete(messages){calls++;payload=JSON.parse(messages[1].content);return JSON.stringify({answer:'I only know what you choose to share in this chat.',sourceIds:[],limitations:''});}};
 const reply=await aiService(repo,provider).chat('private-internal-id',{question,language:'auto',historyEnabled:false,context:[]},signal());
 assert.equal(reply.mode,'conversation');assert.equal(calls,1);assert.deepEqual(reply.citations,[]);assert.equal(payload.question,question);assert.ok(!JSON.stringify(payload).includes('private-internal-id'));
});
test('conversation uses bounded context and redacts credentials and email before calling provider',async()=>{
 let sent;
 const provider={configured:true,async complete(messages){sent=messages[1].content;return JSON.stringify({kind:'conversation',answer:'You told me your name is TestLearner.',sourceIds:[],limitations:''});}};
 await aiService(repo,provider).chat('secret-id',{question:'What is my name?',language:'en',context:[{role:'user',content:'My name is TestLearner; email test@example.invalid; Bearer test-token-value.'},{role:'assistant',content:'Noted.'}],historyEnabled:false},signal());
 assert.match(sent,/TestLearner/);assert.doesNotMatch(sent,/test@example|test-token-value|secret-id/);
});
test('religious topics and their short follow-ups remain evidence-gated',async()=>{
 for(const question of ['Why did Badr happen?','What is Zakat?','Who was Abu Bakr?','Quran teachings','Namaz kaise parhte hain?']){
  let calls=0;const provider={configured:true,async complete(){calls++;}};
  assert.equal((await aiService(repo,provider).chat('u',{question,language:'en',context:[]},signal())).mode,'limited');assert.equal(calls,0);
 }
 assert.equal(religiousTopic('Why? Earlier question: Badr'),true);
});
test('no malformed, invented-reference, secret-bearing or religious answer enters general conversation',()=>{
 for(const value of [null,'bad JSON',{answer:'test',sourceIds:['invented'],limitations:''},{answer:'Quran 2:255 says something',sourceIds:[],limitations:''},{answer:'Your email is invented@example.invalid',sourceIds:[],limitations:''},{answer:'Read https://invented.invalid',sourceIds:[],limitations:''}])assert.equal(validateConversation(value),null);
 assert.equal(validateConversation({kind:'needs-evidence',answer:'Review needed',sourceIds:[],limitations:''}).needsEvidence,true);
 assert.equal(validateConversation({answer:'I am Deen AI. I can help you learn and discuss your questions.',sourceIds:[],limitations:''}).citations.length,0);
 assert.equal(redactConversationText('Bearer abc.def.ghi contact qa@example.invalid').includes('abc.def'),false);
});
test('provider failures, budget limits and missing configuration do not produce a fake reply',async()=>{
 for(const error of [Object.assign(new Error(),{status:429}),Object.assign(new Error(),{name:'TimeoutError'}),Object.assign(new Error(),{code:'BUDGET_EXHAUSTED'}),new Error('private upstream details')]){
  const provider={configured:true,async complete(){throw error;}};
  await assert.rejects(aiService(repo,provider).chat('u',{question:'Tell me what you can do',context:[],language:'en'},signal()),e=>!e.message.includes('private upstream'));
 }
 await assert.rejects(aiService(repo,{configured:false}).chat('u',{question:'Can we talk?',context:[],language:'en'},signal()),{code:'AI_NOT_CONFIGURED'});
});
