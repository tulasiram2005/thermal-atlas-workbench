// Reconstructed from the 2021 drawing. All lengths in mm. Native STL coordinates are Y-up.
import {draw,makeCylinder,makeBox,measureShapeVolumeProperties,measureArea} from 'replicad';
import {PARAMS} from './params.mjs';
function outline(p,inset=0){
  const a=p.pitch/2,r=p.corner-inset,R=p.side+inset;
  const rise=Math.sqrt((R+r)**2-a*a), cx=a-a*r/(R+r), cy=a+rise*r/(R+r);
  const diag=a+r/Math.sqrt(2), side=a+rise-R;
  return draw([-cx,-cy]).threePointsArcTo([cx,-cy],[0,-side])
    .threePointsArcTo([cy,-cx],[diag,-diag]).threePointsArcTo([cy,cx],[side,0])
    .threePointsArcTo([cx,cy],[diag,diag]).threePointsArcTo([-cx,cy],[0,side])
    .threePointsArcTo([-cy,cx],[-diag,diag]).threePointsArcTo([-cy,-cx],[-side,0])
    .threePointsArcTo([-cx,-cy],[-diag,-diag]).close();
}
function flange(p,inset,h){
  return outline(p,inset).sketchOnPlane('XY').extrude(h).rotate(-90,[0,0,0],[1,0,0]).translate([52,0,52]);
}
const vertical=(x,z,r,h)=>makeCylinder(r,h,[x,0,z],[0,1,0]);
// Pads are the prescribed annular contact patches within the planar underside.
function boundaryAreas(shape,p){
  let bore=0,slit=0;
  for(const face of shape.faces){
    const [lo,hi]=face.boundingBox.bounds;
    if(face.geomType==='CYLINDRE' && Math.abs(lo[1])<1e-4 && Math.abs(hi[1]-p.height)<1e-4)
      bore+=measureArea(face);
    if(face.geomType==='PLANE' && hi[2]-lo[2]<1e-4 && Math.abs(Math.abs(lo[2]-52)-p.slot/2)<1e-4)
      slit+=measureArea(face);
  }
  const pad=Math.PI*(Math.min(p.corner,p.mount/2+p.wall)**2-(p.mount/2)**2);
  return {bore,slit,pad,total:measureArea(shape)};
}
export function buildModel(overrides={},stage=6){
  const p={...PARAMS,...overrides}, warnings=[];
  if(!(p.bore>=46&&p.bore<=52&&p.slot>=2&&p.slot<=5))throw Error('Parameters outside the verified modelling range.');
  function blend(shape,filter){
    try{return shape.fillet(p.blend,filter)}catch{warnings.push('A 3 mm blend was suppressed by the CAD kernel.');return shape}
  }
  let s=blend(flange(p,0,p.plate),f=>f.inPlane('XZ',[0,p.plate,0]));
  const mounts=[12,92].flatMap(x=>[12,92].map(z=>[x,z]));
  if(stage>=1){
    let recess=flange(p,p.wall,p.plate-p.wall);
    for(const [x,z] of mounts)recess=recess.cut(vertical(x,z,p.mount/2+p.wall,p.plate));
    recess=recess.cut(vertical(52,52,p.outer/2+p.wall,p.plate));
    recess=blend(recess,f=>f.inDirection("Y"));
    try{recess=recess.fillet(1,f=>f.inPlane('XZ',[0,p.plate-p.wall,0]))}catch{warnings.push('Pocket-ceiling blend suppressed for these dimensions.')}
    s=s.cut(recess);
  }
  if(stage>=2){
    s=s.fuse(vertical(52,52,p.outer/2,p.height));
    s=blend(s,f=>f.inPlane('XZ',[0,p.plate,0]).ofCurveType('CIRCLE').ofLength(Math.PI*p.outer));
    s=s.cut(vertical(52,52,p.bore/2,p.height+1));
  }
  if(stage>=3){
    const slope=Math.tan(Math.PI/12),r=p.lugRadius, x=p.lugX,y=p.lugY;
    const tx=x+r*Math.sin(Math.PI/12),dy=r*Math.cos(Math.PI/12), back=72;
    const span=dy+(tx-back)*slope;
    let lug=draw([back,y-span]).lineTo([tx,y-dy]).threePointsArcTo([tx,y+dy],[x+r,y])
      .lineTo([back,y+span]).close().sketchOnPlane('XY',52-p.lugWidth/2).extrude(p.lugWidth);
    lug=blend(lug,f=>f.either([q=>q.inPlane('XY',52-p.lugWidth/2),q=>q.inPlane('XY',52+p.lugWidth/2)]));
    s=s.fuse(lug).cut(vertical(52,52,p.bore/2,p.height+1));
  }
  if(stage>=4)for(const [x,z] of mounts)s=s.cut(vertical(x,z,p.mount/2,p.plate+1));
  if(stage>=5){
    for(const [z,r,h] of [[51-p.lugWidth/2,p.tap/2,p.lugWidth/2+1],[52,p.clearance/2,p.lugWidth/2+1],[52+p.lugWidth/2-p.counterDepth,p.counter/2,p.counterDepth+1]])
      s=s.cut(makeCylinder(r,h,[p.lugX,p.lugY,z],[0,0,1]));
  }
  if(stage>=6)s=s.cut(makeBox([52,-1,52-p.slot/2],[106,p.height+1,52+p.slot/2]));
  const props=measureShapeVolumeProperties(s);
  return {shape:s,metrics:{boundaryAreas:stage===6?boundaryAreas(s,p):null,volume:props.volume,centroid:props.centerOfMass,area:measureArea(s),bounds:s.boundingBox.bounds,warnings}};
}
