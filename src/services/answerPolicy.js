export const PROMPT_VERSION='deen-ai-2026-11-26-2';
export function answerMode(input){
  if(input.answerMode && input.answerMode!=='auto')return input.answerMode;
  if(/\b(detail|detailed|comprehensive|background|causes|kyun|wajah)\b|تفصیل|کیوں/i.test(input.question))return 'detailed';
  if(/\b(teach me|step by step|shuru se|sikhao)\b/i.test(input.question))return 'guided';
  return 'quick';
}
export const modeInstruction={quick:'Give a direct explanation in about 100–250 visible tokens, without a repeated introduction.',detailed:'Use about 400–800 visible tokens when evidence supports it. For causation distinguish supported background, immediate causes, consequences and significance. Omit unsupported sections; never invent filler.',guided:'Teach only one manageable evidence-supported step. End with one comprehension question and invite continuation through the linked Academy lesson. Never claim progress was saved by this chat.'};
const publicQuestions=new Set(['what are the five pillars of islam','why is salah important','what is ramadan','what is zakat','what does islam teach about patience','what does the quran teach about patience','who was abu bakr','why did the hijrah happen','why did ghazwa e badr happen']);
export function canonicalQuestion(question){
  const normalized=question.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu,' ').replace(/\s+/g,' ').trim();
  if(/^(?:gazwa|ghazwa) e (?:badar|badr) (?:ku|kyun) (?:hoi|hui) thi$/.test(normalized))return 'badr:causes:roman-ur';
  return normalized;
}
export function cacheable(input,history){
  const canonical=canonicalQuestion(input.question);
  return !history.length && !input.conversationId && (publicQuestions.has(canonical)||canonical==='badr:causes:roman-ur');
}
export function exactReference(question){
  const q=question.trim().match(/^(?:(?:show|read|lookup|display)\s+)?(?:quran\s+)?(\d{1,3}):(\d{1,3})[?.!]?$/i);
  if(q)return {sourceType:'quran',reference:`Quran ${Number(q[1])}:${Number(q[2])}`};
  const h=question.trim().match(/^(?:(?:show|read|lookup)\s+)?hadith\s+(\d{1,6})[?.!]?$/i);
  if(h)return {sourceId:new RegExp(`^hadith:${Number(h[1])}:`)};
  return null;
}
export function contextQuestion(question,history){
  const follow=/\b(why|next|references?|simpl\w*|easy|wording|samjhao|samjha[o]?|detail|involved|iska|isko|ye|kyun|asan|agla|lekin)\b|کیوں|حوالہ|آسان|سمجھا/i.test(question);
  if(!follow || question.length>120)return question;
  return question+' '+history.filter(m=>m.role==='user').slice(-2).map(m=>m.content).join(' ').slice(-1200);
}
