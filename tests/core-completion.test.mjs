import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn,spawnSync} from 'node:child_process';
import {mkdtemp,rm,readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {randomBytes,createHash} from 'node:crypto';
import {generateKeyPair,exportJWK,SignJWT,jwtVerify,importSPKI,importPKCS8,importJWK} from 'jose';
import {newState,maintainVault,auditValid,Store,makeHolder,event} from '../apps/api/dist/core.js';
import argon2 from 'argon2';
const digest=x=>createHash('sha256').update(x).digest('base64url');
test('retention expiration and legacy metadata migration remove sensitive contents',()=>{
 const s=newState(),now=Date.now();s.documents.push({id:'old',subject:'synthetic-a',mime:'image/png',data:'private',ocr:'extracted',ocrOriginal:'original',createdAt:now-172800000,expiresAt:now-1},{id:'legacy',subject:'synthetic-b',mime:'text/plain',data:'new'});
 maintainVault(s,now);assert.equal(s.documents[0].data,'');assert.equal(s.documents[0].ocr,undefined);assert.equal(s.documents[0].ocrOriginal,undefined);assert.equal(s.documents[0].purgedAt,now);assert.equal(s.documents[1].expiresAt,now+30*86400000);maintainVault(s,now+1);assert.equal(s.events.length,1);assert.ok(auditValid(s));
});
test('core feature API: vault scoping, policy revision, independent SD-JWT binding, scoped sync notifications',async t=>{
 const dir=await mkdtemp(join(tmpdir(),'trusthub-core-test-')),password='SyntheticCoreTestPassword!123',port=4304,base='http://127.0.0.1:'+port;
 const server=spawn(process.execPath,['apps/api/dist/index.js'],{env:{...process.env,LEDGER_MODE:'LOCAL',API_HOST:'127.0.0.1',API_PORT:String(port),STORE_FILE:join(dir,'state.enc'),STORE_KEY:randomBytes(32).toString('base64'),DEMO_PASSWORD:password,DATABASE_URL:''},stdio:['ignore','pipe','pipe']});
 let out='';server.stderr.on('data',d=>out+=d);server.stdout.on('data',d=>out+=d);
 async function login(name){const response=await fetch(base+'/api/v1/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:name+'@trusthub.test',password})});assert.equal(response.status,200);return {cookie:response.headers.get('set-cookie').split(';')[0],...await response.json()}}
 async function call(path,actor,body,code=200){const response=await fetch(base+'/api/v1'+path,{method:body===undefined?'GET':'POST',headers:{...(actor?{'cookie':actor.cookie,'x-csrf-token':actor.csrf}:{}),...(body===undefined?{}:{'content-type':'application/json'})},...(body===undefined?{}:{body:JSON.stringify(body)})});const json=await response.json();assert.equal(response.status,code,path+': '+JSON.stringify(json));return json}
 try{
  for(let i=0;i<200;i++){try{if((await fetch(base+'/health')).ok)break}catch{}if(i===199)throw Error(out);await new Promise(r=>setTimeout(r,100))}
  const c=await login('customer'),issuer=await login('issuer'),bank=await login('verifier'),admin=await login('admin'),auditor=await login('auditor');
  const sample=await call('/documents/sample',c,{}),keep=await call('/documents/sample',c,{});
  assert.equal(Buffer.from((await call('/documents/'+sample.id+'/download',c)).data,'base64').toString(),'SYNTHETIC TEST DOCUMENT - NO PERSONAL INFORMATION');
  await call('/documents/'+sample.id+'/download',bank,undefined,403);await call('/documents/'+sample.id+'/download',undefined,undefined,401);await call('/documents/notfound/download',c,undefined,404);
  await call('/documents/'+sample.id+'/retention',c,{days:366},400);assert.equal((await call('/documents/'+sample.id+'/retention',c,{days:7})).expiresAt-(await call('/state',c)).documents.find(d=>d.id===sample.id).createdAt,7*86400000);
  await call('/documents/'+sample.id+'/purge',c,{},400);await call('/documents/'+sample.id+'/purge',c,{confirm:true});await call('/documents/'+sample.id+'/download',c,undefined,410);
  assert.ok((await call('/state',c)).documents.every(d=>!Object.hasOwn(d,'data')));
  let image;
  if(spawnSync('tesseract',['--version']).status===0){
   const png=await readFile(new URL('./fixtures/synthetic-ocr.png',import.meta.url));
   image=await call('/documents/ocr',c,{data:png.toString('base64'),synthetic:true});assert.match(image.ocr,/SYNTHETIC TEST DOCUMENT/i);
   await call('/documents/'+image.id+'/correct',c,{text:'corrected'},400);await call('/documents/'+image.id+'/correct',bank,{text:'not permitted',synthetic:true},403);
   const corrected=await call('/documents/'+image.id+'/correct',c,{text:'Corrected synthetic text',synthetic:true});assert.equal(corrected.ocr,'Corrected synthetic text');assert.match(corrected.ocrOriginal,/SYNTHETIC TEST DOCUMENT/i);assert.ok(corrected.correctedAt);
  }else t.diagnostic('Tesseract absent on this host; OCR correction runtime test requires Docker or installed Tesseract.');
  const pair=await generateKeyPair('ES256',{extractable:true}),publicJwk=await exportJWK(pair.publicKey);
  const roguePair=await generateKeyPair('ES256',{extractable:true});
  await call('/applications',c,{},400);await call('/applications',c,{holderJwk:{...publicJwk,d:'private'}},400);
  const app=await call('/applications',c,{holderJwk:publicJwk});
  if(image)await call('/documents/'+image.id+'/correct',c,{text:'changed during review',synthetic:true},409);
  const issued=await call('/applications/'+app.id+'/approve',issuer,{});
  const wallet=(await call('/state',c)).credentials.find(x=>x.ref===issued.ref);assert.equal(wallet.holderBinding,'HOLDER');assert.ok(!wallet.holderSigningKey);
  assert.equal((await call('/state',bank)).notifications.length,0);assert.equal((await call('/state',c)).notifications.length,1);
  const request=await call('/requests',bank,{subject:c.user.id,purpose:'Age eligibility',claims:['Age over 18']});assert.equal(request.policyVersion,1);
  await call('/requests/'+request.id+'/grant',c,{claims:['Age over 18']});const challenge=await call('/requests/'+request.id+'/challenge',bank,{});assert.equal(challenge.requiresHolderProof,true);
  assert.equal((await call('/requests/'+request.id+'/challenge',bank,{})).nonce,challenge.nonce);
  await call('/requests/'+request.id+'/disclose',bank,{nonce:challenge.nonce},403);await call('/requests/'+request.id+'/presentation-input',bank,undefined,403);
  const input=await call('/requests/'+request.id+'/presentation-input',c);assert.deepEqual(input.claims,{'Age over 18':'Yes'});assert.equal(input.nonce,challenge.nonce);
  const sign=(key,nonce=input.nonce,audience=input.audience,hash=digest(input.presentation))=>new SignJWT({nonce,sd_hash:hash}).setProtectedHeader({alg:'ES256',typ:'kb+jwt'}).setAudience(audience).setIssuedAt().sign(key);
  for(const kb of [await sign(roguePair.privateKey),await sign(pair.privateKey,'wrong'),await sign(pair.privateKey,input.nonce,'wrong'),await sign(pair.privateKey,input.nonce,input.audience,'wrong')])await call('/requests/'+request.id+'/present',c,{nonce:input.nonce,kb},403);
  const kb=await sign(pair.privateKey);await call('/requests/'+request.id+'/present',c,{nonce:input.nonce,kb});
  const disclosed=await call('/requests/'+request.id+'/disclose',bank,{nonce:challenge.nonce});assert.equal(disclosed.keyBinding,'HOLDER');assert.equal(disclosed.presentation,input.presentation+kb);assert.deepEqual(disclosed.claims,{'Age over 18':'Yes'});
  const token=input.presentation.split('~')[0];const {payload}=await jwtVerify(token,await importSPKI(disclosed.issuerPublicKey,'EdDSA'),{algorithms:['EdDSA'],issuer:'urn:trusthub:Org1MSP'});
  assert.deepEqual(payload.cnf.jwk,publicJwk);const kbPayload=await jwtVerify(kb,await importJWK(payload.cnf.jwk,'ES256'),{typ:'kb+jwt',audience:input.audience,maxTokenAge:'2 minutes'});assert.equal(kbPayload.payload.sd_hash,digest(input.presentation));
  await call('/requests/'+request.id+'/disclose',bank,{nonce:challenge.nonce},403);
  const blocked=await call('/requests',bank,{subject:c.user.id,purpose:'Age eligibility',claims:['Age over 18']});await call('/requests/'+blocked.id+'/grant',c,{claims:['Age over 18']});
  await call('/policies',bank,{expectedVersion:1,purpose:'Age eligibility',claims:['KYC verified']},403);await call('/policies',admin,{expectedVersion:1,purpose:'Age eligibility',claims:['Full address']},400);
  const v2=await call('/policies',admin,{expectedVersion:1,purpose:'Age eligibility',claims:['KYC verified']});assert.equal(v2.version,2);
  await call('/policies',admin,{expectedVersion:1,purpose:'Age eligibility',claims:['Age over 18']},409);await call('/requests/'+blocked.id+'/challenge',bank,{},403);
  assert.equal((await call('/state',bank)).requests.find(r=>r.id===blocked.id).displayStatus,'POLICY_BLOCKED');
  await call('/requests',bank,{subject:c.user.id,purpose:'Age eligibility',claims:['Age over 18']},422);await call('/requests',bank,{subject:c.user.id,purpose:'constructor',claims:['KYC verified']},422);
  const history=await call('/policies/history',auditor);assert.equal(history.versions.length,2);assert.deepEqual(history.versions[0].rules['Age eligibility'],['Age over 18','KYC verified']);
  const app2=await call('/applications',c,{holderJwk:publicJwk});const revised=await call('/applications/'+app2.id+'/approve',issuer,{});assert.equal(revised.version,2);
  const bankNotes=(await call('/state',bank)).notifications;assert.equal(bankNotes.length,1);assert.equal(bankNotes[0].kind,'SUPERSEDED');assert.equal(bankNotes[0].oldRef,issued.ref);assert.ok(!JSON.stringify(bankNotes).includes('Synthetic Customer'));assert.equal((await call('/state',issuer)).notifications.length,0);assert.equal((await call('/state',auditor)).notifications.length,0);
  await call('/notifications/'+bankNotes[0].id+'/read',issuer,{},404);await call('/notifications/'+bankNotes[0].id+'/read',bank,{});assert.ok((await call('/state',bank)).notifications[0].readAt);
  assert.ok((await call('/state',auditor)).auditValid);const encrypted=await readFile(join(dir,'state.enc'));assert.ok(!encrypted.includes(Buffer.from('Corrected synthetic text')));
 }finally{server.kill();await new Promise(r=>server.once('exit',r));await rm(dir,{recursive:true,force:true})}
});

test('persisted legacy state migration retains granted v1 credential access and isolates customer tenancy',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'trusthub-legacy-test-')),file=join(dir,'state.enc'),key=randomBytes(32).toString('base64'),password='SyntheticLegacyPassword!123',port=4305,base='http://127.0.0.1:'+port;
 const store=new Store(key,file);await store.init();const pw=await argon2.hash(password);
 await store.run(async s=>{
  delete s.policyHistory;delete s.notifications;
  s.users.push({id:'customer-a',email:'customer@trusthub.test',password:pw,role:'customer',label:'A'},{id:'customer-b',email:'other@trusthub.test',password:pw,role:'customer',label:'B'},{id:'verifier',email:'verifier@trusthub.test',password:pw,role:'bank',org:'Org2MSP',label:'Verifier'});
  s.documents.push({id:'a-doc',subject:'customer-a',mime:'text/plain',data:'QQ==',ocr:'A'},{id:'b-doc',subject:'customer-b',mime:'text/plain',data:'Qg==',ocr:'B'});
  const holder=makeHolder(),d=Buffer.from(JSON.stringify([randomBytes(16).toString('base64url'),'Age over 18','Yes'])).toString('base64url'),ref='legacy-credential';
  const token=await new SignJWT({_sd:[digest(d)],_sd_alg:'sha-256',version:1,holderPublic:holder.pub}).setProtectedHeader({alg:'EdDSA',typ:'sd-jwt'}).setIssuer('urn:trusthub:Org1MSP').setJti(ref).setIssuedAt().setExpirationTime('1d').sign(await importPKCS8(s.issuer.privateKey,'EdDSA'));
  s.credentials.push({ref,subject:'customer-a',issuer:'Org1MSP',version:1,status:'ACTIVE',token,disclosures:{'Age over 18':d},holderSecret:holder.secret,holderPublic:holder.pub});
  s.requests.push({id:'legacy-grant',subject:'customer-a',org:'Org2MSP',purpose:'Age eligibility',claims:['Age over 18'],state:'GRANTED',expiresAt:Date.now()+600000,version:1,credRef:ref,uses:0,maxUses:1,scopeSalt:'legacy-salt'});
  s.applications.push({id:'legacy-application',subject:'customer-a',docs:['a-doc'],status:'SUBMITTED'});
  event(s,'customer-a','Prior evidence','ALLOWED','LOCAL');
 });
 const server=spawn(process.execPath,['apps/api/dist/index.js'],{env:{...process.env,LEDGER_MODE:'LOCAL',API_HOST:'127.0.0.1',API_PORT:String(port),STORE_FILE:file,STORE_KEY:key,DEMO_PASSWORD:password,DATABASE_URL:''},stdio:['ignore','ignore','ignore']});
 async function login(name){const response=await fetch(base+'/api/v1/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:name+'@trusthub.test',password})});assert.equal(response.status,200);return {cookie:response.headers.get('set-cookie').split(';')[0],...await response.json()}}
 async function send(path,actor,body,code=200){const response=await fetch(base+'/api/v1'+path,{method:body===undefined?'GET':'POST',headers:{'cookie':actor.cookie,'x-csrf-token':actor.csrf,...(body===undefined?{}:{'content-type':'application/json'})},...(body===undefined?{}:{body:JSON.stringify(body)})});const j=await response.json();assert.equal(response.status,code,path+': '+JSON.stringify(j));return j}
 try{
  for(let i=0;i<200;i++){try{if((await fetch(base+'/health')).ok)break}catch{}if(i===199)throw Error('Legacy migration startup unavailable');await new Promise(r=>setTimeout(r,100))}
  const a=await login('customer'),b=await login('other'),v=await login('verifier'),state=await send('/state',a);
  assert.equal(state.policyVersion,1);assert.equal(state.credentials[0].holderBinding,'LEGACY');assert.equal(state.documents[0].id,'a-doc');assert.equal(state.documents[0].expiresAt-state.documents[0].createdAt,30*86400000);assert.equal(state.auditValid,true);
  assert.deepEqual((await send('/state',b)).documents.map(d=>d.id),['b-doc']);await send('/documents/a-doc/download',b,undefined,404);await send('/documents/a-doc/purge',b,{confirm:true},404);await send('/documents/a-doc/correct',b,{text:'forbidden',synthetic:true},404);
  await send('/requests',v,{subject:a.user.id,purpose:'Age eligibility',claims:['Age over 18']},409);
  const challenge=await send('/requests/legacy-grant/challenge',v,{});assert.equal(challenge.requiresHolderProof,false);
  const d=await send('/requests/legacy-grant/disclose',v,{nonce:challenge.nonce});assert.equal(d.keyBinding,'LEGACY');assert.deepEqual(d.claims,{'Age over 18':'Yes'});
  const pair=await generateKeyPair('ES256',{extractable:true});await send('/applications',a,{holderJwk:await exportJWK(pair.publicKey)});const upgraded=await send('/state',a);assert.equal(upgraded.applications.find(a=>a.id==='legacy-application').status,'HOLDER_KEY_REQUIRED');assert.equal(upgraded.auditValid,true);
 }finally{server.kill();await new Promise(r=>server.once('exit',r));await rm(dir,{recursive:true,force:true})}
});
