import {createFreeModelProvider} from './freemodel.js';
import {createGroqProvider} from './groq.js';

const eligible = error => [402, 429, 500, 502, 503, 504, 529].includes(error.status)
  || ['APIConnectionError', 'APIConnectionTimeoutError', 'TimeoutError'].includes(error.name)
  || ['NOT_CONFIGURED', 'BUDGET_EXHAUSTED'].includes(error.code);

export function createAIProvider(env, overrides = {}) {
  const primaryName = env.AI_PRIMARY_PROVIDER || 'freemodel';
  const providers = {
    freemodel: overrides.freemodel || createFreeModelProvider(env),
    groq: overrides.groq || createGroqProvider(env),
  };
  const primary = providers[primaryName];
  const fallbackName = env.AI_FALLBACK_PROVIDER || 'groq';
  const fallback = env.AI_FALLBACK_ENABLED !== false && env.AI_MAX_FALLBACK_ATTEMPTS !== 0 && fallbackName !== primaryName ? providers[fallbackName] : null;
  let active = 0;
  async function attempt(name, provider, messages, signal, options) {
    const controls=overrides.controls;
    let release, reservation, usage, submitted=false;
    const started=Date.now();
    try {
      signal.throwIfAborted();
      if(!provider.configured)throw Object.assign(new Error('Provider unavailable'),{code:'NOT_CONFIGURED'});
      if(controls){
        await controls.recover();
        release=await controls.lease(name,options.userId);
        // UTF-8 bytes plus protocol/schema overhead bounds even non-Latin input conservatively.
        const maximum=Buffer.byteLength(JSON.stringify(messages))+Buffer.byteLength(JSON.stringify(options.schema||{}))+2048+(name==='freemodel'?(env.FREEMODEL_MAX_COMPLETION_TOKENS||4096):1200);
        reservation=await controls.reserve(name,options.userId,maximum,options);
      }
      signal.throwIfAborted();submitted=true;
      const result=await provider.complete(messages,signal,{...options,onUsage:value=>{usage=value;options.onUsage?.(value);}});
      await reservation?.settle(usage,'completed',Date.now()-started);
      return result;
    } catch(error){
      // Documented rejected HTTP requests never reach generation; transport failures remain uncertain.
      const rejected=name==='freemodel'&&Number.isInteger(error.status)&&error.status>=400;
      await reservation?.settle(usage || (!submitted?{totalTokens:0,accuracy:'not-submitted'}:rejected?{totalTokens:0,accuracy:'documented-rejection'}:null),signal.aborted?'cancelled':'failed',Date.now()-started);
      throw error;
    } finally {await release?.();}
  }
  return {
    modelVersion:`${primaryName}:${env.FREEMODEL_MODEL||'grok-4.7'}:${env.GROQ_MODEL||''}`,
    configuration:{primary:{provider:primaryName,model:primaryName==='freemodel'?(env.FREEMODEL_MODEL||'grok-4.7'):env.GROQ_MODEL,configured:primary.configured},fallback:{provider:fallbackName,enabled:Boolean(fallback),configured:Boolean(fallback?.configured)}},
    configured: primary.configured || Boolean(fallback?.configured),
    async complete(messages, signal, options = {}) {
      signal?.throwIfAborted();
      if (active >= (env.AI_MAX_CONCURRENT_REQUESTS || 4)) {
        throw Object.assign(new Error('AI concurrency limit'), {status: 429});
      }
      active++;
      const deadline = AbortSignal.timeout(env.AI_REQUEST_TIMEOUT_MS || 45000);
      const combined = signal ? AbortSignal.any([signal, deadline]) : deadline;
      const began = Date.now();
      const primaryDeadline = fallback?.configured
        ? AbortSignal.any([combined,AbortSignal.timeout(Math.max(500,Math.min(env.AI_PRIMARY_TIMEOUT_MS||30000,(env.AI_REQUEST_TIMEOUT_MS||45000)-5000)))])
        : combined;
      try {
        try {
          return await attempt(primaryName, primary, messages, primaryDeadline, options);
        } catch (error) {
          combined.throwIfAborted();
          if (!fallback?.configured || (!primaryDeadline.aborted && !eligible(error))) throw error;
          // No primary retry. Retry-After never triggers an immediate retry on the same provider.
          options.onProviderEvent?.({provider: fallbackName, fallbackFrom: primaryName,
            reason: error.status ? 'HTTP_' + error.status : error.code || error.name});
          return await attempt(fallbackName, fallback, messages, combined, {...options,fallbackFrom:primaryName,fallbackReason:error.status?'HTTP_'+error.status:error.code||error.name});
        }
      } finally {
        active--;
        options.onProviderEvent?.({durationMs: Date.now() - began});
      }
    },
  };
}
