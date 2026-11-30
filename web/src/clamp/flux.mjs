// Integrate steady heat-flow paths on occupied cells. Distances in mm, flux in W/m².
export function traces(study) {
  const {cells, gradient, conductivity:k, h, n, ny}=study;
  const id=(x,y,z)=>x+n*(y+ny*z);
  const lookup=new Map(cells.map(([x,y,z],i)=>[id(x,y,z),i]));
  const at=p=>{
    const [x,y,z]=p.map(v=>Math.floor(v/h));
    if(x<0||x>=n||z<0||z>=n||y<0||y>=ny)return undefined;
    return lookup.get(id(x,y,z));
  };
  const lines=[], step=.35*h;
  for(let seed=0;seed<cells.length;seed+=Math.max(1,Math.floor(cells.length/96))){
    let a=cells[seed].map(v=>(v+.5)*h);const points=[a],speeds=[];
    for(let s=0;s<160;s++){
      const i=at(a);if(i===undefined)break;
      const g=[gradient[3*i],gradient[3*i+1],gradient[3*i+2]],norm=Math.hypot(...g);
      if(norm<1e-6)break;
      const b=a.map((v,j)=>v-step*g[j]/norm);
      if(at(b)===undefined||points.length>4&&Math.hypot(...b.map((v,j)=>v-points.at(-4)[j]))<step*.6)break;
      speeds.push(k*norm);points.push(b);a=b;
    }
    if(speeds.length>=2)lines.push({points,speeds,step});
  }
  return lines;
}
