import fs from 'node:fs';
import crypto from 'node:crypto';
import {performance} from 'node:perf_hooks';
import {voxelize,assemble,pcg,defaults} from '../web/src/clamp/analysis.mjs';
const {mesh,metrics}=JSON.parse(fs.readFileSync(process.argv[2]));
const grid=voxelize(mesh,50,{pitch:2.5});
let seed=20261201;
const random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
const ranges=[[40,300],[5,40],[300,5000],[100,20000]],N=300;
const columns=ranges.map(([a,b])=>{
  const values=Array.from({length:N},(_,i)=>Math.exp(Math.log(a)+(i+random())/N*Math.log(b/a)));
  for(let i=N-1;i;i--){const j=Math.floor(random()*(i+1));[values[i],values[j]]=[values[j],values[i]]}
  return values;
});
const rows=[];
for(let i=0;i<N;i++){
  const x=columns.map(c=>c[i]);
  const bc={...defaults,splitCooling:true,fluxMode:true,tight:true,corrected:true,boundaryAreas:metrics.boundaryAreas,
    conductivity:x[0],hAir:x[1],baseH:x[2],contact:x[3]};
  const start=performance.now(),A=assemble(grid,bc),r=pcg(A,A.rhs,new Float64Array(grid.cells.length).fill(bc.ambient),0,1e-9);
  let mean=0,pad=0,air=0,input=0;
  r.x.forEach((t,j)=>{mean+=t/r.x.length;pad+=A.sink[j]*(t-bc.base);air+=A.air[j]*(t-bc.ambient);input+=A.source[j]});
  rows.push({x,y:[mean,pad,air,pad/input],ms:performance.now()-start});
}
const sha256=crypto.createHash('sha256').update(JSON.stringify(rows.map(({x,y})=>({x,y})))).digest('hex');
fs.writeFileSync(new URL('../docs/surrogate-training.json',import.meta.url),JSON.stringify({seed:20261201,pitchMm:2.5,ranges,sha256,rows}));
