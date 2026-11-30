import fs from 'node:fs';
import {createRequire} from 'node:module';
import {setOC} from 'replicad';
import {buildModel} from '../src/clamp/model.mjs';
const require=createRequire(import.meta.url);
const path=new URL('../node_modules/replicad-opencascadejs/dist/replicad_single.wasm',import.meta.url).pathname;
const kernel=require(path.replace('.wasm','.cjs'));
setOC(await kernel({wasmBinary:fs.readFileSync(path)}));
for(const [key,min,max] of [['outer',58,64],['height',60,64],['plate',18,21],['mount',13,15],['lugWidth',34,38],['clearance',8.5,9.5]]){
 for(const v of [min,max]){
   const {shape,metrics}=buildModel({[key]:v});
   if(metrics.volume<100000||metrics.volume>200000||!metrics.boundaryAreas.bore)throw Error(key+' invalid solid');
   console.log(key,v,metrics.volume);shape.delete();
 }
}
