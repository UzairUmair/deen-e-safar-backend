import { z } from 'zod';
import {fold} from './retrievalService.js';
const output = z.strictObject({ answer: z.string().trim().min(1).max(7000), sourceIds: z.array(z.string().max(120)).min(1).max(8), limitations: z.string().max(1000).optional() });
export function validateCitations(raw, retrieved) {
  let parsed;
  try { parsed = output.parse(typeof raw === 'string' ? JSON.parse(raw) : raw); } catch { return null; }
  const allowed = new Map(retrieved.map(source => [source.sourceId, source]));
  if (new Set(parsed.sourceIds).size !== parsed.sourceIds.length || parsed.sourceIds.some(id => !allowed.has(id))) return null;
  const normalizeQuote=value=>fold(value).replace(/[^\p{L}\p{N}]+/gu,' ').trim();
  // Quotation marks declare exact wording. Reject unsupported longer quotations locally.
  for(const quote of parsed.answer.matchAll(/[“"]([^”"\n]{20,})[”"]/gu)){
    const wording=normalizeQuote(quote[1]);
    if(!parsed.sourceIds.some(id=>normalizeQuote(allowed.get(id).text).includes(wording)))return null;
  }
  for (const match of parsed.answer.matchAll(/\[([a-z]+:[a-z0-9:_-]+)\]/gi)) if (!parsed.sourceIds.includes(match[1])) return null;
  const normalized = parsed.answer.replace(/[٠-٩۰-۹]/g, n => String('٠١٢٣٤٥٦٧٨٩'.includes(n) ? '٠١٢٣٤٥٦٧٨٩'.indexOf(n) : '۰۱۲۳۴۵۶۷۸۹'.indexOf(n)));
  for (const match of normalized.matchAll(/\b(\d{1,3}):(\d{1,3})\b/g)) {
    if (!parsed.sourceIds.some(id => allowed.get(id).sourceType === 'quran' && allowed.get(id).reference.match(/\d{1,3}:\d{1,3}/)?.[0] === match[0])) return null;
  }
  return { ...parsed, citations: parsed.sourceIds.map(id => sourceCitation(allowed.get(id))) };
}
export function sourceCitation(s) {
  return {id:s.sourceId,title:s.title||s.collection,author:s.author||undefined,reviewStatus:'approved',kind:s.sourceType,reference:s.reference,excerpt:s.text,language:s.language,edition:s.edition,collection:s.collection,href:s.sourceURL,external:true,attribution:s.licenseMetadata.attribution,authenticity:s.authenticity||undefined};
}
export function citationMatches(source,citation){
  const fresh=sourceCitation(source);
  return Object.keys(fresh).every(key=>JSON.stringify(fresh[key]??null)===JSON.stringify(citation[key]??null));
}
