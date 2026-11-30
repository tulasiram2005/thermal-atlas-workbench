import fs from 'node:fs';
import {voxelize,assemble,pcg,defaults} from '../web/src/clamp/analysis.mjs';
const {mesh,metrics}=JSON.parse(fs.readFileSync(process.argv[2]));
const grid=voxelize(mesh,50);
const sweep=[];
for(const conductance of [0,250,500,1000,2500,5000,10000,20000]){
  const bc={...defaults,boundaryAreas:metrics.boundaryAreas,corrected:true,fluxMode:true,splitCooling:true,tight:true,contact:Math.max(conductance,1)};
  const sample=assemble(grid,bc);
  const A=conductance?sample:assemble(grid,{...bc,tight:false});
  const r=pcg(A,A.rhs,new Float64Array(grid.cells.length).fill(bc.ambient),0,1e-11);
  let included=0,sum=0;
  for(const [i,j] of sample.contact){sum+=Math.abs(r.x[i]-r.x[j]);included++}
  const meanC=r.x.reduce((a,b)=>a+b,0)/r.x.length;
  sweep.push({conductance,meanC,meanSlitDeltaK:sum/included,residual:r.residual});
}
fs.writeFileSync(new URL('../web/public/data/slit_sweep.json',import.meta.url),JSON.stringify(sweep,null,2)+'\n');
