import kernel from 'replicad-opencascadejs';
import wasm from 'replicad-opencascadejs/wasm?url';
import {setOC,drawProjection,ProjectionCamera,makeBox} from 'replicad';
import {PARAMS} from './params.mjs';
import {buildModel} from './model.mjs';
import {study,readSTL,fidelity} from './analysis.mjs';
async function loadKernel(){
  const response=await fetch(wasm);
  if(!response.ok)throw Error('Geometry kernel download failed');
  const reader=response.body.getReader(),chunks=[];let bytes=0,reported=0;
  for(;;){
    const {value,done}=await reader.read();if(done)break;
    chunks.push(value);bytes+=value.byteLength;
    if(bytes-reported>=2e6){self.postMessage({kernelBytes:bytes});reported=bytes}
  }
  const binary=new Uint8Array(bytes);let offset=0;
  for(const chunk of chunks){binary.set(chunk,offset);offset+=chunk.length}
  setOC(await kernel({wasmBinary:binary,locateFile:()=>wasm}));
}
const ready=loadKernel();
let current, mesh, reference, key;
function drawing(shape){
  const half=shape.intersect(makeBox([-1,PARAMS.lugY,-1],[106,66,106]));
  return [['Front','XY'],['Plan','XZ'],['Right','YZ'],['Isometric',new ProjectionCamera([180,165,190],[-1,-.8,-1])],[`Section A–A · bolt axis at y = ${PARAMS.lugY} mm`,'XZ']].map(([name,camera],i)=>{
    const {visible,hidden}=drawProjection(i===4?half:shape,camera);
    return {name,box:visible.toSVGViewBox(4),lines:visible.toSVGPaths().flat(),hidden:hidden.toSVGPaths().flat()};
  });
}
self.onmessage=async({data})=>{
  try{
    await ready;
    let payload;
    const next=JSON.stringify([data.params,data.stage]);
    if(next!==key){
      current?.shape.delete();current=buildModel(data.params,data.stage);
      mesh=current.shape.mesh({tolerance:.06,angularTolerance:.15});
      key=next;
    }
    if(data.action==='build')payload={mesh,metrics:current.metrics};
    else if(data.action==='solve')payload=study(mesh,data.n,{...data.bc,boundaryAreas:current.metrics.boundaryAreas},data.transient);
    else if(data.action==='basis'){const {buildBasis}=await import('./basis.mjs');payload=buildBasis(mesh,data.n,{...data.bc,boundaryAreas:current.metrics.boundaryAreas})}
    else if(data.action==='fidelity'){
      reference??=readSTL(await (await fetch('/clamp/phase-1.stl')).arrayBuffer());
      payload=fidelity(mesh,reference);
    }else if(data.action==='drawing')payload=drawing(current.shape);
    else if(data.action==='step')payload=current.shape.blobSTEP();
    else if(data.action==='stl')payload=current.shape.blobSTL({binary:true});
    else throw Error('Unknown operation');
    self.postMessage({id:data.id,payload});
  }catch(e){self.postMessage({id:data.id,error:String(e)})}
};
