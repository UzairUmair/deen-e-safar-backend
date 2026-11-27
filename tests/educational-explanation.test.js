import {editorialChecks} from '../src/services/editorialChecks.js';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {aiService} from '../src/services/groqService.js';
import {validateEducation} from '../src/services/educationalExplanation.js';
const repo={async one(){return null;},async find(){return [];}};
const input={question:'Yaar mujhe Gazwae Badar ke bare mai batao',language:'roman-ur',answerMode:'detailed',historyEnabled:false,context:[]};
test('general religious explanations stay disabled unless policy is explicitly enabled',async()=>{
 let calls=0;const provider={configured:true,async complete(){calls++;}};
 assert.equal((await aiService(repo,provider).chat('u',input,new AbortController().signal)).mode,'limited');assert.equal(calls,0);
});
test('enabled policy calls shared model and labels its explanation without invented citations',async()=>{
 let calls=0,messages;
 const provider={configured:true,async complete(value){calls++;messages=value;return JSON.stringify({answer:'Controlled educational explanation fixture.',sourceIds:[],limitations:'This is a test fixture.'});}};
 const result=await aiService(repo,provider,{AI_ALLOW_GENERAL_EDUCATION:true}).chat('u',input,new AbortController().signal);
 assert.equal(calls,1);assert.equal(result.mode,'education');assert.equal(result.verification,'not-source-verified');assert.deepEqual(result.citations,[]);assert.match(messages[0].content,/No reviewed evidence/);
});
test('unverified explanations cannot fabricate links, reference IDs, quotations or review status',()=>{
 for(const answer of ['17 Hijri (623 CE)', '300 fauji', 'See Quran 3:123.','Read https://invented.invalid','[hadith:invented]','This is scholar-verified.','He said: "An invented historical conversation long enough to be a quotation"'])assert.equal(validateEducation({answer,sourceIds:[],limitations:''}),null);
 assert.equal(validateEducation({answer:'A helpful general explanation.',sourceIds:['fake'],limitations:''}),null);
});
test('exact sacred-text lookup remains source-only even with general explanations enabled',async()=>{
 let calls=0;const provider={configured:true,async complete(){calls++;}};
 const result=await aiService(repo,provider,{AI_ALLOW_GENERAL_EDUCATION:true}).chat('u',{...input,question:'Show Quran 2:255'},new AbortController().signal);
 assert.equal(result.mode,'limited');assert.equal(calls,0);
});

test('model can identify an unfamiliar religious question without another provider call',async()=>{
 let calls=0;const provider={configured:true,async complete(){calls++;return JSON.stringify({kind:'education',answer:'Controlled qualitative history explanation.',sourceIds:[],limitations:''});}};
 const result=await aiService(repo,provider,{AI_ALLOW_GENERAL_EDUCATION:true}).chat('u',{...input,question:'Karbala ka background samjhao'},new AbortController().signal);
 assert.equal(result.mode,'education');assert.equal(calls,1);
});
test('ordinary conversation remains conversational when general education is enabled',async()=>{
 const provider={configured:true,async complete(){return JSON.stringify({kind:'conversation',answer:'I know only what you share here.',sourceIds:[],limitations:''});}};
 const result=await aiService(repo,provider,{AI_ALLOW_GENERAL_EDUCATION:true}).chat('u',{...input,question:'What do you know about me?'},new AbortController().signal);
 assert.equal(result.mode,'conversation');assert.equal(result.verification,undefined);
});

test('editorial consistency notes retain provenance boundaries and follow the topic',()=>{
 assert.equal(editorialChecks('Gazwa e Badar kyun hui?')[0].status,'editorial-fact-check-not-scholar-review');
 assert.match(editorialChecks('Badr')[0].note,/belonged to the Meccan Quraysh/);assert.equal(editorialChecks('Tell me about Uhud').length,0);
 assert.equal(editorialChecks('Badr')[0].publisherReferences,undefined);
});

test('simplification follows the religious topic even when the model calls it conversation',async()=>{
 const provider={configured:true,async complete(){return JSON.stringify({kind:'conversation',answer:'Badr ke bare mein asan alfaaz mein yeh mukhtasar wazahat hai.',sourceIds:[],limitations:''});}};
 const result=await aiService(repo,provider,{AI_ALLOW_GENERAL_EDUCATION:true}).chat('u',{...input,question:'Easy Wording Mai Samjhao',context:[{role:'user',content:'Gazwa e Badr ke bare mai batao'}]},new AbortController().signal);
 assert.equal(result.mode,'education');assert.equal(result.verification,'not-source-verified');
});

test('numbered list formatting is normalized while historical numbers remain rejected',()=>{
 const answer=validateEducation({kind:'education',answer:'1. Pehli baat asan hai.\n2) Doosri baat bhi wazeh hai.',sourceIds:[],limitations:''});
 assert.equal(answer.answer,'- Pehli baat asan hai.\n- Doosri baat bhi wazeh hai.');
 assert.equal(validateEducation({answer:'1. It happened in 623.',sourceIds:[],limitations:''}),null);
});
