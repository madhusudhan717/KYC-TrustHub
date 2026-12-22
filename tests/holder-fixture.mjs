import {generateKeyPairSync,createHash,sign} from 'node:crypto';
/** Ephemeral, independently held synthetic verifier-acceptance fixture; never use live data or persist this private key. */
export function createHolderFixture(){
 const pair=generateKeyPairSync('ec',{namedCurve:'prime256v1'});
 return {publicJwk:pair.publicKey.export({format:'jwk'}),privateKey:pair.privateKey};
}
export async function presentFixture(send,customer,request,holder){
 const input=await send('/requests/'+request+'/presentation-input',customer);
 const encode=obj=>Buffer.from(JSON.stringify(obj)).toString('base64url');
 const unsigned=encode({alg:'ES256',typ:'kb+jwt'})+'.'+encode({iat:Math.floor(Date.now()/1000),aud:input.audience,nonce:input.nonce,sd_hash:createHash('sha256').update(input.presentation).digest('base64url')});
 const sig=sign('sha256',Buffer.from(unsigned),{key:holder.privateKey,dsaEncoding:'ieee-p1363'}).toString('base64url');
 await send('/requests/'+request+'/present',customer,{nonce:input.nonce,kb:unsigned+'.'+sig});
}
