import fs from 'node:fs';
import assert from 'node:assert/strict';
import {study,defaults} from '../web/src/clamp/analysis.mjs';
const {mesh,metrics}=JSON.parse(fs.readFileSync(process.argv[2]));
const rows=[];
for(const scenario of ['four pads','one foot','split cooling']){
  for(const mode of ['open','contact','bolt and contact']){
    const bc={...defaults,boundaryAreas:metrics.boundaryAreas,corrected:true,singlePad:scenario==='one foot',splitCooling:scenario==='split cooling',
      fluxMode:scenario==='split cooling',tight:mode!=='open',bolt:mode==='bolt and contact'};
    const r=study(mesh,50,bc);
    assert(Math.abs(r.balance)<1e-6);
    rows.push({scenario,mode,padW:r.baseW,meanC:r.mean,maxC:r.max,energyImbalanceW:r.balance,boltWperK:r.boltConductance});
  }
}
fs.writeFileSync(new URL('../docs/contact-checks.json',import.meta.url),JSON.stringify(rows,null,2));
