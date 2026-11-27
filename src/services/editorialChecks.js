import {readFileSync} from 'node:fs';
import {normalizeQuery} from './queryNormalizer.js';
const checks=JSON.parse(readFileSync(new URL('../../content/ai-editorial-checks.json',import.meta.url),'utf8'));
// Context hints only: never become approved SourcePassages or verified citation cards.
export function editorialChecks(question){
 const topics=normalizeQuery(question).topicIds;
 return checks.filter(row=>topics.includes(row.topicId)).map(({topicId,status,note})=>({topicId,status,note}));
}
