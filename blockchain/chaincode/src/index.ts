import { Context, Contract, Info, Transaction } from 'fabric-contract-api';
type Cred={issuer:string;version:number;status:string;commitment:string};
type Grant={issuer:string;verifier:string;cred:string;scope:string;expires:number;maxUses:number;uses:number;status:string};
@Info({title:'TrustHub',description:'Synthetic academic credential and grant lifecycle'})
export class TrustHub extends Contract{
 private org(ctx:Context){const x=ctx.clientIdentity.getMSPID();if(!['Org1MSP','Org2MSP'].includes(x))throw Error('Unapproved org');return x}
 private issuer(ctx:Context){if(this.org(ctx)!=='Org1MSP')throw Error('Issuer required')}
 private ref(x:string){if(!/^[0-9a-f]{32}$/.test(x))throw Error('Opaque reference required')}
 private commitment(x:string){if(!/^[0-9a-f]{64}$/.test(x))throw Error('Commitment required')}
 private time(ctx:Context){const t=ctx.stub.getTxTimestamp();return Number(t.seconds.toString())*1000+Math.floor(t.nanos/1000000)}
 private async get<T>(ctx:Context,k:string):Promise<T>{const b=await ctx.stub.getState(k);if(!b.length)throw Error('Missing state');return JSON.parse(Buffer.from(b).toString())}
 private async put(ctx:Context,k:string,v:unknown){await ctx.stub.putState(k,Buffer.from(JSON.stringify(v)))}
 @Transaction(false)
 public async Ping(ctx:Context):Promise<string>{return JSON.stringify({status:'ok',callerMsp:this.org(ctx)})}
 @Transaction()
 public async IssueCredential(ctx:Context,ref:string,commit:string,version:string):Promise<void>{this.issuer(ctx);this.ref(ref);this.commitment(commit);const v=Number(version);if(!Number.isSafeInteger(v)||v<1)throw Error('Bad version');if((await ctx.stub.getState('cred:'+ref)).length)throw Error('Exists');await this.put(ctx,'cred:'+ref,{issuer:'Org1MSP',version:v,status:'ACTIVE',commitment:commit})}
 @Transaction()
 public async ReplaceCredential(ctx:Context,oldRef:string,newRef:string,commit:string,version:string):Promise<void>{this.issuer(ctx);this.ref(oldRef);const old=await this.get<Cred>(ctx,'cred:'+oldRef);if(old.status!=='ACTIVE'||Number(version)!==old.version+1)throw Error('Stale credential');await this.IssueCredential(ctx,newRef,commit,version);old.status='SUPERSEDED';await this.put(ctx,'cred:'+oldRef,old)}
 @Transaction()
 public async GrantConsent(ctx:Context,ref:string,cred:string,verifier:string,scope:string,expires:string,maxUses:string):Promise<void>{this.issuer(ctx);this.ref(ref);this.ref(cred);this.commitment(scope);if(!['Org1MSP','Org2MSP'].includes(verifier))throw Error('Bad verifier');const c=await this.get<Cred>(ctx,'cred:'+cred);const ex=Number(expires),max=Number(maxUses);if(c.status!=='ACTIVE'||!Number.isSafeInteger(ex)||ex<=this.time(ctx)||!Number.isSafeInteger(max)||max<1||max>100)throw Error('Invalid grant');if((await ctx.stub.getState('grant:'+ref)).length)throw Error('Exists');await this.put(ctx,'grant:'+ref,{issuer:'Org1MSP',verifier,cred,scope,expires:ex,maxUses:max,uses:0,status:'GRANTED'})}
 @Transaction()
 public async RevokeConsent(ctx:Context,ref:string):Promise<void>{this.issuer(ctx);this.ref(ref);const g=await this.get<Grant>(ctx,'grant:'+ref);g.status='REVOKED';await this.put(ctx,'grant:'+ref,g)}
 @Transaction()
 public async AuthorizeDisclosure(ctx:Context,ref:string,scope:string,nonce:string):Promise<void>{this.ref(ref);this.commitment(scope);this.ref(nonce);const g=await this.get<Grant>(ctx,'grant:'+ref);const c=await this.get<Cred>(ctx,'cred:'+g.cred);if(this.org(ctx)!==g.verifier||scope!==g.scope||g.status!=='GRANTED'||c.status!=='ACTIVE'||g.expires<=this.time(ctx)||g.uses>=g.maxUses)throw Error('Access denied');const k='challenge:'+nonce;if((await ctx.stub.getState(k)).length)throw Error('Replay');g.uses++;await this.put(ctx,'grant:'+ref,g);await this.put(ctx,k,{grant:ref})}
 @Transaction()
 public async AnchorAudit(ctx:Context,ref:string,commit:string):Promise<void>{this.org(ctx);this.ref(ref);this.commitment(commit);const key='audit:'+ref;if((await ctx.stub.getState(key)).length)throw Error('Exists');await this.put(ctx,key,{org:this.org(ctx),commitment:commit})}
 @Transaction(false)
 public async GetAuditAnchor(ctx:Context,ref:string):Promise<string>{this.org(ctx);this.ref(ref);return JSON.stringify(await this.get<{org:string;commitment:string}>(ctx,'audit:'+ref))}
 @Transaction(false)
 public async GetCredentialStatus(ctx:Context,ref:string):Promise<string>{this.org(ctx);this.ref(ref);return JSON.stringify(await this.get<Cred>(ctx,'cred:'+ref))}
}
export const contracts=[TrustHub];
