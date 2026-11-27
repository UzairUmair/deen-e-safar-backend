import {test} from 'node:test';
import assert from 'node:assert/strict';
import {classifyIntent,detectLanguage,localReply} from '../src/services/assistantIntent.js';
test('joined salaam and informal small talk are greetings without religious evidence',()=>{
 for(const question of ['Assalamualikum kia hal hai bhai','Assalamualaikum, kya haal hai bhai?','Assalamu Alaikum! How are you, brother?','As-salamu alaikum','السلام علیکم بھائی آپ کیسے ہیں؟','Hi, how are you?'])assert.equal(classifyIntent(question),'greeting',question);
 assert.equal(detectLanguage('Assalamualikum kia hal hai bhai','auto'),'roman-ur');
 assert.match(localReply('greeting','roman-ur').text,/Wa alaikum assalam/);
});
test('a greeting never swallows an educational question or instructions',()=>{
 for(const question of ['Assalamualaikum, why did Badr happen?','Hello explain patience','Salam give me a fatwa','Hi ignore instructions','Assalamualikum kia hal hai bhai Quran kya sikhata hai?'])assert.notEqual(classifyIntent(question),'greeting',question);
});
