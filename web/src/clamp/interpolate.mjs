// Geometric interpolation weights are cached across time steps. Coordinates in mm.
export function surfaceWeights(positions,study){
  const {h,n,ny,cells}=study;
  const address=(x,y,z)=>x+n*(y+ny*z);
  const ids=new Map(cells.map(([x,y,z],i)=>[address(x,y,z),i]));
  const lookup=(x,y,z)=>x<0||y<0||z<0||x>=n||y>=ny||z>=n?undefined:ids.get(address(x,y,z));
  const weights=[];
  for(let at=0;at<positions.length;at+=3){
    const pos=[0,1,2].map(k=>positions[at+k]/h-.5);
    const origin=pos.map(Math.floor),frac=pos.map((p,k)=>p-origin[k]);
    const row=[];
    let total=0;
    for(let bit=0;bit<8;bit++){
      const ds=[bit&1,(bit>>1)&1,(bit>>2)&1];
      const index=lookup(...origin.map((p,k)=>p+ds[k]));
      const w=ds.reduce((a,d,k)=>a*(d?frac[k]:1-frac[k]),1);
      if(index!==undefined&&w>0){row.push([index,w]);total+=w}
    }
    if(total){for(const entry of row)entry[1]/=total}
    else{
      let best=Infinity,id=0;
      for(let r=1;r<=Math.max(n,ny);r++){
        for(let z=origin[2]-r;z<=origin[2]+r;z++)for(let y=origin[1]-r;y<=origin[1]+r;y++)for(let x=origin[0]-r;x<=origin[0]+r;x++){
          if(Math.max(Math.abs(x-origin[0]),Math.abs(y-origin[1]),Math.abs(z-origin[2]))!==r)continue;
          const j=lookup(x,y,z);if(j===undefined)continue;
          const d=(pos[0]-x)**2+(pos[1]-y)**2+(pos[2]-z)**2;
          if(d<best){best=d;id=j}
        }
        if(best<=r*r)break;
      }
      row.push([id,1]);
    }
    weights.push(row);
  }
  return weights;
}
