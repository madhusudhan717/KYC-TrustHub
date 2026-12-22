import {performance} from 'node:perf_hooks';
import {anomaly,newState,issue,verifyClaims,makeHolder,proveHolder,verifyHolder} from '../apps/api/dist/core.js';
import assert from 'node:assert/strict';
const cases=[
 [1,1,0],[2,1,0],[3,1,0],[4,0,0],[5,1,0],[2,0,0],
 [7,5,1],[9,5,1],[11,6,1],[5,4,1],[6,5,1],[12,7,1]
];
const predictions=cases.map(([requests,denials,label])=>({requests,denials,label,score:anomaly(requests,denials)}));
let truePositive=0,trueNegative=0,falsePositive=0,falseNegative=0;
for(const p of predictions){const pred=p.score>=.5;if(p.label===1&&pred)truePositive++;else if(p.label===0&&!pred)trueNegative++;else if(pred)falsePositive++;else falseNegative++}
const state=newState(),subject='synthetic-benchmark';
const times=[];
for(let i=0;i<20;i++){
 const t=performance.now(),cred=await issue(state,subject,i+1),v=await verifyClaims(state,cred,['Age over 18','KYC verified']);
 assert.deepEqual(Object.keys(v.claims).sort(),['Age over 18','KYC verified']);
 const h=makeHolder(),p=proveHolder(h.secret,h.pub,'test-'+i,cred.ref);
 assert.equal(verifyHolder(h.pub,'test-'+i,cred.ref,p),true);
 assert.equal(verifyHolder(h.pub,'wrong-'+i,cred.ref,p),false);
 times.push(performance.now()-t);
}
times.sort((a,b)=>a-b);
const report={scope:'synthetic offline microbenchmark; not live Fabric latency or real fraud model accuracy',cases:predictions.length,truePositive,trueNegative,falsePositive,falseNegative,meanMs:Number((times.reduce((a,b)=>a+b,0)/times.length).toFixed(2)),p95Ms:Number(times[Math.ceil(.95*times.length)-1].toFixed(2)),iterations:times.length,exampleDisclosure:{illustrativeBaselineAttributes:12,disclosedAttributes:2,percentReduction:Number((100*(1-2/12)).toFixed(2))},limitations:'Hand-authored holdout scenarios, no real KYC data or measured end-to-end network costs. Possession proof is educational, not age range proof.'};
console.log(JSON.stringify(report,null,2));