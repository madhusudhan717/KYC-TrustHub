import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {randomBytes} from 'node:crypto';
import {newTotpSecret,matchTotp,totpAt} from '../apps/api/dist/totp.js';
test('RFC 6238 vector and OTP replay/window checks',()=>{
 const secret='GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ';
 assert.equal(totpAt(secret,1),'287082');
 const current=100,now=current*30000;
 assert.equal(matchTotp(secret,totpAt(secret,current),-1,now),current);
 assert.equal(matchTotp(secret,totpAt(secret,current),current,now),undefined);
 assert.equal(matchTotp(secret,totpAt(secret,current-2),-1,now),undefined);
 assert.match(newTotpSecret(),/^[A-Z2-7]{32}$/);
});
test('optional authenticator enrollment, session invalidation, mandatory OTP and replay rejection',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'trusthub-mfa-test-')),password='SyntheticOnlyMfaPassword!123';
 const port=4302,base='http://127.0.0.1:'+port;
 const env={...process.env,LEDGER_MODE:'LOCAL',API_PORT:String(port),API_HOST:'127.0.0.1',STORE_FILE:join(dir,'state.enc'),STORE_KEY:randomBytes(32).toString('base64'),DEMO_PASSWORD:password,DATABASE_URL:'',DEMO_PASSWORD_CUSTOMER:password};
 const child=spawn(process.execPath,['apps/api/dist/index.js'],{env,stdio:['ignore','pipe','pipe']});
 let out='';child.stderr.on('data',x=>out+=x);child.stdout.on('data',x=>out+=x);
 const req=async(path,actor,body,expected=200)=>{
  const response=await fetch(base+'/api/v1'+path,{method:body===undefined?'GET':'POST',headers:{...(actor?{Cookie:actor.cookie,'X-CSRF-Token':actor.csrf}:{}),...(body===undefined?{}:{'Content-Type':'application/json'})},...(body===undefined?{}:{body:JSON.stringify(body)})});
  assert.equal(response.status,expected,path);
  const json=await response.json();
  const cookie=response.headers.get('set-cookie')?.split(';')[0];
  return {...json,cookie};
 };
 const login=(otp,expected=200)=>req('/login',undefined,{email:'customer@trusthub.test',password,otp},expected);
 try{
  for(let i=0;i<150;i++){try{if((await fetch(base+'/health')).ok)break}catch{}if(child.exitCode!==null||i===149)throw Error(out);await new Promise(r=>setTimeout(r,100))}
  const a=await login(),b=await login();
  assert.equal(b.user.mfaEnabled,false);
  await req('/mfa/start',b,{password:'bad'},401);
  const enrolled=await req('/mfa/start',b,{password});
  assert.match(enrolled.qr,/^data:image\/png;base64,/);
  await req('/mfa/confirm',b,{otp:'bad'},401);
  const step=Math.floor(Date.now()/30000);
  await req('/mfa/confirm',b,{otp:totpAt(enrolled.secret,step-1)});
  await req('/me',a,undefined,401);
  assert.equal((await req('/me',b)).user.mfaEnabled,true);
  await req('/logout',b,{});
  await login(undefined,401);
  const current=Math.floor(Date.now()/30000),code=totpAt(enrolled.secret,current);
  const logged=await login(code);assert.equal(logged.user.mfaEnabled,true);
  await login(code,401);
 }finally{
  if(child.exitCode===null){child.kill();await new Promise(r=>child.once('exit',r));}
  await rm(dir,{recursive:true,force:true});
 }
});