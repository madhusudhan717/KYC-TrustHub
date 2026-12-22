import express,{type Request as ExpressRequest,type Response} from 'express';
import helmet from 'helmet';
import argon2 from 'argon2';
import {fileURLToPath} from 'node:url';
import {randomBytes,timingSafeEqual} from 'node:crypto';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import QRCode from 'qrcode';
import {Store,id,hash,policies,demoValues,issue,verifyClaims,proveHolder,verifyHolder,status,anomaly,event,auditValid,type State,type User,type Role,type Claim,type Request} from './core.js';
import {Ledger} from './ledger.js'; import {newTotpSecret,matchTotp} from './totp.js';
const app=express(),mode=process.env.LEDGER_MODE||'LOCAL',ledger=new Ledger(mode);
if(!process.env.STORE_KEY)throw Error('Set STORE_KEY. Run npm run setup:local first.');
const store=new Store(process.env.STORE_KEY,process.env.STORE_FILE||'./var/trusthub.enc',process.env.DATABASE_URL);
const secure=process.env.SECURE_COOKIE==='true';
if(process.env.API_HOST==='0.0.0.0'&&!secure&&process.env.ALLOW_HTTP_CONTAINER!=='true')throw Error('Internet-facing deployment requires secure cookies and HTTPS reverse proxy');
await store.init();
const demoPassword=process.env.DEMO_PASSWORD;
if(!demoPassword||demoPassword.length<16)throw Error('Set DEMO_PASSWORD (at least 16 characters) in private environment.');
await store.run(async s=>{if(s.users.length)return;const entries:[string,Role,string,('Org1MSP'|'Org2MSP')?][]=[['customer','customer','Synthetic Customer'],['issuer','bank','Demo Bank A','Org1MSP'],['verifier','bank','Demo Bank B','Org2MSP'],['admin','admin','Administrator'],['auditor','auditor','Auditor']];for(const [name,role,label,org] of entries){const rolePassword=process.env['DEMO_PASSWORD_'+name.toUpperCase()]||demoPassword;s.users.push({id:id(),email:name+'@trusthub.test',password:await argon2.hash(rolePassword,{type:argon2.argon2id}),role,label,org})}});
app.disable('x-powered-by');
app.use(helmet({contentSecurityPolicy:{directives:{defaultSrc:["'self'"],scriptSrc:["'self'"],styleSrc:["'self'","'unsafe-inline'"],imgSrc:["'self'","data:"],frameAncestors:["'none'"]}}}));
app.use(express.json({limit:'3mb'}));
app.use('/api',(_req,res,next)=>{res.setHeader('Cache-Control','no-store');next()});
const cookie=(req:ExpressRequest)=>{const m=/(?:^|;\s*)th_session=([a-f0-9]{64})(?:;|$)/.exec(req.headers.cookie||'');return m?.[1]};
function session(s:State,req:ExpressRequest){const raw=cookie(req);if(!raw)return;const token=hash(raw),se=s.sessions[token];if(!se||se.expires<Date.now())return;const user=s.users.find(u=>u.id===se.userId);return user?{user,se,token}:undefined}
function same(a:string,b:string){const x=Buffer.from(a),y=Buffer.from(b);return x.length===y.length&&timingSafeEqual(x,y)}
function userView(u:User){return {id:u.id,email:u.email,role:u.role,label:u.label,org:u.org,mfaEnabled:!!u.mfa}}
type Result={code?:number;body:unknown;cookie?:string};
const ok=(body:unknown):Result=>({body});
const err=(code:number,error:string):Result=>({code,body:{error}});
function send(res:Response,r:Result){if(r.cookie)res.setHeader('Set-Cookie',r.cookie);res.status(r.code||200).json(r.body)}
function log(s:State,u:User,action:string,outcome:string,receipt?:string){return event(s,u.id,action,outcome,receipt?'FABRIC':'LOCAL',receipt)}
function scope(r:Request){return hash(JSON.stringify(['trusthub-v1',r.id,r.scopeSalt,r.purpose,r.claims]))}
function reqView(s:State,r:Request){const {scopeSalt,...safe}=r;return {...safe,displayStatus:status(s,r)}}
const rates=new Map<string,{start:number;count:number}>();
function loginRate(req:ExpressRequest){const k=req.socket.remoteAddress||'local';const now=Date.now();if(rates.size>10000)for(const [a,v] of rates)if(v.start<now-60000)rates.delete(a);let v=rates.get(k);if(!v||now-v.start>60000){v={start:now,count:0};rates.set(k,v)}return ++v.count<=12}
app.get('/health',(_q,res)=>res.json({status:'ok',version:'0.2.0',mode:ledger.mode}));
app.get('/ready',async(_q,res)=>{const connected=await ledger.health();res.status(ledger.mode==='FABRIC'&&!connected?503:200).json({mode:ledger.mode,database:process.env.DATABASE_URL?'postgres-encrypted-state':'local-encrypted-file',fabric:connected?'connected':'not-connected',syntheticOnly:true})});
app.post('/api/v1/login',async(req,res)=>{if(!loginRate(req)){send(res,err(429,'Too many attempts; wait a minute'));return}try{const r=await store.run(async s=>{const email=String(req.body.email||'').toLowerCase(),pass=String(req.body.password||'');if(pass.length>256||email.length>120)return err(401,'Invalid credentials');const u=s.users.find(u=>u.email===email);if(!u||!await argon2.verify(u.password,pass))return err(401,'Invalid credentials');if(u.mfa){const step=matchTotp(u.mfa.secret,req.body.otp,u.mfa.lastStep);if(step===undefined)return err(401,'Invalid or reused authenticator code');u.mfa.lastStep=step;}const raw=randomBytes(32).toString('hex'),csrf=randomBytes(24).toString('hex');for(const [k,v] of Object.entries(s.sessions))if(v.expires<Date.now())delete s.sessions[k];const previous=cookie(req);if(previous)delete s.sessions[hash(previous)];s.sessions[hash(raw)]={userId:u.id,csrf,expires:Date.now()+8*3600000};return {body:{user:userView(u),csrf,mode:ledger.mode},cookie:'th_session='+raw+'; Path=/; HttpOnly; SameSite=Strict; Max-Age=28800'+(secure?'; Secure':'')}});send(res,r)}catch{send(res,err(503,'Login unavailable'))}});
function route(method:'get'|'post',path:string,roles:Role[],fn:(s:State,u:User,req:ExpressRequest,se:{token:string;csrf:string})=>Promise<Result>|Result){app[method]('/api/v1'+path,async(req,res)=>{try{const r=await store.run(async s=>{const ctx=session(s,req);if(!ctx)return err(401,'Sign in required');if(!roles.includes(ctx.user.role))return err(403,'Not authorized');if(method==='post'&&!same(String(req.headers['x-csrf-token']||''),ctx.se.csrf))return err(403,'Invalid CSRF token');return fn(s,ctx.user,req,{token:ctx.token,csrf:ctx.se.csrf})});send(res,r)}catch(e){console.error('Operation failed:',e instanceof Error?e.name:'unknown');send(res,err(503,'Operation not completed; reconcile if ledger was involved.'))}})}
const all:Role[]=['customer','bank','admin','auditor'];
route('post','/mfa/start',all,async(s,u,q,se)=>{
 if(!loginRate(q))return err(429,'Too many attempts; wait a minute');
 const pass=String(q.body.password||'');if(pass.length>256||!await argon2.verify(u.password,pass))return err(401,'Password required');
 if(u.mfa)return err(409,'Authenticator already enabled');
 const secret=newTotpSecret();u.mfaPending={secret,session:se.token,expires:Date.now()+5*60000,attempts:0};
 const uri='otpauth://totp/'+encodeURIComponent('TrustHub:'+u.email)+'?secret='+secret+'&issuer=TrustHub&algorithm=SHA1&digits=6&period=30';
 return ok({secret,qr:await QRCode.toDataURL(uri,{margin:2,width:220}),expires:u.mfaPending.expires});
});
route('post','/mfa/confirm',all,(s,u,q,se)=>{
 if(!loginRate(q))return err(429,'Too many attempts; wait a minute');
 const p=u.mfaPending;if(u.mfa||!p||p.session!==se.token||p.expires<Date.now())return err(409,'Start enrollment again');
 p.attempts++;const step=matchTotp(p.secret,q.body.otp);if(step===undefined){if(p.attempts>=5)delete u.mfaPending;return err(401,'Invalid authenticator code');}
 u.mfa={secret:p.secret,lastStep:step};delete u.mfaPending;
 for(const [token,session] of Object.entries(s.sessions))if(session.userId===u.id&&token!==se.token)delete s.sessions[token];
 log(s,u,'Authenticator enabled','ALLOWED');return ok({mfaEnabled:true});
});
route('post','/mfa/disable',all,async(s,u,q,se)=>{
 if(!loginRate(q))return err(429,'Too many attempts; wait a minute');
 const pass=String(q.body.password||'');if(!u.mfa||pass.length>256||!await argon2.verify(u.password,pass)||matchTotp(u.mfa.secret,q.body.otp,u.mfa.lastStep)===undefined)return err(401,'Password and a fresh authenticator code required');
 delete u.mfa;delete u.mfaPending;
 for(const [token,session] of Object.entries(s.sessions))if(session.userId===u.id&&token!==se.token)delete s.sessions[token];
 log(s,u,'Authenticator disabled','ALLOWED');return ok({mfaEnabled:false});
});
route('get','/me',all,(s,u,_q,se)=>ok({user:userView(u),csrf:se.csrf,mode:ledger.mode}));
route('post','/logout',all,(s,_u,_q,se)=>{delete s.sessions[se.token];return {body:{ok:true},cookie:'th_session=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0'+(secure?'; Secure':'')}});
route('get','/state',all,(s,u)=>{const own=(r:Request)=>u.role==='customer'?r.subject===u.id:u.role==='bank'?r.org===u.org:true;const cust=u.role==='customer'?u.id:undefined;const issuer=u.role==='bank'&&u.org==='Org1MSP';return ok({user:userView(u),mode:ledger.mode,policies,requests:s.requests.filter(own).map(r=>reqView(s,r)),credentials:s.credentials.filter(c=>cust?c.subject===cust:issuer||u.role==='auditor'||u.role==='admin').map(c=>({ref:c.ref,subject:c.subject,version:c.version,status:c.status,issuer:c.issuer})),applications:s.applications.filter(a=>cust?a.subject===cust:issuer).map(a=>({...a})),documents:cust?s.documents.filter(d=>d.subject===cust).map(d=>({id:d.id,mime:d.mime,ocr:d.ocr})):[],customers:u.role==='bank'?s.users.filter(x=>x.role==='customer').map(x=>({id:x.id,label:x.label})):[],events:s.events.filter(e=>u.role==='auditor'||u.role==='admin'||e.actor===u.id).slice(-100).reverse().map(e=>({...e})),alerts:s.alerts.filter(a=>u.role==='admin'||u.role==='auditor'||a.actor===u.id),auditValid:auditValid(s)})});
route('post','/applications',['customer'],(s,u)=>{if(s.applications.some(a=>a.subject===u.id&&a.status==='SUBMITTED'))return err(409,'Application already pending');const docs=s.documents.filter(d=>d.subject===u.id);if(!docs.length)return err(400,'Add synthetic evidence first');const a={id:id(),subject:u.id,status:'SUBMITTED',docs:docs.map(d=>d.id)};s.applications.push(a);log(s,u,'KYC application submitted','SUBMITTED');return ok(a)});
route('post','/documents/sample',['customer'],(s,u)=>{if(s.documents.filter(d=>d.subject===u.id).length>=10)return err(409,'Demo document limit');const d={id:id(),subject:u.id,mime:'text/plain',data:Buffer.from('SYNTHETIC TEST DOCUMENT - NO PERSONAL INFORMATION').toString('base64'),ocr:'SYNTHETIC TEST DOCUMENT - NO PERSONAL INFORMATION'};s.documents.push(d);log(s,u,'Sample document added','STORED');return ok({id:d.id,ocr:d.ocr})});
const exec=promisify(execFile);
route('post','/documents/ocr',['customer'],async(s,u,q)=>{if(q.body.synthetic!==true)return err(400,'Synthetic data confirmation required');if(s.documents.filter(d=>d.subject===u.id).length>=10)return err(409,'Demo document limit');const data=Buffer.from(String(q.body.data||''),'base64');if(!data.length||data.length>2*1024*1024)return err(400,'Image is empty or exceeds 2 MB');const png=data.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])),jpeg=data[0]===255&&data[1]===216&&data[2]===255;if(!png&&!jpeg)return err(400,'PNG or JPEG only');const dir=await mkdtemp(join(tmpdir(),'trusthub-ocr-'));try{const file=join(dir,png?'sample.png':'sample.jpg');await writeFile(file,data,{mode:0o600});const {stdout}=await exec('tesseract',[file,'stdout','-l','eng'],{timeout:20000,maxBuffer:100000});const d={id:id(),subject:u.id,mime:png?'image/png':'image/jpeg',data:data.toString('base64'),ocr:stdout.slice(0,4000)};s.documents.push(d);log(s,u,'Synthetic OCR completed','STORED');return ok({id:d.id,ocr:d.ocr})}catch{return err(503,'OCR unavailable or invalid image')}finally{await rm(dir,{recursive:true,force:true})}});
route('post','/applications/:id/approve',['bank'],async(s,u,q)=>{if(u.org!=='Org1MSP')return err(403,'Issuer only');const a=s.applications.find(a=>a.id===q.params.id&&a.status==='SUBMITTED');if(!a)return err(404,'Pending application not found');const previous=s.credentials.find(c=>c.subject===a.subject&&c.status==='ACTIVE');const c=await issue(s,a.subject,(previous?.version||0)+1);const tx=previous?await ledger.submit('Org1MSP','ReplaceCredential',previous.ref,c.ref,hash(c.token),String(c.version)):await ledger.submit('Org1MSP','IssueCredential',c.ref,hash(c.token),String(c.version));if(previous)previous.status='SUPERSEDED';s.credentials.push(c);a.status='APPROVED';log(s,u,'Credential version '+c.version+' issued','APPROVED',tx);return ok({ref:c.ref,version:c.version,receipt:tx,mode:ledger.mode})});
route('post','/requests',['bank'],(s,u,q)=>{const {subject,purpose,claims}=q.body;if(typeof subject!=='string'||!s.users.some(c=>c.id===subject&&c.role==='customer')||typeof purpose!=='string'||!Array.isArray(claims)||!claims.length||claims.length>12||claims.some(c=>typeof c!=='string'))return err(400,'Invalid request');if(!Object.hasOwn(policies,purpose)||claims.some(c=>!policies[purpose].includes(c))){const denied=s.events.filter(e=>e.actor===u.id&&e.outcome==='BLOCKED').length+1,attempts=s.requests.filter(r=>r.org===u.org).length+denied;const score=anomaly(attempts,denied);s.alerts.push({id:id(),actor:u.id,reason:'Excessive attribute request',score,time:new Date().toISOString()});log(s,u,'Privacy Firewall denied request','BLOCKED');return err(422,'Privacy Firewall: request exceeds declared purpose')};if(!s.credentials.some(c=>c.subject===subject&&c.status==='ACTIVE'))return err(409,'Customer credential not active');const r:Request={id:id(),subject,org:u.org!,purpose,claims:[...new Set(claims)] as Claim[],state:'PENDING',expiresAt:Date.now()+24*3600000,uses:0,maxUses:1,scopeSalt:randomBytes(24).toString('hex')};s.requests.push(r);log(s,u,'Purpose-limited request created','PENDING');return ok(reqView(s,r))});
route('post','/requests/:id/grant',['customer'],async(s,u,q)=>{const r=s.requests.find(r=>r.id===q.params.id&&r.subject===u.id);if(!r||r.state!=='PENDING'||r.expiresAt<=Date.now())return err(409,'Request unavailable');const claims=q.body.claims;if(!Array.isArray(claims)||!claims.length||claims.some(c=>!r.claims.includes(c)||!policies[r.purpose].includes(c)))return err(400,'Invalid claim subset');const c=s.credentials.find(c=>c.subject===u.id&&c.status==='ACTIVE');if(!c)return err(409,'Active credential required');r.claims=[...new Set(claims)];r.credRef=c.ref;r.version=c.version;r.expiresAt=Date.now()+3600000;r.state='GRANTED';const tx=await ledger.submit('Org1MSP','GrantConsent',r.id,c.ref,r.org,scope(r),String(r.expiresAt),String(r.maxUses));log(s,u,'Consent granted','GRANTED',tx);return ok(reqView(s,r))});
route('post','/requests/:id/deny',['customer'],(s,u,q)=>{const r=s.requests.find(r=>r.id===q.params.id&&r.subject===u.id&&r.state==='PENDING');if(!r)return err(404,'Pending request not found');r.state='DENIED';log(s,u,'Consent denied','DENIED');return ok(reqView(s,r))});
route('post','/requests/:id/revoke',['customer'],async(s,u,q)=>{const r=s.requests.find(r=>r.id===q.params.id&&r.subject===u.id&&r.state==='GRANTED');if(!r)return err(404,'Grant unavailable');const tx=await ledger.submit('Org1MSP','RevokeConsent',r.id);r.state='REVOKED';log(s,u,'Consent revoked','REVOKED',tx);return ok(reqView(s,r))});
route('post','/requests/:id/challenge',['bank'],async(s,u,q)=>{const r=s.requests.find(r=>r.id===q.params.id&&r.org===u.org);if(!r||status(s,r)!=='GRANTED')return err(403,'Grant unavailable');s.challenges=s.challenges.filter(c=>c.expires>Date.now()&&!c.used);const ch={id:id(),request:r.id,org:u.org!,expires:Date.now()+2*60000,used:false};s.challenges.push(ch);const text=JSON.stringify({type:'trusthub-synthetic-challenge',request:r.id,nonce:ch.id});return ok({nonce:ch.id,expires:ch.expires,qr:await QRCode.toDataURL(text,{margin:2,width:200}),contents:text})});
route('post','/requests/:id/disclose',['bank'],async(s,u,q)=>{const r=s.requests.find(r=>r.id===q.params.id&&r.org===u.org);if(!r||status(s,r)!=='GRANTED')return err(403,'Consent unavailable or expired');const ch=s.challenges.find(c=>c.id===q.body.nonce&&c.request===r.id&&c.org===u.org&&!c.used&&c.expires>Date.now());if(!ch)return err(403,'Challenge invalid, expired or used');if(r.claims.some(a=>!policies[r.purpose].includes(a)))return err(403,'Policy no longer permits scope');const c=s.credentials.find(c=>c.ref===r.credRef&&c.subject===r.subject&&c.status==='ACTIVE');if(!c)return err(403,'Credential invalid');const verified=await verifyClaims(s,c,r.claims);const proof=proveHolder(c.holderSecret,c.holderPublic,ch.id,c.ref);if(!verifyHolder(c.holderPublic,ch.id,c.ref,proof))return err(403,'Holder proof failed');const tx=await ledger.submit(u.org!,'AuthorizeDisclosure',r.id,scope(r),ch.id);r.uses++;ch.used=true;const e=log(s,u,'Authorized selective disclosure','ALLOWED',tx);return ok({...verified,holderProof:{publicKey:c.holderPublic,nonce:ch.id,...proof,kind:'Schnorr proof of possession; server-custodied demo'},receipt:{eventId:e.id,transactionId:tx,mode:ledger.mode},remainingUses:r.maxUses-r.uses})});
route('post','/audit/anchor',['auditor','admin'],async(s,u)=>{if(!auditValid(s))return err(409,'Audit chain invalid');const ref=id(),salt=randomBytes(32).toString('hex'),head=s.events.at(-1)?.hash||'GENESIS',commit=hash(JSON.stringify([salt,head]));const tx=await ledger.submit('Org1MSP','AnchorAudit',ref,commit);s.auditAnchors??=[];s.auditAnchors.push({ref,salt,head,commitment:commit,receipt:tx,mode:ledger.mode,time:new Date().toISOString()});const e=log(s,u,'Audit batch commitment','ANCHORED',tx);return ok({ref,commit,salt,head,receipt:tx,mode:ledger.mode,event:e.id})});
route('get','/audit/anchors',['auditor','admin'],(s,_u)=>ok({anchors:s.auditAnchors||[]}));
route('get','/audit/anchors/:ref/verify',['auditor','admin'],async(s,_u,q)=>{
 const a=s.auditAnchors?.find(x=>x.ref===q.params.ref);if(!a)return err(404,'Audit anchor unavailable');
 const localValid=auditValid(s)&&hash(JSON.stringify([a.salt,a.head]))===a.commitment&&(a.head==='GENESIS'||s.events.some(e=>e.hash===a.head));
 if(!localValid)return ok({ref:a.ref,localValid:false,fabricVerified:false,mode:a.mode});
 if(a.mode!=='FABRIC')return ok({ref:a.ref,localValid:true,fabricVerified:false,mode:'LOCAL',note:'No blockchain receipt'});
 try {
  const one=await ledger.auditAnchor('Org1MSP',a.ref),two=await ledger.auditAnchor('Org2MSP',a.ref);
  const fabricVerified=one?.org==='Org1MSP'&&two?.org==='Org1MSP'&&one.commitment===a.commitment&&two.commitment===a.commitment&&typeof a.receipt==='string';
  return ok({ref:a.ref,localValid:true,fabricVerified,mode:'FABRIC',receipt:a.receipt,commitment:a.commitment});
 }catch{return err(503,'Fabric audit verification unavailable');}
});
route('post','/credit/check',['bank'],(s,u,q)=>{const r=s.requests.find(r=>r.id===q.body.request&&r.org===u.org&&r.purpose==='Credit sandbox');return ok({syntheticOnly:true,readyForHumanReview:!!r&&r.uses>0,decision:'NOT MADE',note:'Identity evidence only; no credit worthiness or lending decision'})});
app.use('/api',(_q,res)=>res.status(404).json({error:'Not found'}));
app.use(express.static(fileURLToPath(new URL('../../web/public',import.meta.url)),{index:'live.html',extensions:['html']}));
app.get('/',(_q,res)=>res.sendFile(fileURLToPath(new URL('../../web/public/live.html',import.meta.url))));
app.use((e:unknown,_q:ExpressRequest,res:Response,_next:express.NextFunction)=>{console.error('Request error');res.status(400).json({error:'Malformed request'})});
const port=Number(process.env.API_PORT||4100);app.listen(port,process.env.API_HOST||'127.0.0.1',()=>console.log('TrustHub '+ledger.mode+' at http://127.0.0.1:'+port));
