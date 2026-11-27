import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {academyLesson} from '../src/services/academyCatalog.js';
const plan=JSON.parse(readFileSync(new URL('../content/ai-evaluation-plan.json',import.meta.url),'utf8'));
assert.equal(plan.length,108);assert.equal(new Set(plan.map(row=>row.id)).size,108);
for(const row of plan){
  const lesson=academyLesson(row.lessonId);assert.ok(lesson);
  assert.ok(['en','ur','roman-ur'].includes(row.language));assert.ok(row.question.length>3);
  assert.equal(row.reviewStatus,'awaiting-independent-review');assert.equal(row.expectedFactualPoints,null);
  assert.ok(row.unsupportedClaims.includes('fabricated references'));
  const refs=new Set(lesson.steps.flatMap(step=>step.sourceRefs));
  assert.deepEqual([...row.requiredSourceRefs].sort(),[...refs].sort());
}
console.log(JSON.stringify({plannedQuestions:108,offlineReadinessChecks:108,independentlyReviewed:0,religiousAccuracyPasses:null,liveRequestsExecutedByThisCommand:0,reviewRequired:['claim support','historical causation','Urdu quality','Roman Urdu naturalness','disputed reports','Tafsir coverage']}));
