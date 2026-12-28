import test from 'node:test';
import assert from 'node:assert/strict';
import { onRequestPost } from '../functions/api/ai/free-content.js';
import { makeSession } from '../functions/_lib/auth.js';

const secret='test-only-session-secret';
const env={SESSION_SECRET:secret,FREE_AI_CONFIRMED:'true',FREE_GEMINI_API_KEY:'test-google',FREE_GROQ_API_KEY:'test-groq'};
const brief={format:'reel',topic:'QR 코드 소개',facts:'QR 코드는 링크를 담을 수 있다.'};
const session=await makeSession(secret);
const g=()=>Response.json({candidates:[{content:{parts:[{text:'첫 초안'}]}}],usageMetadata:{promptTokenCount:10,candidatesTokenCount:20,totalTokenCount:30}});
const r=()=>Response.json({choices:[{message:{content:'검토 완료 초안'}}],usage:{prompt_tokens:30,completion_tokens:10,total_tokens:40}});
const q=()=>Response.json({}, {status:429});
async function run({settings=env,body=brief,auth=true,replies=[]}){
  const fetchOriginal=globalThis.fetch;
  const calls=[];
  globalThis.fetch=async(url,options)=>{calls.push({url,body:JSON.parse(options.body),headers:options.headers});return replies.shift()||Response.json({}, {status:500});};
  try{
    const request=new Request('https://example.invalid/api/ai/free-content',{method:'POST',headers:{'Content-Type':'application/json',...(auth?{Cookie:'wolhwa_session='+session}:{})},body:JSON.stringify(body)});
    const res=await onRequestPost({request,env:settings});
    return {status:res.status,data:await res.json(),calls};
  } finally{globalThis.fetch=fetchOriginal;}
}
test('unauthenticated blocked',async()=>{const x=await run({auth:false});assert.equal(x.status,401);assert.equal(x.calls.length,0);});
test('confirmation required',async()=>{const x=await run({settings:{...env,FREE_AI_CONFIRMED:'false'}});assert.equal(x.status,503);assert.equal(x.calls.length,0);});
test('paid keys ignored',async()=>{const x=await run({settings:{SESSION_SECRET:secret,FREE_AI_CONFIRMED:'true',OPENAI_API_KEY:'paid',GOOGLE_API_KEY:'paid'}});assert.equal(x.status,503);assert.equal(x.calls.length,0);});
test('handoff from draft to reviewer',async()=>{const x=await run({replies:[g(),r()]});assert.equal(x.status,200);assert.equal(x.data.reviewed,true);assert.equal(x.data.final,'검토 완료 초안');assert.equal(x.calls.length,2);assert.match(x.calls[1].body.messages[1].content,/첫 초안/);assert.match(x.calls[0].url,/gemini-3.5-flash-lite/);assert.equal(x.calls[1].body.model,'openai/gpt-oss-120b');assert.ok(!x.calls[0].url.includes('test-google'));});
test('quota fallback uses only Groq, without pretending review occurred',async()=>{const x=await run({replies:[q(),r()]});assert.equal(x.status,200);assert.equal(x.data.reviewed,false);assert.equal(x.calls.length,2);});
test('review quota keeps draft',async()=>{const x=await run({replies:[g(),q()]});assert.equal(x.status,200);assert.equal(x.data.reviewed,false);assert.equal(x.data.final,'첫 초안');});
test('both quota exhausted stops',async()=>{const x=await run({replies:[q(),q()]});assert.equal(x.status,429);assert.equal(x.calls.length,2);});
test('invalid format',async()=>{const x=await run({body:{...brief,format:'toString'}});assert.equal(x.status,400);assert.equal(x.calls.length,0);});
test('single key produces unreviewed draft',async()=>{const x=await run({settings:{...env,FREE_GROQ_API_KEY:undefined},replies:[g()]});assert.equal(x.status,200);assert.equal(x.data.reviewed,false);assert.equal(x.calls.length,1);});
