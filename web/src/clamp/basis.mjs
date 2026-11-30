import {assemble,voxelize,pcg} from './analysis.mjs';

export function buildBasis(mesh,n,bc){
  const grid=voxelize(mesh,n,bc);
  const A=assemble(grid,{...bc,flux:1});
  const N=grid.cells.length,zero=new Float64Array(N);
  const solve=rhs=>pcg(A,rhs,zero,0,1e-10).x;
  const sink=solve(A.sink),bore=bc.fluxMode?zero:solve(A.hot);
  // Uniform prescribed temperatures are an exact constant solution. Derive the
  // remaining basis from this identity and verify independently against full solves.
  const air=sink.map((s,i)=>1-s-bore[i]),flux=bc.fluxMode?solve(A.source):zero;
  return {sink,bore,air,flux,pads:A.sink,films:A.air};
}
export function combineBasis(b,bc){
  const field=new Float64Array(b.sink.length);
  let sum=0,padW=0,airW=0,min=Infinity,max=-Infinity;
  for(let i=0;i<field.length;i++){
    const t=bc.hot*b.bore[i]+bc.base*b.sink[i]+bc.ambient*b.air[i]+bc.flux*b.flux[i];
    field[i]=t;sum+=t;min=Math.min(min,t);max=Math.max(max,t);
    padW+=b.pads[i]*(t-bc.base);airW+=b.films[i]*(t-bc.ambient);
  }
  return {temperature:field,min,max,mean:sum/field.length,padW,airW};
}
