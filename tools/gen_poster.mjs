import fs from 'node:fs';
import {study,defaults} from '../web/src/clamp/analysis.mjs';
import {surfaceWeights} from '../web/src/clamp/interpolate.mjs';
const {mesh,metrics}=JSON.parse(fs.readFileSync(process.argv[2]));
const run=study(mesh,50,{...defaults,boundaryAreas:metrics.boundaryAreas,corrected:true});
const values=surfaceWeights(mesh.vertices,run).map(row=>row.reduce((s,[i,w])=>s+w*run.temperature[i],0));
const palette=[[11,27,58],[30,78,140],[58,160,184],[231,225,196],[242,179,90],[228,87,46],[122,16,32]];
const colors=values.flatMap(t=>{
 const u=Math.max(0,Math.min(1,(t-20)/80))*6,i=Math.min(5,Math.floor(u));
 return palette[i].map((c,j)=>{const srgb=(c+(palette[i+1][j]-c)*(u-i))/255;return srgb<=.04045?srgb/12.92:((srgb+.055)/1.055)**2.4});
});
const arrays=[new Float32Array(mesh.vertices),new Float32Array(mesh.normals),new Uint32Array(mesh.triangles),new Float32Array(colors)];
let end=0;
const bufferViews=arrays.map((a,i)=>{const byteOffset=end;end+=a.byteLength;return {buffer:0,byteOffset,byteLength:a.byteLength,target:i===2?34963:34962}});
const accessors=arrays.map((a,i)=>({bufferView:i,componentType:i===2?5125:5126,count:i===2?a.length:a.length/3,type:i===2?'SCALAR':'VEC3'}));
accessors[0].min=metrics.bounds[0];accessors[0].max=metrics.bounds[1];
const doc={asset:{version:'2.0',generator:'Clampforge'},scene:0,scenes:[{nodes:[0]}],nodes:[{mesh:0,scale:[.001,.001,.001]}],
 meshes:[{primitives:[{attributes:{POSITION:0,NORMAL:1,COLOR_0:3},indices:2}]}],buffers:[{byteLength:end}],bufferViews,accessors};
const raw=JSON.stringify(doc),json=Buffer.from(raw.padEnd(Math.ceil(raw.length/4)*4,' ')),header=Buffer.alloc(20),binHeader=Buffer.alloc(8);
header.writeUInt32LE(0x46546c67);header.writeUInt32LE(2,4);header.writeUInt32LE(28+json.length+end,8);header.writeUInt32LE(json.length,12);header.write('JSON',16);binHeader.writeUInt32LE(end);binHeader.writeUInt32LE(0x004e4942,4);
fs.writeFileSync(new URL('../web/public/clamp/nominal-thermal.glb',import.meta.url),Buffer.concat([header,json,binHeader,...arrays.map(a=>Buffer.from(a.buffer))]));
