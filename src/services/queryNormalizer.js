export const entities = [
  {id: 'badr', aliases: ['badr', 'badar', 'بدر'], terms: 'badr battle بدر'},
  {id: 'uhud', aliases: ['uhud', 'ohud', 'احد'], terms: 'uhud احد'},
  {id: 'khandaq', aliases: ['khandaq', 'khandaak', 'ahzab', 'خندق', 'احزاب'], terms: 'khandaq ahzab خندق'},
  {id: 'hijrah', aliases: ['hijrah', 'hijrat', 'hijra', 'ہجرت', 'هجرة'], terms: 'hijrah migration ہجرت'},
  {id: 'umar', aliases: ['umar', 'omer', 'omar', 'عمر'], terms: 'umar عمر'},
  {id: 'seerah', aliases: ['seerah','seerat','sirat','سیرت'], terms:'seerah prophetic سیرت'},
  {id: 'sahaba', aliases: ['sahaba','sahabah','sahabi','صحابہ'], terms:'sahaba companions صحابہ'},
  {id: 'makkah', aliases: ['makkah','mecca','مکہ'], terms:'makkah mecca مکہ'},
  {id: 'madinah', aliases: ['madinah','medina','مدینہ'], terms:'madinah medina مدینہ'},
  {id: 'hudaybiyyah', aliases: ['hudaybiyyah','hudaibiyah','حدیبیہ'], terms:'hudaybiyyah treaty حدیبیہ'},
  {id: 'abu-bakr', aliases: ['abu bakr', 'abu bakar', 'abubakar', 'ابوبکر', 'ابو بکر'], terms: 'bakr ابوبکر'},
  {id: 'patience', aliases: ['sabr', 'sabar', 'صبر'], terms: 'patience prayer صبر'},
];
export function normalizeQuery(question) {
  const folded = question.toLowerCase().normalize('NFKC');
  const tokens = new Set(folded.match(/[\p{L}\p{N}]+/gu) || []);
  const matched = entities.filter(entity => entity.aliases.some(alias =>
    alias.includes(' ') ? folded.includes(alias) : tokens.has(alias)));
  return {question: [question, ...matched.map(entity => entity.terms)].join(' '),
    topicIds: matched.map(entity => entity.id),
    causation: /\b(why|cause|kyun|kyu|ku|wajah)\b|کیوں|سبب/iu.test(question)};
}
