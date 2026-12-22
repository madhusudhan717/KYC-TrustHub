import assert from 'node:assert/strict';
import {createHolderFixture,presentFixture} from './holder-fixture.mjs';
if (!process.argv.includes('--synthetic-demo')) {
  console.error('Explicit --synthetic-demo required; use isolated academic test network only.');
  process.exit(2);
}
process.loadEnvFile(process.env.TRUSTHUB_TEST_ENV || '.env.cloud');
const base=new URL(process.env.TRUSTHUB_BASE_URL || (process.env.DOMAIN?'https://'+process.env.DOMAIN:'http://127.0.0.1:4110'));
if(base.protocol!=='https:' && !(base.protocol==='http:' && ['127.0.0.1','localhost','[::1]'].includes(base.hostname))) throw Error('Refusing non-local plaintext endpoint');
const api=(path)=>new URL(path,base);
const tx=(value,label)=>assert.ok(typeof value==='string'&&/^[a-f0-9]{64}$/i.test(value),label+' requires committed Fabric transaction ID');
async function send(path,actor,body,expected=200){
 const response=await fetch(api('/api/v1'+path),{method:body===undefined?'GET':'POST',headers:{...(actor?{cookie:actor.cookie,'x-csrf-token':actor.csrf}:{}),...(body===undefined?{}:{'content-type':'application/json'})},...(body===undefined?{}:{body:JSON.stringify(body)}),signal:AbortSignal.timeout(45000)});
 assert.equal(response.status,expected,path+' status');return response.json();
}
async function login(name){
 const password=process.env['DEMO_PASSWORD_'+name.toUpperCase()]||process.env.DEMO_PASSWORD;
 assert.ok(password&&password.length>=16,'Missing demo password for '+name);
 const response=await fetch(api('/api/v1/login'),{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:name+'@trusthub.test',password}),signal:AbortSignal.timeout(45000)});
 assert.equal(response.status,200,name+' login'); const cookie=response.headers.get('set-cookie')?.split(';')[0];assert.ok(cookie,'Session missing');return {cookie,...await response.json()};
}
const res=await fetch(api('/ready'),{signal:AbortSignal.timeout(30000)});
assert.equal(res.status,200,'Fabric readiness');
assert.deepEqual(await res.json(),{mode:'FABRIC',database:'postgres-encrypted-state',fabric:'connected',syntheticOnly:true},'Actual Fabric + PostgreSQL synthetic instance required');
const c=await login('customer'),a=await login('issuer'),b=await login('verifier'),audit=await login('auditor');
assert.equal(a.user.org,'Org1MSP');assert.equal(b.user.org,'Org2MSP');
await send('/state',undefined,undefined,401);
await send('/documents/sample',c,{});
const holder=createHolderFixture();
const application=await send('/applications',c,{holderJwk:holder.publicJwk});
await send('/applications/'+application.id+'/approve',b,{},403);
const issued=await send('/applications/'+application.id+'/approve',a,{});
assert.equal(issued.mode,'FABRIC');tx(issued.receipt,'Issuance');
const req={subject:c.user.id,purpose:'Age eligibility'};
await send('/requests',b,{...req,claims:['Full address']},422);
const first=await send('/requests',b,{...req,claims:['Age over 18','KYC verified']});
await send('/requests/'+first.id+'/grant',c,{claims:['Legal name']},400);
await send('/requests/'+first.id+'/grant',c,{claims:['Age over 18']});
const challenge=await send('/requests/'+first.id+'/challenge',b,{});
assert.ok(challenge.qr.startsWith('data:image/png;base64,'));
await presentFixture(send,c,first.id,holder);
const disclosed=await send('/requests/'+first.id+'/disclose',b,{nonce:challenge.nonce});
assert.deepEqual(disclosed.claims,{'Age over 18':'Yes'});
assert.equal(disclosed.receipt.mode,'FABRIC');tx(disclosed.receipt.transactionId,'Disclosure');
await send('/requests/'+first.id+'/disclose',b,{nonce:challenge.nonce},403);
const second=await send('/requests',b,{...req,claims:['KYC verified']});
await send('/requests/'+second.id+'/grant',c,{claims:['KYC verified']});
await send('/requests/'+second.id+'/revoke',c,{});
await send('/requests/'+second.id+'/challenge',b,{},403);
const replacement=await send('/applications',c,{holderJwk:holder.publicJwk});
const updated=await send('/applications/'+replacement.id+'/approve',a,{});
assert.equal(updated.version,issued.version+1);tx(updated.receipt,'Replacement');
const anchor=await send('/audit/anchor',audit,{});tx(anchor.receipt,'Audit anchor'); const verifiedAnchor=await send('/audit/anchors/'+anchor.ref+'/verify',audit); assert.equal(verifiedAnchor.fabricVerified,true,'Audit anchor must match on both peers');
const state=await send('/state',audit);assert.equal(state.auditValid,true);
assert.ok(state.events.some(e=>e.outcome==='REVOKED'&&e.mode==='FABRIC'&&/^[a-f0-9]{64}$/i.test(e.receipt||'')),'Revocation must have real Fabric transaction ID');
console.log(JSON.stringify({passed:true,syntheticOnly:true,mode:'FABRIC',issuer:'Org1MSP',verifier:'Org2MSP',issuanceTx:issued.receipt,disclosureTx:disclosed.receipt.transactionId,replacementTx:updated.receipt,auditAnchorTx:anchor.receipt,revocationRejected:true,replayRejected:true,privacyFirewallRejected:true}));
