export function propagate(weights,input){
  const layers=[input];
  for(const [l,{w,b}] of weights.entries()){
    const a=layers.at(-1);
    layers.push(b.map((bias,j)=>{
      let v=bias;
      for(let k=0;k<a.length;k++)v+=w[j*a.length+k]*a[k];
      return l===weights.length-1?v:Math.tanh(v);
    }));
  }
  return layers;
}
export function predict(model,x){
  if(x.some((v,j)=>!(v>=model.ranges[j][0] && v<=model.ranges[j][1])))throw Error('Inputs outside training range');
  const features=x.map((v,j)=>(Math.log(v)-model.xMean[j])/model.xStd[j]);
  return propagate(model.weights,features).at(-1).map((v,j)=>Math.exp(v*model.yStd[j]+model.yMean[j]));
}
