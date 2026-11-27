import { Schema } from 'mongoose';
import { createHash, randomUUID } from 'node:crypto';
import { ApiError } from '../utils/apiError.js';

const hash = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const reject = (code, message) => new ApiError(429, code, message);
export function controlModels(connection) {
  const options = {versionKey:false, timestamps:true, strict:'throw'};
  const definitions = {
    AIUsageBudget: {_id:String, consumed:{type:Number,default:0}, reserved:{type:Number,default:0}, limit:Number, periodEnd:Date},
    AIRequestReservation: {_id:String, provider:String, requestId:String, subject:String, scopes:[String], maximum:Number, fallbackFrom:String, fallbackReason:String, status:String, expiresAt:Date, settledAt:Date},
    AIUsageEvent: {_id:String, requestId:String, provider:String, model:String, subject:String, inputTokens:Number, outputTokens:Number, totalTokens:Number, reasoningTokens:Number, accountedTokens:Number, accuracy:String, fallbackFrom:String, fallbackReason:String, status:String, latencyMs:Number},
    AILease: {_id:String, holders:[{_id:false,id:String,until:Date}]},
    AIRequest: {_id:String, subject:String, digest:String, status:String, cacheHit:Boolean, result:Object, expiresAt:Date},
    AIAnswerCache: {_id:String, value:Object, expiresAt:Date},
  };
  return Object.fromEntries(Object.entries(definitions).map(([name, fields]) => {
    const schema = new Schema(fields,options);
    if (['AIRequest','AIAnswerCache'].includes(name)) schema.index({expiresAt:1},{expireAfterSeconds:0});
    if (name==='AIRequestReservation') {
      schema.index({status:1,expiresAt:1});
      schema.index({subject:1,requestId:1,provider:1},{unique:true,partialFilterExpression:{requestId:{$type:'string'}}});
    }
    if(name==='AIUsageEvent')schema.index({provider:1,createdAt:-1});
    if(name==='AIRequest')schema.index({subject:1,expiresAt:1});
    if(name==='AIUsageBudget')schema.index({periodEnd:1});
    return [name,connection.models[name] || connection.model(name,schema)];
  }));
}

