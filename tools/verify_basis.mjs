import fs from 'node:fs';
import assert from 'node:assert/strict';
import {defaults,study} from '../web/src/clamp/analysis.mjs';
import {buildBasis,combineBasis} from '../web/src/clamp/basis.mjs';
const {mesh,metrics}=JSON.parse(fs.readFileSync(process.argv[2]));
const rows=[];
let seed=32;
const random=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296);
for(const fluxMode of [false,true]){
 const bc={...defaults,corrected:true,boundaryAreas:metrics.boundaryAreas,fluxMode};
 const basis=buildBasis(mesh,50,bc);
 for(let i=0;i<4;i++){
  const inputs={...bc,hot:85+25*random(),base:15+10*random(),ambient:18+10*random(),flux:10000+5000*random()};
  const full=study(mesh,50,inputs);
  const start=performance.now(),r=combineBasis(basis,inputs),ms=performance.now()-start;
  const maxC=r.temperature.reduce((m,t,j)=>Math.max(m,Math.abs(t-full.temperature[j])),0);
  const maxW=Math.max(Math.abs(r.padW-full.baseW),Math.abs(r.airW-full.airW));
  assert(maxC<1e-6 && maxW<1e-6);
  rows.push({fluxMode,maxC,maxW,combinationMs:ms});
 }
}
fs.writeFileSync(new URL('../docs/basis-checks.json',import.meta.url),JSON.stringify(rows,null,2));
