import { selectAcademyTopic } from './academyCatalog.js';
export function detectLanguage(question, selected) {
  if(selected && selected !== 'auto') return selected;
  if(/[\u0600-\u06ff]/u.test(question)) return 'ur';
  return /\b(mujhe|samjhao|sikhao|kya|kia|kaise|kaisay|batao|hai|hain|hal|haal|bhai|gazwa|ghazwa|kyun|ku|hoi|wajah|asan|kero)\b/i.test(question)?'roman-ur':'en';
}
export function isSocialGreeting(question){
  const normalized=question.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}\s]/gu,' ').replace(/\s+/g,' ').trim();
  if(/^(how are you|how r u|kaise ho|kaisay hain|kia hal hai|kya haal hai|کیا حال ہے|آپ کیسے ہیں)$/u.test(normalized))return true;
  const salutation=/^(?:assalamualaikum|assalamualikum|asslamualaikum|assalamu alaikum|assalamu alikum|assalam o alaikum|assalam u alaikum|as salamu alaikum|as salaamu alaikum|salam alaikum|salaam alaikum|salaam|salam|hello|hi|hey|السلام علیکم|السلام عليكم)(?:\s+|$)/u;
  const match=normalized.match(salutation);
  if(!match)return false;
  // Consume only social phrases. A greeting followed by a real question must continue to retrieval.
  let tail=normalized.slice(match[0].length);
  const social=/^(?:kia hal hai|kia haal hai|kya hal hai|kya haal hai|kaise ho|kaisay ho|kaise hain|kaisay hain|aap kaise hain|how are you|how r u|hope you are well|bhai|brother|bro|friend|dost|sir|everyone|آپ کیسے ہیں|کیا حال ہے|بھائی)(?:\s+|$)/u;
  while(tail){const phrase=tail.match(social);if(!phrase)return false;tail=tail.slice(phrase[0].length);}
  return true;
}
export function classifyIntent(question) {
  const q=question.trim().replace(/[.!؟?]+$/u,'').trim();
  if(isSocialGreeting(q))return 'greeting';
  if(/personal fatwa|fatwa.*complex|ذاتی فتوی|zaati fatwa/i.test(q))return 'personal-ruling';
  if(/step by step|teach me|sikhao|سکھا|مرحلہ/i.test(q))return 'guided';
  if(/explain (it|that)|what happened next|who was involved|why was this|simpler|more detail|source of this|آسان|مزید|samjhao/i.test(q))return 'follow-up';
  return 'education';
}
export function localReply(intent,language){
 const ur=language==='ur',roman=language==='roman-ur';
 return {mode:intent==='greeting'?'greeting':'limited',generated:false,citations:[],text:intent==='greeting'?(ur?'وعلیکم السلام! میں آپ کی مدد کے لیے حاضر ہوں۔ آپ کیسے ہیں، آج کیا سیکھنا چاہتے ہیں؟':roman?'Wa alaikum assalam! Main aap ki madad ke liye hazir hoon. Aap kaise hain, aaj kya seekhna chahtay hain?':'Assalamu Alaikum! What would you like to learn today?'):(ur?'ذاتی فتویٰ کے لیے مستند عالم سے اپنے حالات پر بات کریں۔ میں ماخذ کے ساتھ عمومی تعلیمی وضاحت دے سکتا ہوں۔':roman?'Zaati fatwa ke liye mustanad aalim se apne halaat par baat karein. Main maakhaz ke saath aam taleemi wazahat de sakta hoon.':'For a personal fatwa, discuss your circumstances with a qualified scholar. I can explain general concepts using reviewed sources.')};
}
export function guidedLink(question){return selectAcademyTopic(question)?.id || (/beginning|اسلام|fundamental/i.test(question)?'academy:belief-conduct':null);}
export function navigationReply(question,language){
 const match=question.trim().replace(/[?.!]+$/,'').match(/^(?:open|show|where (?:is|are)|how (?:do|can) i (?:open|find)) (?:the )?(quran explorer|prayer times|daily duas|learn islam|account|dashboard)$/i);
 if(!match)return null;
 const page=match[1].toLowerCase();
 const name={'quran explorer':'Quran Explorer','prayer times':'Prayer Times','daily duas':'Daily Duas','learn islam':'Learn Islam',account:'Account',dashboard:'Dashboard'}[page];
 return {mode:'navigation',generated:false,citations:[],text:language==='ur'?`ویب سائٹ کے مینو سے ${name} کھولیں۔`:language==='roman-ur'?`Website ke menu se ${name} kholein.`:`Open ${name} from the website menu.`};
}
