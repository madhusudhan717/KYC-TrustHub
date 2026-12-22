import {createCipheriv,createDecipheriv,createHash,randomBytes,randomUUID,generateKeyPairSync} from 'node:crypto';
import {mkdir,readFile,writeFile,rename} from 'node:fs/promises';
import {dirname} from 'node:path';
import {Pool} from 'pg';
import {SignJWT,jwtVerify,importPKCS8,importSPKI,importJWK,exportJWK,generateKeyPair,type JWK} from 'jose';
import {secp256k1} from '@noble/curves/secp256k1.js';
export type Role='customer'|'bank'|'admin'|'auditor';
export type User={id:string;email:string;password:string;role:Role;org?:'Org1MSP'|'Org2MSP';label:string;mfa?:{secret:string;lastStep:number};mfaPending?:{secret:string;session:string;expires:number;attempts:number}};
export type Claim='Legal name'|'Age over 18'|'Address verified'|'KYC verified'|'Income range';
export const policies:Record<string,Claim[]>={'Age eligibility':['Age over 18','KYC verified'],'Account onboarding':['Legal name','Age over 18','Address verified','KYC verified'],'Credit sandbox':['Legal name','Income range','KYC verified']};
export const demoValues:Record<Claim,string>={'Legal name':'Synthetic Customer','Age over 18':'Yes','Address verified':'Yes','KYC verified':'Yes','Income range':'Synthetic band A'};
export const id=()=>randomBytes(16).toString('hex');
export const hash=(x:string|Buffer)=>createHash('sha256').update(x).digest('hex');
const digest=(x:string)=>createHash('sha256').update(x).digest('base64url');
export type Request={id:string;subject:string;org:'Org1MSP'|'Org2MSP';purpose:string;claims:Claim[];state:'PENDING'|'GRANTED'|'DENIED'|'REVOKED';expiresAt:number;version?:number;credRef?:string;uses:number;maxUses:number;scopeSalt:string;policyVersion?:number};
export type Credential={ref:string;subject:string;issuer:'Org1MSP';version:number;status:'ACTIVE'|'SUPERSEDED'|'REVOKED';token:string;disclosures:Record<string,string>;holderSecret:string;holderPublic:string;holderJwk?:JWK;holderSigningKey?:JWK};
export type Session={userId:string;csrf:string;expires:number};
export type Event={id:string;time:string;actor:string;action:string;outcome:string;previous:string;hash:string;receipt?:string;mode:'LOCAL'|'FABRIC'};
export type VaultDocument={id:string;subject:string;mime:string;data:string;ocr?:string;ocrOriginal?:string;correctedAt?:number;createdAt?:number;expiresAt?:number;purgedAt?:number};
export type PolicyVersion={version:number;rules:Record<string,Claim[]>;createdAt:string;actor:string};
export type SyncNotification={id:string;recipient:string;org?:'Org1MSP'|'Org2MSP';subject?:string;kind:'ISSUED'|'SUPERSEDED';oldRef?:string;version:number;createdAt:string;readAt?:string};
export type State={users:User[];sessions:Record<string,Session>;applications:{id:string;subject:string;status:string;docs:string[];holderJwk?:JWK}[];documents:VaultDocument[];requests:Request[];credentials:Credential[];events:Event[];alerts:{id:string;actor:string;reason:string;score:number;time:string}[];challenges:{id:string;request:string;org:string;expires:number;used:boolean;holderBinding?:string}[];issuer:{privateKey:string;publicKey:string};bankPolicyVersion:number;policyHistory?:PolicyVersion[];notifications?:SyncNotification[];auditAnchors?:{ref:string;salt:string;head:string;commitment:string;receipt?:string;mode:'LOCAL'|'FABRIC';time:string}[];};
export function newState():State{const kp=generateKeyPairSync('ed25519');return {users:[],sessions:{},applications:[],documents:[],requests:[],credentials:[],events:[],alerts:[],challenges:[],issuer:{privateKey:kp.privateKey.export({type:'pkcs8',format:'pem'}).toString(),publicKey:kp.publicKey.export({type:'spki',format:'pem'}).toString()},bankPolicyVersion:1,policyHistory:[{version:1,rules:structuredClone(policies),createdAt:new Date().toISOString(),actor:'SYSTEM'}],notifications:[],auditAnchors:[]}}
export class Store {
 private queue=Promise.resolve();private pool?:Pool;private key:Buffer;private file:string;
 constructor(key:string,file:string,db?:string){this.key=Buffer.from(key,'base64');if(this.key.length!==32)throw Error('STORE_KEY must be 32 random bytes in base64');this.file=file;if(db)this.pool=new Pool({connectionString:db,max:4});}
 private seal(s:State){const iv=randomBytes(12),c=createCipheriv('aes-256-gcm',this.key,iv);c.setAAD(Buffer.from('trusthub-state-v1'));const ct=Buffer.concat([c.update(JSON.stringify(s),'utf8'),c.final()]);return Buffer.concat([iv,c.getAuthTag(),ct]);}
 private open(raw:Buffer){const d=createDecipheriv('aes-256-gcm',this.key,raw.subarray(0,12));d.setAAD(Buffer.from('trusthub-state-v1'));d.setAuthTag(raw.subarray(12,28));return JSON.parse(Buffer.concat([d.update(raw.subarray(28)),d.final()]).toString('utf8')) as State;}
 async init(){if(this.pool){await this.pool.query('CREATE TABLE IF NOT EXISTS trusthub_state (id integer PRIMARY KEY CHECK(id=1), ciphertext bytea NOT NULL)');await this.pool.query('INSERT INTO trusthub_state(id,ciphertext) VALUES(1,$1) ON CONFLICT DO NOTHING',[this.seal(newState())]);}else{await mkdir(dirname(this.file),{recursive:true,mode:0o700});try{await readFile(this.file)}catch(e:any){if(e.code!=='ENOENT')throw e;await writeFile(this.file,this.seal(newState()),{flag:'wx',mode:0o600});}}}
 run<T>(fn:(s:State)=>Promise<T>|T):Promise<T>{const job=this.queue.then(async()=>{if(this.pool){const c=await this.pool.connect();try{await c.query('BEGIN');const row=await c.query('SELECT ciphertext FROM trusthub_state WHERE id=1 FOR UPDATE');const s=this.open(row.rows[0].ciphertext);const out=await fn(s);await c.query('UPDATE trusthub_state SET ciphertext=$1 WHERE id=1',[this.seal(s)]);await c.query('COMMIT');return out;}catch(e){await c.query('ROLLBACK');throw e}finally{c.release()}}else{const s=this.open(await readFile(this.file));const out=await fn(s);const tmp=this.file+'.'+randomUUID();await writeFile(tmp,this.seal(s),{mode:0o600});await rename(tmp,this.file);return out;}});this.queue=job.then(()=>{},()=>{});return job;}
}
export async function issue(s:State,subject:string,version:number,externalHolder?:JWK):Promise<Credential>{
 const ref=id(),holder=makeHolder(),disclosures:Record<string,string>={};
 for(const [name,val] of Object.entries(demoValues)){disclosures[name]=Buffer.from(JSON.stringify([randomBytes(16).toString('base64url'),name,val])).toString('base64url')}
 const kp=externalHolder?undefined:await generateKeyPair('ES256',{extractable:true});
 const holderJwk=externalHolder||await exportJWK(kp!.publicKey),holderSigningKey=kp?await exportJWK(kp.privateKey):undefined;
 const token=await new SignJWT({_sd:Object.values(disclosures).map(digest),_sd_alg:'sha-256',version,holderPublic:holder.pub,cnf:{jwk:holderJwk}}).setProtectedHeader({alg:'EdDSA',typ:'sd-jwt'}).setIssuer('urn:trusthub:Org1MSP').setJti(ref).setIssuedAt().setExpirationTime('365d').sign(await importPKCS8(s.issuer.privateKey,'EdDSA'));
 return {ref,subject,issuer:'Org1MSP',version,status:'ACTIVE',token,disclosures,holderSecret:holder.secret,holderPublic:holder.pub,holderJwk,holderSigningKey};
}
export async function verifyClaims(s:State,c:Credential,claims:Claim[]){
 const {payload}=await jwtVerify(c.token,await importSPKI(s.issuer.publicKey,'EdDSA'),{issuer:'urn:trusthub:Org1MSP',algorithms:['EdDSA'],typ:'sd-jwt'});
 if(payload.jti!==c.ref||payload.version!==c.version||payload.holderPublic!==c.holderPublic||!Array.isArray(payload._sd)||c.status!=='ACTIVE')throw Error('Credential status or signature mismatch');
 if(c.holderJwk){const cnf=payload.cnf as {jwk?:JWK}|undefined;if(!cnf?.jwk||!samePublicJwk(cnf.jwk,c.holderJwk))throw Error('Invalid credential binding');}
 const ds=claims.map(a=>c.disclosures[a]);const result:Record<string,string>={};
 for(let i=0;i<ds.length;i++){const d=ds[i];if(!d||!payload._sd.includes(digest(d)))throw Error('Invalid claim proof');const [salt,name,value]=JSON.parse(Buffer.from(d,'base64url').toString());if(typeof salt!=='string'||name!==claims[i]||typeof value!=='string')throw Error('Invalid disclosure');result[name]=value;}
 return {claims:result,presentation:c.token+'~'+ds.join('~')+'~',issuerPublicKey:s.issuer.publicKey,reference:c.ref,version:c.version};
}
export function samePublicJwk(a:JWK,b:JWK){return a.kty===b.kty&&a.crv===b.crv&&a.x===b.x&&a.y===b.y}
export async function validateHolderJwk(raw:unknown):Promise<JWK>{
 if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error('Invalid holder public key');
 const a=raw as JWK;
 if(a.kty!=='EC'||a.crv!=='P-256'||typeof a.x!=='string'||typeof a.y!=='string'||!/^[-_a-zA-Z0-9]{43}$/.test(a.x)||!/^[-_a-zA-Z0-9]{43}$/.test(a.y)||'d' in a)throw Error('Invalid holder public key');
 const jwk={kty:'EC',crv:'P-256',x:a.x,y:a.y};await importJWK(jwk,'ES256');return jwk;
}
export async function createDemoKeyBinding(c:Credential,presentation:string,nonce:string,audience:string){
 if(!c.holderSigningKey)throw Error('Independent holder signature required');
 return new SignJWT({nonce,sd_hash:digest(presentation)}).setProtectedHeader({alg:'ES256',typ:'kb+jwt'}).setAudience(audience).setIssuedAt().sign(await importJWK(c.holderSigningKey,'ES256'));
}
export async function verifyKeyBinding(c:Credential,presentation:string,kb:string,nonce:string,audience:string){
 if(!c.holderJwk||typeof kb!=='string'||kb.length>4096)return false;
 try{
  const {payload}=await jwtVerify(kb,await importJWK(c.holderJwk,'ES256'),{algorithms:['ES256'],typ:'kb+jwt',audience,maxTokenAge:'2 minutes',requiredClaims:['iat','aud','nonce','sd_hash'],clockTolerance:5});
  return payload.aud===audience&&payload.nonce===nonce&&payload.sd_hash===digest(presentation);
 }catch{return false}
}
export const verifierAudience=(org:string)=>'urn:trusthub:verifier:'+org;
export function currentPolicy(s:State){
 s.policyHistory??=[{version:s.bankPolicyVersion||1,rules:structuredClone(policies),createdAt:new Date().toISOString(),actor:'MIGRATION'}];
 return s.policyHistory.at(-1)!;
}
export function policyAllows(s:State,purpose:string,claims:Claim[],version?:number){
 const active=currentPolicy(s),original=version===undefined?s.policyHistory![0]:s.policyHistory!.find(x=>x.version===version);
 if(!original||!Object.hasOwn(original.rules,purpose)||!Object.hasOwn(active.rules,purpose))return false;
 const base=original.rules[purpose],latest=active.rules[purpose];
 return !!base&&!!latest&&claims.every(x=>base.includes(x)&&latest.includes(x));
}
export function maintainVault(s:State,now=Date.now()) {
 for(const doc of s.documents){
  doc.createdAt??=now;doc.expiresAt??=doc.createdAt+30*86400000;
  if(!doc.purgedAt&&doc.expiresAt<=now){doc.data='';delete doc.ocr;delete doc.ocrOriginal;delete doc.correctedAt;doc.purgedAt=now;event(s,doc.subject,'Document retention expired','PURGED','LOCAL')}
 }
}
export const activeDocument=(d:VaultDocument,now=Date.now())=>!d.purgedAt&&!((d.expiresAt??Infinity)<=now);
const n=secp256k1.Point.Fn.ORDER;
const scalar=()=>{let x:bigint;do{x=BigInt('0x'+randomBytes(32).toString('hex'))}while(x===0n||x>=n);return x};
const hex=(x:bigint)=>x.toString(16).padStart(64,'0');
const challenge=(pub:string,R:string,nonce:string,ref:string)=>BigInt('0x'+hash(JSON.stringify(['trusthub-holder-pok-v1',pub,R,nonce,ref])))%n;
export function makeHolder(){const x=scalar();return {secret:hex(x),pub:secp256k1.Point.BASE.multiply(x).toHex(true)}}
/** Educational Schnorr proof of knowledge of issuer-bound holder secret; not an age/range predicate proof. */
export function proveHolder(secret:string,pub:string,nonce:string,ref:string){const r=scalar(),R=secp256k1.Point.BASE.multiply(r).toHex(true);return {R,z:hex((r+challenge(pub,R,nonce,ref)*BigInt('0x'+secret))%n)}}
export function verifyHolder(pub:string,nonce:string,ref:string,proof:{R:string;z:string}){try{if(!/^[a-f0-9]{64}$/.test(proof.z))return false;const z=BigInt('0x'+proof.z);if(z<=0n||z>=n)return false;const X=secp256k1.Point.fromHex(pub),R=secp256k1.Point.fromHex(proof.R),e=challenge(pub,proof.R,nonce,ref);if(e===0n)return false;return secp256k1.Point.BASE.multiply(z).equals(R.add(X.multiply(e)))}catch{return false}}
export function status(s:State,r:Request){if(r.state!=='GRANTED')return r.state;if(Date.now()>=r.expiresAt)return 'EXPIRED';if(r.uses>=r.maxUses)return 'EXHAUSTED';if(!s.credentials.some(c=>c.ref===r.credRef&&c.status==='ACTIVE'))return 'SUPERSEDED';return 'GRANTED'}
/** Demonstration nearest-centroid binary anomaly classifier, trained only on hand-authored synthetic feature examples. */
const training={normal:[[1,0],[2,0],[3,0],[2,1],[4,1]],anomaly:[[6,4],[8,5],[12,8],[4,3],[10,7]]};
const centroid=(rows:number[][])=>[rows.reduce((a,r)=>a+r[0],0)/rows.length,rows.reduce((a,r)=>a+r[1],0)/rows.length];
export function anomaly(requests:number,denials:number){const x=[Math.min(requests,12),Math.min(denials,8)],dist=(c:number[])=>Math.hypot((x[0]-c[0])/12,(x[1]-c[1])/8);const a=dist(centroid(training.normal)),b=dist(centroid(training.anomaly));return Number((a/(a+b||1)).toFixed(3))}
export function event(s:State,actor:string,action:string,outcome:string,mode:'LOCAL'|'FABRIC',receipt?:string){const e={id:id(),time:new Date().toISOString(),actor,action,outcome,previous:s.events.at(-1)?.hash||'GENESIS',mode, ...(receipt?{receipt}:{})};const full={...e,hash:hash(JSON.stringify(e))};s.events.push(full);return full}
export function auditValid(s:State){return s.events.every((e,i)=>{const {hash:h,...body}=e;return body.previous===(i?s.events[i-1].hash:'GENESIS')&&hash(JSON.stringify(body))===h})}
