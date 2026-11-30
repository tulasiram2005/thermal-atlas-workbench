import fs from 'node:fs';
import {study,defaults} from '../web/src/clamp/analysis.mjs';

const {mesh,metrics}=JSON.parse(fs.readFileSync(process.argv[2]));
const rows=[];
for(const pitch of [4,3,2.5,2.08,2,1.5,1.25,1]){
  for(const shift of [0,1/3,2/3]){
    const bc={...defaults,pitch,shift,corrected:true,boundaryAreas:metrics.boundaryAreas};
    const r=study(mesh,50,bc);
    rows.push({pitchMm:pitch,shift,cells:r.count,meanC:r.mean,padW:r.baseW,
      iterations:r.history.length-1,residual:r.residual,imbalanceW:r.balance,detached:r.discarded});
    console.log(pitch,shift,r.count,r.baseW);
  }
}
fs.writeFileSync(new URL('../web/public/data/mesh_study.json',import.meta.url),JSON.stringify(rows,null,2)+'\n');
