import {readFile} from 'node:fs/promises';
import {createPrivateKey} from 'node:crypto';
import {connect,signers,type Gateway} from '@hyperledger/fabric-gateway';
import {credentials,Client} from '@grpc/grpc-js';
type Org='Org1MSP'|'Org2MSP';
export class Ledger{
 readonly mode:'LOCAL'|'FABRIC';private conns=new Map<Org,{gateway:Gateway;client:Client}>();
 constructor(mode:string){if(mode!=='LOCAL'&&mode!=='FABRIC')throw Error('LEDGER_MODE must be LOCAL or FABRIC');this.mode=mode;}
 private async connection(org:Org){const existing=this.conns.get(org);if(existing)return existing;const p=org==='Org1MSP'?'ORG1':'ORG2';const env=(n:string)=>{const v=process.env[p+'_'+n];if(!v)throw Error('Missing Fabric configuration '+p+'_'+n);return v};
 const client=new Client(env('ENDPOINT'),credentials.createSsl(await readFile(env('TLS_CERT'))),{'grpc.ssl_target_name_override':env('HOST_ALIAS')});const gateway=connect({client,identity:{mspId:org,credentials:await readFile(env('CLIENT_CERT'))},signer:signers.newPrivateKeySigner(createPrivateKey(await readFile(env('CLIENT_KEY')))),evaluateOptions:()=>({deadline:Date.now()+5000}),endorseOptions:()=>({deadline:Date.now()+10000}),submitOptions:()=>({deadline:Date.now()+10000}),commitStatusOptions:()=>({deadline:Date.now()+15000})});const c={gateway,client};this.conns.set(org,c);return c;}
 async submit(org:Org,func:string,...args:string[]):Promise<string|undefined>{if(this.mode==='LOCAL')return undefined;const {gateway}=await this.connection(org);const contract=gateway.getNetwork(process.env.FABRIC_CHANNEL||'trusthub').getContract(process.env.FABRIC_CHAINCODE||'trusthub');const proposal=contract.newProposal(func,{arguments:args});const tx=await proposal.endorse();const commit=await tx.submit();const status=await commit.getStatus();if(!status.successful)throw Error('Fabric commit invalid');return status.transactionId;}
 async auditAnchor(org:Org,ref:string):Promise<{org:string;commitment:string}|undefined>{
  if(this.mode!=='FABRIC')return undefined;
  const {gateway}=await this.connection(org);
  const contract=gateway.getNetwork(process.env.FABRIC_CHANNEL||'trusthub').getContract(process.env.FABRIC_CHAINCODE||'trusthub');
  const raw=await contract.evaluateTransaction('GetAuditAnchor',ref);
  let value=JSON.parse(Buffer.from(raw).toString('utf8'));
  if(typeof value==='string')value=JSON.parse(value);
  if(typeof value?.org!=='string'||typeof value?.commitment!=='string')throw Error('Invalid audit anchor response');
  return value;
 }
 async health(){if(this.mode==='LOCAL')return false;try{for(const org of ['Org1MSP','Org2MSP'] as const){const {gateway}=await this.connection(org);await gateway.getNetwork(process.env.FABRIC_CHANNEL||'trusthub').getContract(process.env.FABRIC_CHAINCODE||'trusthub').evaluateTransaction('Ping');}return true}catch{return false}}
}
