// Cell-centred Cartesian cross section of an extruded hollow cylinder.
// Insulated ends imply an invariant axial field, so one 2D slice suffices.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {pcg} from '../web/src/clamp/analysis.mjs';

const ri=15,ro=30,length=.06,k=167,Ti=100,To=20;
const exactW=2*Math.PI*k*length*(Ti-To)/Math.log(ro/ri);
function solve(h,corrected){
  const cells=[],ids=new Map();
  const key=(i,j)=>i+','+j;
  for(let i=-Math.ceil(ro/h);i<Math.ceil(ro/h);i++){
    for(let j=-Math.ceil(ro/h);j<Math.ceil(ro/h);j++){
      const r=h*Math.hypot(i+.5,j+.5);
      if(r>=ri && r<=ro){ids.set(key(i,j),cells.length);cells.push([i,j])}
    }
  }
  const N=cells.length, links=new Int32Array(6*N).fill(-1);
  const diagonal=new Float64Array(N),rhs=new Float64Array(N);
  const faces=[[],[]],g=k*length;
  for(const [index,[i,j]] of cells.entries()){
    for(const [face,[di,dj]] of [[-1,0],[1,0],[0,-1],[0,1]].entries()){
      const x=i+di,y=j+dj,other=ids.get(key(x,y));
      if(other===undefined)faces[h*Math.hypot(x+.5,y+.5)<ri?0:1].push(index);
      else{links[6*index+face]=other;diagonal[index]+=g}
    }
  }
  const conductances=faces.map((surface,boundary)=>{
    const radius=[ri,ro][boundary];
    const scale=corrected?2*Math.PI*radius/(h*surface.length):1;
    const conductance=2*g*scale;
    for(const index of surface){diagonal[index]+=conductance;rhs[index]+=conductance*[Ti,To][boundary]}
    return conductance;
  });
  const solution=pcg({diag:diagonal,links,g,contact:[]},rhs,new Float64Array(N),0,1e-12);
  const heatW=faces[0].reduce((q,i)=>q+conductances[0]*(Ti-solution.x[i]),0);
  return {heatW,errorPct:100*(heatW/exactW-1),iterations:solution.history.length-1};
}
const pitches=[4,3,2.5,2,1.5,1];
const rows=pitches.map(pitchMm=>({pitchMm,raw:solve(pitchMm,false),corrected:solve(pitchMm,true)}));
assert(rows.every(row=>Number.isFinite(row.corrected.errorPct)));
const result={innerRadiusMm:ri,outerRadiusMm:ro,lengthM:length,k,Ti,To,exactW,rows};
fs.writeFileSync(new URL('../web/public/data/annulus.json',import.meta.url),JSON.stringify(result,null,2)+'\n');
console.table(rows.map(r=>({pitch:r.pitchMm,raw:r.raw.errorPct,corrected:r.corrected.errorPct})));
