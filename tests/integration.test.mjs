import test from 'node:test';
import {createHolderFixture,presentFixture} from './holder-fixture.mjs';
import assert from 'node:assert/strict';
import {spawn,spawnSync} from 'node:child_process';
import {mkdtemp,rm,readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {randomBytes} from 'node:crypto';
import {verifyHolder,makeHolder,proveHolder} from '../apps/api/dist/core.js';
test('educational Schnorr holder proof rejects wrong nonce and tampering',()=>{const h=makeHolder(),ref='abc',p=proveHolder(h.secret,h.pub,'nonce',ref);assert.equal(verifyHolder(h.pub,'nonce',ref,p),true);assert.equal(verifyHolder(h.pub,'different',ref,p),false);assert.equal(verifyHolder(h.pub,'nonce',ref,{...p,z:'0'.repeat(64)}),false)});
test('authenticated full local synthetic workflow',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'trusthub-test-')),password='SyntheticTestPassword!123';
 const port=4301,base='http://127.0.0.1:'+port;
 const p=spawn(process.execPath,['apps/api/dist/index.js'],{env:{...process.env,LEDGER_MODE:'LOCAL',API_PORT:String(port),API_HOST:'127.0.0.1',STORE_FILE:join(dir,'state.enc'),STORE_KEY:randomBytes(32).toString('base64'),DEMO_PASSWORD:password,DATABASE_URL:''},stdio:['ignore','pipe','pipe']});
 let out='';p.stderr.on('data',x=>out+=x);p.stdout.on('data',x=>out+=x);
 const request=async(path,actor,body,code=200)=>{let r=await fetch(base+'/api/v1'+path,{method:body===undefined?'GET':'POST',headers:{...(actor?{'Cookie':actor.cookie,'X-CSRF-Token':actor.csrf}:{}),...(body===undefined?{}:{'Content-Type':'application/json'})},...(body===undefined?{}:{body:JSON.stringify(body)})});let json=await r.json();assert.equal(r.status,code,JSON.stringify(json));return json};
 const login=async name=>{const r=await fetch(base+'/api/v1/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:name+'@trusthub.test',password})});assert.equal(r.status,200,await r.clone().text());return {cookie:r.headers.get('set-cookie').split(';')[0],...await r.json()}};
 try{
  for(let i=0;i<300;i++){try{if((await fetch(base+'/health')).ok)break}catch{}await new Promise(r=>setTimeout(r,100));if(i===299)throw Error(out)}
  await request('/state',undefined,undefined,401);
  const c=await login('customer'),a=await login('issuer'),b=await login('verifier'),audit=await login('auditor');
  assert.equal(c.user.role,'customer');assert.equal(b.user.org,'Org2MSP');
  await request('/documents/sample',{...c,csrf:'bad'},{},403);
  await request('/documents/sample',c,{});
  if(spawnSync('tesseract',['--version']).status===0){
    const png=await readFile(new URL('./fixtures/synthetic-ocr.png',import.meta.url));
    const ocr=await request('/documents/ocr',c,{data:png.toString('base64'),synthetic:true});
    assert.match(ocr.ocr,/SYNTHETIC TEST DOCUMENT/i);
  }
  const holder=createHolderFixture();
  const app=await request('/applications',c,{holderJwk:holder.publicJwk});
  await request('/applications/'+app.id+'/approve',b,{},403);
  const cred=await request('/applications/'+app.id+'/approve',a,{});
  assert.equal(cred.version,1);assert.equal(cred.mode,'LOCAL');
  const target={subject:c.user.id,purpose:'Age eligibility'};
  await request('/requests',b,{...target,claims:['Full address']},422);
  const r=await request('/requests',b,{...target,claims:['Age over 18','KYC verified']});
  await request('/requests/'+r.id+'/grant',c,{claims:['Legal name']},400);
  await request('/requests/'+r.id+'/grant',c,{claims:['Age over 18']});
  const challenge=await request('/requests/'+r.id+'/challenge',b,{});
  assert.match(challenge.qr,/^data:image\/png;base64,/);
  await presentFixture(request,c,r.id,holder);
  const disclosure=await request('/requests/'+r.id+'/disclose',b,{nonce:challenge.nonce});
  assert.deepEqual(disclosure.claims,{'Age over 18':'Yes'});assert.equal(disclosure.receipt.mode,'LOCAL');
  await request('/requests/'+r.id+'/disclose',b,{nonce:challenge.nonce},403);
  const r2=await request('/requests',b,{...target,claims:['KYC verified']});
  await request('/requests/'+r2.id+'/grant',c,{claims:['KYC verified']});
  await request('/requests/'+r2.id+'/revoke',c,{});
  await request('/requests/'+r2.id+'/challenge',b,{},403);
  const r3=await request('/requests',b,{...target,claims:['KYC verified']});
  await request('/requests/'+r3.id+'/grant',c,{claims:['KYC verified']});
  const app2=await request('/applications',c,{holderJwk:holder.publicJwk});
  const cred2=await request('/applications/'+app2.id+'/approve',a,{});
  assert.equal(cred2.version,2);
  await request('/requests/'+r3.id+'/challenge',b,{},403);
  const auditState=await request('/state',audit);assert.equal(auditState.auditValid,true);assert.ok(auditState.events.length>5);
  assert.ok(auditState.alerts.length>=1); const anchor=await request('/audit/anchor',audit,{}); const proof=await request('/audit/anchors/'+anchor.ref+'/verify',audit);assert.equal(proof.localValid,true);assert.equal(proof.fabricVerified,false);await request('/audit/anchors',c,undefined,403);
  const local=await readFile(join(dir,'state.enc'));assert.ok(!local.includes(Buffer.from('Synthetic Customer')));
  await request('/logout',c,{});
  await request('/state',c,undefined,401);
 }finally{p.kill();await new Promise(r=>p.once('exit',r));await rm(dir,{recursive:true,force:true})}
});
