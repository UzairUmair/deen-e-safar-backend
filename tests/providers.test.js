import {strictSchema} from '../src/config/strictSchema.js';
import {educationSchema} from '../src/services/educationalExplanation.js';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createFreeModelProvider} from '../src/config/freemodel.js';
import {createAIProvider} from '../src/config/aiProvider.js';
import {normalizeQuery} from '../src/services/queryNormalizer.js';

test('FreeModel SDK uses documented route, JSON and completion budget, excludes reasoning', async () => {
  let usage;
  const provider = createFreeModelProvider({FREEMODEL_API_KEY: 'controlled-test-key'}, {
    fetch: async (url, options) => {
      assert.equal(String(url), 'https://freemodel.in/v1/chat/completions');
      const body = JSON.parse(options.body);
      assert.equal(body.model, 'grok-4.7');
      assert.equal(body.max_tokens, 4096);
      assert.deepEqual(body.response_format, {type: 'json_object'});
      assert.equal(body.stream, false);
      return new Response(JSON.stringify({model: 'grok-4.7', choices: [{finish_reason: 'stop', message: {content: '{"answer":"Evidence"}', reasoning_content: 'private'}}], usage: {prompt_tokens: 10, completion_tokens: 20, total_tokens: 30, completion_tokens_details: {reasoning_tokens: 12}}}), {headers: {'content-type': 'application/json'}});
    },
  });
  assert.equal(await provider.complete([{role: 'user', content: 'JSON please'}], new AbortController().signal, {onUsage: value => {usage = value;}}), '{"answer":"Evidence"}');
  assert.equal(usage.totalTokens, 30);
  assert.equal(usage.reasoningTokens, 12);
  await assert.rejects(createFreeModelProvider({}).complete([], undefined), {code: 'NOT_CONFIGURED'});
});

for (const status of [402,429,500,502,503,504,529,401,403,400,422]) {
  test('fallback policy for HTTP ' + status, async () => {
    let attempts = 0;
    const router = createAIProvider({}, {
      freemodel: {configured: true, complete: async () => {throw Object.assign(new Error('private'), {status});}},
      groq: {configured: true, complete: async () => {attempts++; return 'fallback';}},
    });
    if ([402,429,500,502,503,504,529].includes(status)) assert.equal(await router.complete([], undefined), 'fallback');
    else await assert.rejects(router.complete([], undefined));
    assert.equal(attempts, [402,429,500,502,503,504,529].includes(status) ? 1 : 0);
  });
}
test('disabled fallback and cancellation never call Groq', async () => {
  let calls = 0;
  const router = createAIProvider({AI_FALLBACK_ENABLED: false}, {
    freemodel: {configured: false, complete: async () => {throw Object.assign(new Error('Unavailable'), {code: 'NOT_CONFIGURED'});}},
    groq: {configured: true, complete: async () => {calls++;}},
  });
  assert.equal(router.configured, false);
  await assert.rejects(router.complete([], undefined));
  await assert.rejects(router.complete([], AbortSignal.abort()));
  assert.equal(calls, 0);
});
test('Badr causation aliases normalize across three languages', () => {
  for (const question of ['Why did the Battle of Badr happen?', 'Gazwa e Badar ku hoi?', 'غزوہ بدر کیوں ہوا تھا؟']) {
    assert.ok(normalizeQuery(question).topicIds.includes('badr'));
    assert.equal(normalizeQuery(question).causation, true);
  }
});

test('Groq strict transport requires every field without mutating application schemas',()=>{
 const schema=strictSchema(educationSchema);assert.deepEqual(schema.required,Object.keys(schema.properties));assert.equal(schema.additionalProperties,false);assert.equal(schema.$schema,undefined);assert.equal(schema.properties.limitations.default,undefined);
 assert.equal(educationSchema.properties.limitations.default,'');
 const nested=strictSchema({type:'object',properties:{default:{type:'string'},rows:{type:'array',items:{type:'object',properties:{value:{type:'string'}}}}}});
 assert.ok(nested.properties.default);assert.deepEqual(nested.properties.rows.items.required,['value']);assert.equal(nested.properties.rows.items.additionalProperties,false);
});
