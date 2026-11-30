import fs from 'node:fs';
import {predict,propagate} from '../web/src/clamp/surrogate.mjs';
const file=rel=>new URL(rel,import.meta.url);
const data=JSON.parse(fs.readFileSync(file('../docs/surrogate-training.json')));
const train=data.rows.slice(0,240),held=data.rows.slice(240);
function stats(key){
  const logs=train.map(row=>row[key].map(Math.log));
  const mean=logs[0].map((_,j)=>logs.reduce((s,r)=>s+r[j]/logs.length,0));
  return [mean,mean.map((m,j)=>Math.sqrt(logs.reduce((s,r)=>s+(r[j]-m)**2/logs.length,0)))];
}
const [xMean,xStd]=stats('x'),[yMean,yStd]=stats('y');
let seed=731;
const rand=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296);
const sizes=[4,32,32,4];
const weights=sizes.slice(1).map((n,l)=>({w:Array.from({length:n*sizes[l]},()=> (2*rand()-1)*Math.sqrt(6/(n+sizes[l]))),b:Array(n).fill(0)}));
const zeros=()=>weights.map(({w,b})=>({w:new Float64Array(w.length),b:new Float64Array(b.length)}));
const m=zeros(),v=zeros();
const examples=train.map(({x,y})=>[x.map((t,j)=>(Math.log(t)-xMean[j])/xStd[j]),y.map((t,j)=>(Math.log(t)-yMean[j])/yStd[j])]);
let step=0;
for(let epoch=0;epoch<450;epoch++){
  for(let i=examples.length-1;i>0;i--){const j=Math.floor(rand()*(i+1));[examples[i],examples[j]]=[examples[j],examples[i]]}
  for(let start=0;start<examples.length;start+=24){
    const grad=zeros();step++;
    for(const [x,target] of examples.slice(start,start+24)){
      const a=propagate(weights,x);
      let delta=a.at(-1).map((t,j)=>(t-target[j])/24);
      for(let l=2;l>=0;l--){
        const prev=a[l],back=new Float64Array(prev.length);
        delta.forEach((d,j)=>{
          grad[l].b[j]+=d;
          for(let k=0;k<prev.length;k++){const ix=j*prev.length+k;grad[l].w[ix]+=d*prev[k];back[k]+=weights[l].w[ix]*d}
        });
        delta=back.map((d,k)=>d*(1-prev[k]**2));
      }
    }
    for(let l=0;l<weights.length;l++)for(const key of ['w','b'])for(let j=0;j<weights[l][key].length;j++){
      const g=grad[l][key][j];
      m[l][key][j]=.9*m[l][key][j]+.1*g;v[l][key][j]=.999*v[l][key][j]+.001*g*g;
      weights[l][key][j]-=.001*m[l][key][j]/(1-.9**step)/(Math.sqrt(v[l][key][j]/(1-.999**step))+1e-8);
    }
  }
}
const model={ranges:data.ranges,xMean,xStd,yMean,yStd,weights,sha256:data.sha256};
const parity=held.map(({x,y})=>({actual:y,predicted:predict(model,x)}));
model.metrics=['Mean temperature','Pad heat','Air heat','Pad share'].map((name,j)=>{
 const avg=held.reduce((s,r)=>s+r.y[j]/held.length,0);
 const e=parity.map(r=>Math.abs(r.actual[j]-r.predicted[j])).sort((a,b)=>a-b);
 return {name,mae:e.reduce((s,t)=>s+t/e.length,0),max:e.at(-1),p95:e[Math.ceil(.95*e.length)-1],
 r2:1-e.reduce((s,t)=>s+t*t,0)/held.reduce((s,r)=>s+(r.y[j]-avg)**2,0)};
});
const start=performance.now();for(let i=0;i<10000;i++)predict(model,held[i%60].x);
model.predictionMs=(performance.now()-start)/10000;model.solverMedianMs=held.map(r=>r.ms).sort((a,b)=>a-b)[30];
fs.writeFileSync(file('../web/public/data/surrogate.json'),JSON.stringify(model));
fs.writeFileSync(file('../web/public/data/parity.json'),JSON.stringify(parity));
console.table(model.metrics);
