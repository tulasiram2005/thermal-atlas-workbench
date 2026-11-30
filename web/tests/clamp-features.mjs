import fs from 'node:fs';import {createRequire} from 'node:module';import {setOC} from 'replicad';
import {buildModel} from '../src/clamp/model.mjs';import {features} from '../src/clamp/params.mjs';
import {unpack} from '../src/clamp/nominal.mjs';
const require=createRequire(import.meta.url);const kernel=require('replicad-opencascadejs');
setOC(await kernel({wasmBinary:fs.readFileSync(require.resolve('replicad-opencascadejs/wasm'))}));
const dir='public/clamp/features';fs.mkdirSync(dir,{recursive:true});const manifest=[];
for(let stage=0;stage<features.length;stage++){
 const {shape,metrics}=buildModel({},stage);const m=shape.mesh({tolerance:.06,angularTolerance:.15});
 const block=Buffer.concat([new Uint32Array([m.vertices.length,m.triangles.length]),new Float32Array(m.vertices),new Float32Array(m.normals),new Uint32Array(m.triangles)].map(arr=>Buffer.from(arr.buffer)));
 unpack(block.buffer.slice(block.byteOffset,block.byteOffset+block.byteLength));
 fs.writeFileSync(dir+'/'+stage+'.bin',block);manifest.push(metrics);shape.delete();
}
fs.writeFileSync(dir+'/manifest.json',JSON.stringify(manifest));
