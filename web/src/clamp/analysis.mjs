// SI internally. Sample with cell-centre rays through the rebuilt B-rep tessellation.
import {BufferGeometry, Float32BufferAttribute, Vector3, Ray, DoubleSide} from 'three';
import {MeshBVH} from 'three-mesh-bvh';
export function surface(mesh){
  const g=new BufferGeometry();
  g.setAttribute('position',new Float32BufferAttribute(mesh.vertices,3));
  if(mesh.triangles)g.setIndex(Array.from(mesh.triangles));
  return {g,bvh:new MeshBVH(g)};
}
export function fidelity(replica,reference,count=12000){
  const a=surface(replica), b=surface(reference);
  function sample(source,target,seed){
    const index=source.g.index.array, pos=source.g.attributes.position;
    const v=[new Vector3(),new Vector3(),new Vector3()],cross=new Vector3(),pt=new Vector3();
    const triangle=i=>v.forEach((p,j)=>p.fromBufferAttribute(pos,index[i*3+j]));
    const areas=new Float64Array(index.length/3);let sum=0;
    for(let i=0;i<areas.length;i++){triangle(i);sum+=cross.crossVectors(v[1].sub(v[0]),v[2].sub(v[0])).length()/2;areas[i]=sum}
    const random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
    const distances=[];
    for(let k=0;k<count;k++){
      const area=random()*sum;let lo=0,hi=areas.length-1;
      while(lo<hi){const mid=(lo+hi)>>1;if(areas[mid]<area)lo=mid+1;else hi=mid}
      triangle(lo);const u=Math.sqrt(random()),w=random();
      pt.copy(v[0]).multiplyScalar(1-u).addScaledVector(v[1],u*(1-w)).addScaledVector(v[2],u*w);
      distances.push(target.bvh.closestPointToPoint(pt).distance);
    }
    return distances;
  }
  const one=sample(a,b,42),two=sample(b,a,43);
  const sorted=one.concat(two).sort((x,y)=>x-y);
  const point=new Vector3(),a0=new Vector3(),a1=new Vector3(),a2=new Vector3(),pos=b.g.attributes.position,idx=b.g.index.array;
  const signedDistances=Array.from({length:a.g.attributes.position.count},(_,i)=>{
    point.fromBufferAttribute(a.g.attributes.position,i);
    const hit=b.bvh.closestPointToPoint(point),t=3*hit.faceIndex;
    a0.fromBufferAttribute(pos,idx[t]);a1.fromBufferAttribute(pos,idx[t+1]);a2.fromBufferAttribute(pos,idx[t+2]);
    const normal=a1.sub(a0).cross(a2.sub(a0));
    return hit.distance*(normal.dot(point.sub(hit.point))<0?-1:1);
  });
  const deviations=signedDistances.map(Math.abs);
  const bins=[.05,.1,.2,.3,.5,1,2,Infinity].map((limit,i,limits)=>({upperMm:Number.isFinite(limit)?limit:null,count:sorted.filter(d=>d<=limit&&(i===0||d>limits[i-1])).length}));
  return {samples:sorted.length,mean:sorted.reduce((x,y)=>x+y,0)/sorted.length,p95:sorted[Math.ceil(.95*sorted.length)-1],max:sorted.at(-1),bins,deviations,signedDistances};
}
export function readSTL(buffer){
  const d=new DataView(buffer), count=d.getUint32(80,true),vertices=new Float32Array(count*9);
  if(84+50*count!==buffer.byteLength)throw Error('Invalid reference triangle count');
  for(let i=0;i<count;i++)for(let j=0;j<9;j++)vertices[i*9+j]=d.getFloat32(96+i*50+j*4,true);
  return {vertices};
}
// A shared edge can produce several hits. An entry and exit at the same
// depth are a grazing contact: crossing both leaves the inside state intact.
export function crossingDepths(hits) {
  hits.sort((a, b) => a.point.z - b.point.z);
  const depths = [];
  for (let start = 0; start < hits.length;) {
    const depth = hits[start].point.z;
    let enters = false, exits = false, end = start;
    while (end < hits.length && hits[end].point.z - depth <= 1e-5) {
      const normal = hits[end++].face.normal.z;
      enters ||= normal < 0;
      exits ||= normal > 0;
    }
    if (enters !== exits) depths.push(depth);
    start = end;
  }
  return depths;
}
export function voxelize(mesh,n,settings={}){
  if(!Number.isInteger(n)||n<10||n>104)throw Error('Unsupported grid');
  const h=settings.pitch??104/n, shift=settings.shift??0;
  if(!(h>=1 && h<=10 && shift>=0 && shift<1))throw Error("Unsupported mesh pitch or shift");
  n=Math.ceil(104/h+shift);
  const {bvh}=surface(mesh), ny=Math.ceil((settings.height??60)/h+shift), ids=new Int32Array(n*ny*n).fill(-1);
  const addr=(x,y,z)=>x+n*(y+ny*z),cells=[];
  const ray=new Ray(new Vector3(),new Vector3(0,0,1));
  for(let y=0;y<ny;y++)for(let x=0;x<n;x++){
    ray.origin.set((x+.5-shift)*h+1e-7,(y+.5-shift)*h+2e-7,-2);
    const cuts=crossingDepths(bvh.raycast(ray,DoubleSide));
    if(cuts.length%2)throw Error('Surface ray has an unmatched crossing');
    for(let z=0;z<n;z++)if(cuts.filter(v=>v<(z+.5-shift)*h).length%2){
      ids[addr(x,y,z)]=cells.length;cells.push([x,y,z]);
    }
  }
  // Slender tangencies can leave orphan voxels at intermediate pitch. The CAD solid is connected.
  const seen=new Uint8Array(cells.length),groups=[];
  for(let i=0;i<cells.length;i++)if(!seen[i]){
    const group=[i];seen[i]=1;
    for(let head=0;head<group.length;head++){
      const [x,y,z]=cells[group[head]];
      for(const [dx,dy,dz] of dirs){
        const X=x+dx,Y=y+dy,Z=z+dz;
        if(X<0||X>=n||Y<0||Y>=ny||Z<0||Z>=n)continue;
        const j=ids[addr(X,Y,Z)];if(j>=0&&!seen[j]){seen[j]=1;group.push(j)}
      }
    }
    groups.push(group);
  }
  if(!groups.length)throw Error('No occupied cells');
  const kept=groups.sort((a,b)=>b.length-a.length)[0].sort((a,b)=>a-b).map(i=>cells[i]);
  ids.fill(-1);kept.forEach(([x,y,z],i)=>{ids[addr(x,y,z)]=i});
  return {shift,ids,cells:kept,n,ny,h,discarded:cells.length-kept.length};
}
// Nominal constant room-temperature properties for illustrative sensitivity studies.
// [conductivity W/(m K), density kg/m³, heat capacity J/(kg K), expansion 1/K]
import {materials} from './params.mjs';
export {defaults} from './params.mjs';
const dirs=[[-1,0,0],[1,0,0],[0,-1,0],[0,1,0],[0,0,-1],[0,0,1]];
export function assemble(grid,bc){
  const {cells,ids,n,ny,h,shift=0}=grid,N=cells.length,m=h/1000,area=m*m;
  const [,rho,cp]=materials[bc.material],k=bc.conductivity??materials[bc.material][0],g=k*m;
  const diag=new Float64Array(N),rhs=new Float64Array(N),hot=new Float64Array(N),sink=new Float64Array(N),air=new Float64Array(N),source=new Float64Array(N);
  const links=new Int32Array(N*6).fill(-1),contact=[],lookup=(x,y,z)=>x<0||y<0||z<0||x>=n||y>=ny||z>=n?-1:ids[x+n*(y+ny*z)];
  const feet=bc.singlePad?[92]:[12,92];
  const film=c=>area/(1/c+m/(2*k));
  let hotFaces=0,sinkFaces=0,freeFaces=0,slitFaces=0;
  for(const [i,[x,y,z]] of cells.entries()){
    for(let face=0;face<6;face++){
      const [dx,dy,dz]=dirs[face],j=lookup(x+dx,y+dy,z+dz);
      const crossesSlot=dz!==0 && (x+.5-shift)*h>52 && ((z+.5-shift)*h-52)*((z+dz+.5-shift)*h-52)<0;
      if(j>=0&&!crossesSlot){links[6*i+face]=j;diag[i]+=g;continue}
      const X=(x+.5-shift)*h,Z=(z+.5-shift)*h,rad=Math.hypot(X-52,Z-52);
      const rr=Math.hypot(X+dx*h-52,Z+dz*h-52);
      const slit=dz&&X>52&&Math.abs(Z-52)<bc.slot/2+1.1*h&&dz*(Z-52)<0&&rad>=bc.bore/2;
      if(slit){
        slitFaces++;
        if(bc.tight&&dz===1){
          let zz=z+1;while(zz<n&&lookup(x,y,zz)<0&&(zz-z)*h<=bc.slot+2*h)zz++;
          const q=lookup(x,y,zz);
          if(q>=0&&Math.abs((zz+.5-shift)*h-52)<=bc.slot/2+1.1*h){
            const conduct=area/(1/bc.contact+m/k);contact.push([i,q,conduct]);diag[i]+=conduct;diag[q]+=conduct;
          }
        }
        continue;
      }
      if(rr<bc.bore/2&&rad>=bc.bore/2-.15&&rr<rad){
        hotFaces++;if(bc.fluxMode)source[i]+=bc.flux*area;else hot[i]+=2*g;
      }else if(dy===-1&&(y+.5-shift)*h<h&&feet.some(a=>(bc.splitCooling?[92]:feet).some(b=>Math.hypot(X-a,Z-b)<Math.min(12,(bc.mount??14)/2+5)))){
        sinkFaces++;sink[i]+=bc.fixedBase?2*g:film(bc.baseH);
      }else {freeFaces++;air[i]+=film(bc.hAir)}
    }
  }
  const raw={bore:hotFaces*h*h,pad:sinkFaces*h*h,free:freeFaces*h*h,slit:slitFaces*h*h};
  const areas={};
  if(bc.boundaryAreas){
    const a=bc.boundaryAreas,pad=a.pad*(bc.singlePad?1:bc.splitCooling?2:4);
    const exact={bore:a.bore,pad,slit:a.slit,free:a.total-a.bore-pad-a.slit};
    for(const key of Object.keys(raw)){
      if(!(raw[key]>0 && exact[key]>0))throw Error('Unresolved boundary: '+key);
      areas[key]={exactMm2:exact[key],voxelMm2:raw[key],scale:exact[key]/raw[key]};
    }
  }
  if(bc.corrected && !areas.bore)throw Error('Area correction requires CAD measurements');
  if(bc.corrected){
    for(let i=0;i<N;i++){
      hot[i]*=areas.bore.scale;source[i]*=areas.bore.scale;
      sink[i]*=areas.pad.scale;air[i]*=areas.free.scale;
    }
    for(const link of contact){
      const delta=link[2]*(areas.slit.scale-1);
      diag[link[0]]+=delta;diag[link[1]]+=delta;link[2]+=delta;
    }
  }
  // A two-terminal link joins the closest occupied cells to the steel bolt seats.
  // Its resistance models axial shank conduction only; it excludes preload and contact resistance.
  let boltG=0;
  if(bc.bolt){
    const width=bc.lugWidth??36;
    const seats=[52-width/2,52+width/2].map(zSeat=>{
      let best=-1,dist=Infinity;
      cells.forEach(([x,y,z],i)=>{
        const X=(x+.5-shift)*h,Y=(y+.5-shift)*h,Z=(z+.5-shift)*h;
        if((Z-52)*(zSeat-52)<=0)return;
        const d=(X-88)**2+(Y-42)**2+(Z-zSeat)**2;
        if(d<dist){dist=d;best=i}
      });
      if(best<0)throw Error('Bolt seat unresolved');
      return best;
    });
    boltG=50*Math.PI*(.008/2)**2/(width/1000);
    contact.push([seats[0],seats[1],boltG]);
    for(const i of seats)diag[i]+=boltG;
  }
  for(let i=0;i<N;i++){
    diag[i]+=hot[i]+sink[i]+air[i];rhs[i]=hot[i]*bc.hot+sink[i]*bc.base+air[i]*bc.ambient+source[i];
  }
  if(!hotFaces||!sinkFaces)throw Error('Grid does not resolve the bore or mounting pads');
  return {areas,boltG,diag,rhs,links,hot,sink,air,source,g,contact,mass:rho*cp*m**3,hotFaces,sinkFaces};
}
const dot=(a,b)=>{let sum=0;for(let i=0;i<a.length;i++)sum+=a[i]*b[i];return sum};
export function pcg(A,rhs,initial,storage=0,tol=1e-9){
  const {diag,links,g,contact}=A,N=diag.length,x=Float64Array.from(initial),ap=new Float64Array(N),p=new Float64Array(N),r=new Float64Array(N),z=new Float64Array(N);
  const apply=v=>{
    for(let i=0;i<N;i++){let value=(diag[i]+storage)*v[i];for(let d=0;d<6;d++){let j=links[6*i+d];if(j>=0)value-=g*v[j]}ap[i]=value}
    for(const [i,j,c] of contact){ap[i]-=c*v[j];ap[j]-=c*v[i]}
  };
  apply(x);
  for(let i=0;i<N;i++){r[i]=rhs[i]-ap[i];p[i]=z[i]=r[i]/(diag[i]+storage)}
  const norm=Math.sqrt(dot(rhs,rhs))||1,history=[Math.sqrt(dot(r,r))/norm];let rz=dot(r,z);
  for(let it=0;history.at(-1)>tol&&it<3000;it++){
    apply(p);const alpha=rz/dot(p,ap);
    if(!Number.isFinite(alpha))throw Error('Singular thermal system');
    for(let i=0;i<N;i++){x[i]+=alpha*p[i];r[i]-=alpha*ap[i];z[i]=r[i]/(diag[i]+storage)}
    const nr=dot(r,z);for(let i=0;i<N;i++)p[i]=z[i]+nr/rz*p[i];rz=nr;
    history.push(Math.sqrt(dot(r,r))/norm);
  }
  apply(x);for(let i=0;i<N;i++)r[i]=rhs[i]-ap[i];
  const residual=Math.sqrt(dot(r,r))/norm;
  if(residual>tol*2||!Number.isFinite(residual))throw Error('True residual did not reach tolerance');
  return {x,history,residual};
}
// Each sink entry represents a downward boundary face on one mounting foot.
export function padHeatByFoot(grid, sink, temperature, sinkTemperature) {
  const feet = [12, 92].flatMap(xMm => [12, 92].map(zMm => ({xMm, zMm, faces: 0, watts: 0})));
  const {h, shift = 0} = grid;
  grid.cells.forEach(([x, , z], i) => {
    if (sink[i] === 0) return;
    const right = (x + 0.5 - shift) * h > 52;
    const back = (z + 0.5 - shift) * h > 52;
    const foot = feet[2 * Number(right) + Number(back)];
    foot.faces++;
    foot.watts += sink[i] * (temperature[i] - sinkTemperature);
  });
  return feet;
}
export function study(mesh,n,bc,transient=false){
  const grid=voxelize(mesh,n,bc),A=assemble(grid,bc),N=A.diag.length,initial=new Float64Array(N).fill(bc.ambient);
  const run=pcg(A,A.rhs,initial,0,1e-11);let input=0,baseW=0,airW=0,peak=0,minimum=Infinity,mean=0;
  run.x.forEach((T,i)=>{input+=A.source[i]+A.hot[i]*(bc.hot-T);baseW+=A.sink[i]*(T-bc.base);airW+=A.air[i]*(T-bc.ambient);if(T>run.x[peak])peak=i;minimum=Math.min(minimum,T);mean+=T/N});
  const frames=[];
  if(transient){
    let previous=initial;const step=5,storage=A.mass/step;
    frames.push({time:0,values:Float32Array.from(previous)});
    for(let j=1;j<=12;j++){const b=A.rhs.map((v,i)=>v+storage*previous[i]);previous=pcg(A,b,previous,storage).x;frames.push({time:j*step,values:Float32Array.from(previous)})}
  }
  // Reconstruct the cell-centred gradient from available neighbours for inspection.
  // One-sided differences are used at a missing neighbour. These values are post-processing.
  const gradient=new Float32Array(N*3), k=bc.conductivity??materials[bc.material][0];let maxFlux=0;
  for(let i=0;i<N;i++){
    for(let axis=0;axis<3;axis++){
      const left=A.links[6*i+2*axis],right=A.links[6*i+2*axis+1];
      const span=Number(left>=0)+Number(right>=0);
      gradient[3*i+axis]=span?(run.x[right>=0?right:i]-run.x[left>=0?left:i])/(span*grid.h/1000):0;
    }
    maxFlux=Math.max(maxFlux,k*Math.hypot(gradient[3*i],gradient[3*i+1],gradient[3*i+2]));
  }
  return {padHeat:padHeatByFoot(grid,A.sink,run.x,bc.base),boltConductance:A.boltG,boundaryAreas:A.areas,gridShift:grid.shift,gradient,maxFlux,conductivity:k,discarded:grid.discarded,cells:grid.cells,h:grid.h,n:grid.n,ny:grid.ny,temperature:run.x,residual:run.residual,history:run.history,frames,
    count:N,mean,min:minimum,max:run.x[peak],peak,input,baseW,airW,balance:input-baseW-airW,contacts:A.contact.length,
    boreGrowthMm:bc.bore*materials[bc.material][3]*(mean-bc.ambient),hotFaces:A.hotFaces,sinkFaces:A.sinkFaces};
}
