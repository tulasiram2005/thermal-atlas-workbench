import fs from 'node:fs';
import assert from 'node:assert/strict';
import {study,defaults,readSTL,fidelity,pcg} from '../src/clamp/analysis.mjs';
const {mesh,metrics}=JSON.parse(fs.readFileSync(process.argv[2]??'/tmp/thermal-clamp-mesh.json'));
const boundaries={corrected:true,boundaryAreas:metrics.boundaryAreas};
const buf=fs.readFileSync('public/clamp/phase-1.stl');
const ref=readSTL(buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.byteLength));
const {deviations,signedDistances,...deviation}=fidelity(mesh,ref);
const cases=[];
for(const [n,tight] of [[26,false],[50,false],[50,true],[52,false],[104,false]]){
 const {cells,history,temperature,frames,gradient,...summary}=study(mesh,n,{...defaults,...boundaries,tight});
 assert(Math.abs(summary.balance/summary.input)<1e-5);assert(summary.min>=19.999&&summary.max<=100.001);
 cases.push({tight,...summary});
}
// Five unit-width control volumes with half-cell end resistances and unit conductivity.
const N=5,links=new Int32Array(N*6).fill(-1);
for(let i=0;i<N;i++){if(i)links[6*i]=i-1;if(i+1<N)links[6*i+1]=i+1}
const slab=pcg({diag:[3,2,2,2,3],links,g:1,contact:[]},[200,0,0,0,40],new Float64Array(N));
const error=Math.max(...slab.x.map((t,i)=>Math.abs(t-(100-(i+.5)*16))));
assert(error<1e-9);
const singlePad=[];
for(const tight of [false,true]){
 const r=study(mesh,50,{...defaults,...boundaries,tight,singlePad:true});
 assert(Math.abs(r.balance/r.input)<1e-5);
 singlePad.push({tight,mean:r.mean,baseW:r.baseW,links:r.contacts,residual:r.residual});
}
const result={metrics,deviation,slabMaxErrorC:error,cases,singlePad};
fs.writeFileSync('../docs/clamp-study.json',JSON.stringify(result,null,2)+'\n');
console.log(cases.map(c=>[c.n,c.tight,c.count,c.max,c.baseW,c.balance,c.contacts]),deviation.p95);
