import {createHmac,randomBytes,timingSafeEqual} from 'node:crypto';
const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
export function newTotpSecret():string{
 let acc=0,bits=0,out='';
 for(const n of randomBytes(20)){acc=(acc<<8)|n;bits+=8;while(bits>=5){bits-=5;out+=alphabet[(acc>>>bits)&31]}}
 if(bits)out+=alphabet[(acc<<(5-bits))&31];
 return out;
}
function decode(s:string):Buffer{
 if(!/^[A-Z2-7]{32}$/.test(s))throw Error('Invalid authenticator secret');
 let acc=0,bits=0,out:number[]=[];
 for(const ch of s){acc=(acc<<5)|alphabet.indexOf(ch);bits+=5;if(bits>=8){bits-=8;out.push((acc>>>bits)&255)}}
 return Buffer.from(out);
}
export function totpAt(secret:string,step:number):string{
 if(!Number.isSafeInteger(step)||step<0)throw Error('Invalid time step');
 const counter=Buffer.alloc(8);counter.writeBigUInt64BE(BigInt(step));
 const mac=createHmac('sha1',decode(secret)).update(counter).digest(),offset=mac[mac.length-1]&15;
 return String((mac.readUInt32BE(offset)&0x7fffffff)%1000000).padStart(6,'0');
}
export function matchTotp(secret:string,code:unknown,lastStep=-1,now=Date.now()):number|undefined{
 if(typeof code!=='string'||!/^[0-9]{6}$/.test(code))return undefined;
 const step=Math.floor(now/30000);
 for(const candidate of [step,step-1,step+1]){
  if(candidate<=lastStep||candidate<0)continue;
  if(timingSafeEqual(Buffer.from(code),Buffer.from(totpAt(secret,candidate))))return candidate;
 }
 return undefined;
}