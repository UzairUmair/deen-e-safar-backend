import OpenAI from 'openai';
import {readFileSync} from 'node:fs';
import {createFreeModelProvider} from '../src/config/freemodel.js';
import {validateCitations} from '../src/services/citationValidator.js';
if(process.env.AI_LIVE_TEST_ENABLED!=='true'||!process.env.FREEMODEL_API_KEY){
  console.error('Explicit AI_LIVE_TEST_ENABLED=true and a privately configured key are required.');process.exitCode=1;
}else{
  // Exactly two bounded requests at most; abort the run on the first failure. No fallback or retries.
  const maximumRequests=Math.min(2,Math.max(1,Number(process.env.AI_LIVE_MAX_REQUESTS)||2));
  const evidence=JSON.parse(readFileSync(new URL('../tests/fixtures/quran-2-153.json',import.meta.url),'utf8'));
  const source={sourceId:'quran:2:153:en',sourceType:'quran',collection:'QuranEnc',reference:'Quran 2:153',text:evidence.en,language:'en',edition:'Controlled repository fixture; not production approval',sourceURL:'https://quranenc.com/en/home/api',licenseMetadata:{attribution:'Noor International Center controlled test fixture'}};
  const messages=question=>[{role:'system',content:'Return only JSON with answer, sourceIds and limitations. Explain only the supplied evidence. Cite exactly quran:2:153:en. Do not quote Arabic, invent references, or add unsupported claims. Never output reasoning. Give a short direct explanation, distinct from translation.'},{role:'user',content:JSON.stringify({question,evidence:[{sourceId:source.sourceId,text:source.text,reference:source.reference}]})}];
  let calls=0,totalReportedTokens=0;
  try{
    const provider=createFreeModelProvider({...process.env,FREEMODEL_MAX_COMPLETION_TOKENS:2048});
    const begin=Date.now();calls++;
    let usage;
    const raw=await provider.complete(messages('Explain in English what this passage teaches about patience.'),AbortSignal.timeout(45000),{onUsage:value=>{usage=value;}});
    if(!validateCitations(raw,[source]))throw Object.assign(new Error(),{code:'CITATION_CHECK_FAILED'});
    if(Number.isInteger(usage?.totalTokens))totalReportedTokens+=usage.totalTokens;
    console.log(JSON.stringify({test:'grounded-English',success:true,latencyMs:Date.now()-begin,usage,independentReligiousReview:false}));
    if(maximumRequests>1){
      const client=new OpenAI({apiKey:process.env.FREEMODEL_API_KEY,baseURL:'https://freemodel.in/v1',maxRetries:0,timeout:45000});
      calls++;const stream=await client.chat.completions.create({model:'grok-4.7',messages:messages('Is ayat se sabr ke bare mai kya seekhte hain? Roman Urdu mai chota jawab dein.'),max_tokens:2048,response_format:{type:'json_object'},stream:true,stream_options:{include_usage:true}},{signal:AbortSignal.timeout(45000)});
      let content='',finish,streamUsage;
      for await(const chunk of stream){content+=chunk.choices?.[0]?.delta?.content||'';if(chunk.choices?.[0]?.finish_reason)finish=chunk.choices[0].finish_reason;if(chunk.usage)streamUsage=chunk.usage;if(content.length>30000)throw Object.assign(new Error(),{code:'OVERSIZED_RESPONSE'});}
      console.log(JSON.stringify({test:'upstream-stream-diagnostics',finishReason:finish,visibleCharacters:content.length,usage:streamUsage,reasoningSuppressed:true}));
      if(finish!=='stop'||!validateCitations(content,[source]))throw Object.assign(new Error(),{code:'STREAM_VALIDATION_FAILED'});
      if(Number.isInteger(streamUsage?.total_tokens))totalReportedTokens+=streamUsage.total_tokens;
      console.log(JSON.stringify({test:'grounded-Roman-Urdu-upstream-stream',success:true,usage:streamUsage,independentLanguageReview:false}));
    }
    console.log(JSON.stringify({success:true,requests:calls,maxCompletionTokensPerRequest:2048,totalReportedTokens,accountBalanceVerified:false}));
  }catch(error){console.error(JSON.stringify({success:false,requests:calls,status:error.status,code:/^[A-Z_]+$/.test(error.code||'')?error.code:undefined,message:'Live verification failed; upstream response and credentials suppressed.'}));process.exitCode=1;}
}