// Calendar UTC months are internal budget windows, not a claim about provider billing cycles.
export function budgetScopes(env, provider, subject, now = new Date()) {
  const day=now.toISOString().slice(0,10), month=day.slice(0,7);
  const endDay=new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth(),now.getUTCDate()+1));
  const endMonth=new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth()+1,1));
  const prefix=provider.toUpperCase();
  return [
    {id:`${provider}:day:${day}`,limit:env[`AI_${prefix}_DAILY_TOKEN_BUDGET`] ?? (provider==='freemodel'?60000:20000),end:endDay},
    {id:`${provider}:cycle:${month}`,limit:env[`AI_${prefix}_CYCLE_TOKEN_BUDGET`] ?? (provider==='freemodel'?1800000:300000),end:endMonth},
    {id:`user:${subject}:${day}`,limit:env.AI_USER_DAILY_TOKEN_BUDGET ?? 15000,end:endDay},
  ];
}
export function createAIControls(connection, env) {
  const m=controlModels(connection);
  const tx=fn=>connection.transaction(fn);
  const subjectOf=id=>hash(String(id || 'internal'));
  async function initializeRow(model,id,fields){try{await model.updateOne({_id:id},{$setOnInsert:fields},{upsert:true});}catch(error){if(error.code!==11000)throw error;}}
  async function requestWrite(userId,write){
    if(!connection.models.User)return write(null);
    return tx(async session=>{
      const active=await connection.models.User.findOneAndUpdate({_id:userId,status:'active'},{$inc:{dataRevision:1}},{session});
      if(!active)throw new ApiError(409,'ACCOUNT_DELETING','This account is being deleted.');
      return write(session);
    });
  }
  async function settle(id, usage, status, latencyMs=0) {
    return tx(async session=>{
      const reservation=await m.AIRequestReservation.findOneAndUpdate({_id:id,status:'reserved'},{$set:{status:'settled',settledAt:new Date()}},{session,returnDocument:'before'}).lean();
      if(!reservation)return;
      const known=Number.isSafeInteger(usage?.totalTokens) && usage.totalTokens>=0;
      // Never refund unknown usage after submission or crash. Keep the full conservative ceiling.
      const actual=known?usage.totalTokens:reservation.maximum;
      for(const scope of reservation.scopes) await m.AIUsageBudget.updateOne({_id:scope},{$inc:{reserved:-reservation.maximum,consumed:actual}},{session});
      const fields={};
      for(const key of ['inputTokens','outputTokens','totalTokens','reasoningTokens'])if(Number.isSafeInteger(usage?.[key])&&usage[key]>=0)fields[key]=usage[key];
      await m.AIUsageEvent.create([{_id:id,requestId:reservation.requestId,provider:reservation.provider,subject:reservation.subject,fallbackFrom:reservation.fallbackFrom,fallbackReason:reservation.fallbackReason,model:usage?.model,...fields,accountedTokens:actual,accuracy:known?(usage.accuracy||'provider-reported'):'conservative-ceiling',status,latencyMs}],{session});
    });
  }
  return {
    models:m,
    cacheEnabled:env.AI_CACHE_ENABLED!==false,
    async initialize(){await Promise.all(Object.values(m).map(model=>model.init()));},
    async recover(){
      const stale=await m.AIRequestReservation.find({status:'reserved',expiresAt:{$lt:new Date()}}).limit(100).lean();
      for(const row of stale)await settle(row._id,null,'abandoned');
    },
    async reserve(provider,userId,maximum,metadata={}){
      const subject=subjectOf(userId), id=randomUUID(), scopes=budgetScopes(env,provider,subject);
      // Initialize outside the transaction; conditional increments inside it serialize all scopes.
      for(const scope of scopes)await initializeRow(m.AIUsageBudget,scope.id,{consumed:0,reserved:0,limit:scope.limit,periodEnd:scope.end});
      await tx(async session=>{
        for(const scope of scopes){
          const row=await m.AIUsageBudget.findOneAndUpdate({_id:scope.id,$expr:{$lte:[{$add:['$consumed','$reserved',maximum]},scope.limit]}},{$inc:{reserved:maximum},$set:{limit:scope.limit}},{session,returnDocument:'after'});
          if(!row){
            const kind=scope.id.startsWith('user:')?'user-daily':scope.id.includes(':day:')?'provider-daily':'provider-cycle';
            const label=kind==='user-daily'?'Your daily Deen AI usage limit':kind==='provider-daily'?'Deen AI’s daily provider budget':'Deen AI’s monthly provider budget';
            throw new ApiError(429,'BUDGET_EXHAUSTED',`${label} has been reached. This is an app limit, not your provider account balance. Resets ${scope.end.toISOString()}.`,{scope:kind,resetAt:scope.end.toISOString()});
          }
        }
        await m.AIRequestReservation.create([{_id:id,provider,requestId:metadata.requestId,subject,scopes:scopes.map(s=>s.id),maximum,fallbackFrom:metadata.fallbackFrom,fallbackReason:metadata.fallbackReason,status:'reserved',expiresAt:new Date(Date.now()+120000)}],{session});
      });
      return {id,settle:(usage,status,latency)=>settle(id,usage,status,latency)};
    },
    async lease(provider,userId){
      const id=randomUUID(), now=new Date(), until=new Date(Date.now()+90000);
      const scopes=[{id:'application',limit:env.AI_MAX_CONCURRENT_REQUESTS||4},{id:`provider:${provider}`,limit:env.AI_MAX_CONCURRENT_REQUESTS||4},{id:`subject:${subjectOf(userId)}`,limit:1}];
      for(const scope of scopes)await initializeRow(m.AILease,scope.id,{holders:[]});
      await tx(async session=>{
        for(const scope of scopes){
          await m.AILease.updateOne({_id:scope.id},{$pull:{holders:{until:{$lte:now}}}},{session});
          const row=await m.AILease.findOneAndUpdate({_id:scope.id,$expr:{$lt:[{$size:'$holders'},scope.limit]}},{$push:{holders:{id,until}}},{session,returnDocument:'after'});
          if(!row)throw reject('AI_BUSY','Another answer is being prepared. Please try again shortly.');
        }
      });
      return async()=>{for(const scope of scopes)await m.AILease.updateOne({_id:scope.id},{$pull:{holders:{id}}});};
    },
    async once(userId,key,payload,work,validateReplay=async()=>true,retainResult=payload.historyEnabled===true){
      if(!key)return work(); // Legacy clients remain compatible; new clients always supply a UUID.
      const id=hash([subjectOf(userId),key]),digest=hash(payload);
      try{await requestWrite(userId,session=>m.AIRequest.create([{_id:id,subject:subjectOf(userId),digest,status:'pending',expiresAt:new Date(Date.now()+86400000)}],{session}));}
      catch(error){
        if(error.code!==11000)throw error;
        const old=await m.AIRequest.findById(id).lean();
        if(old?.digest!==digest)throw new ApiError(409,'IDEMPOTENCY_CONFLICT','This request ID belongs to a different message.');
        if(old.status==='complete'){
          if(!old.result)throw new ApiError(409,'REQUEST_COMPLETED','This request already completed. Check your current chat or explicitly send a new message.');
          if(!await validateReplay(old.result))throw new ApiError(409,'SOURCE_CHANGED','Supporting source review changed. Submit a new request.');
          return old.result;
        }
        throw new ApiError(409,'REQUEST_IN_PROGRESS','This request was already submitted. Please check chat history before retrying.');
      }
      try{const result=await work();await requestWrite(userId,session=>m.AIRequest.updateOne({_id:id},{$set:{status:'complete',cacheHit:result.cacheHit===true,...(retainResult?{result}:{})}},{session}));return result;}
      catch(error){await m.AIRequest.updateOne({_id:id},{$set:{status:'failed'}});throw error;}
    },
    async cached(key){if(env.AI_CACHE_ENABLED===false)return undefined;const row=await m.AIAnswerCache.findOne({_id:key,expiresAt:{$gt:new Date()}}).lean();return row?.value;},
    async cache(key,value){if(env.AI_CACHE_ENABLED===false)return;await m.AIAnswerCache.updateOne({_id:key},{$set:{value,expiresAt:new Date(Date.now()+3600000)}},{upsert:true});},
    cacheKey:hash,
    async purgeUser(userId,session){await m.AIRequest.deleteMany({subject:subjectOf(userId)}).session(session||null);},
    async diagnostics(){
      const [budgets,events]=await Promise.all([m.AIUsageBudget.find({periodEnd:{$gt:new Date()},_id:/^(freemodel|groq):/}).lean(),m.AIUsageEvent.aggregate([{$group:{_id:{provider:'$provider',accuracy:'$accuracy',status:'$status'},requests:{$sum:1},accountedTokens:{$sum:'$accountedTokens'},meanLatencyMs:{$avg:'$latencyMs'},meanAccountedTokens:{$avg:'$accountedTokens'},meanReportedTokens:{$avg:'$totalTokens'}}}])]);
      const day=new Date();day.setUTCHours(0,0,0,0);
      const month=new Date(Date.UTC(day.getUTCFullYear(),day.getUTCMonth(),1));
      const [dailyRequests,cycleRequests,cacheHits,fallbackCount,lastSuccess]=await Promise.all([
        m.AIUsageEvent.countDocuments({createdAt:{$gte:day}}),m.AIUsageEvent.countDocuments({createdAt:{$gte:month}}),
        m.AIRequest.countDocuments({status:'complete',cacheHit:true}),m.AIUsageEvent.countDocuments({fallbackFrom:{$type:'string'}}),
        m.AIUsageEvent.findOne({status:'completed'}).sort({createdAt:-1}).select('provider model createdAt -_id').lean(),
      ]);
      return {requestCountBasis:'provider attempts, including fallback',dailyRequests,cycleRequests,cacheHits,fallbackCount,lastSuccess,providerHealth:'last success is historical, not an active health probe',budgets:budgets.map(({_id,consumed,reserved,limit,periodEnd})=>({scope:_id,consumed,reserved,limit,remaining:Math.max(0,limit-consumed-reserved),periodEnd})),events,allowanceAuthority:'internal calendar-UTC limits; not provider account balance'};
    },
  };
}
