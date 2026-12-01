import '@fontsource/instrument-serif/latin-400.css';
import '@fontsource/schibsted-grotesk/latin-400.css';
import '@fontsource/ibm-plex-mono/latin-400.css';
import './clamp.css';
import {renderEvidence} from './evidence.mjs';
import {PARAMS,features,defaults,materials} from './params.mjs';
import {unpack,unpackPoster} from './nominal.mjs';
import {instrument} from './scene.mjs';
import measured from '../../../docs/stl_measurements.json';
import evidence from '../../../docs/clamp-study.json';
const dimensions=[['outer','Collar OD',58,64,1],['height','Collar height',60,64,1],['plate','Plate thickness',18,21,1],['mount','Mounting hole Ø',13,15,.5],['lugWidth','Lug width',34,38,1],['clearance','Bolt clearance Ø',8.5,9.5,.25]];
const $=id=>document.getElementById(id);
const options=(items)=>items.map(x=>`<option value="${x}">${x}</option>`).join('');
const select=(id,title,items)=>`<label>${title}<select id="${id}">${options(items)}</select></label>`;
const range=(id,title,min,max,value,step,unit)=>`<label>${title}<output id="${id}Value">${value} ${unit}</output><input id="${id}" type="range" min="${min}" max="${max}" step="${step}" value="${value}" data-unit="${unit}"></label>`;
const number=(id,title,val,min,max)=>`<label>${title}<input id="${id}" type="number" value="${val}" min="${min}" max="${max}" required></label>`;
$('bench').innerHTML=`<header><a href="/">← Thermal Atlas</a><span>Model Mania / 2021</span></header>
<div class="mast"><h1>Clampforge</h1><span>MM–2021 / Split clamp flange</span><small>mm · °C · W</small></div>
<div class="bench"><aside aria-label="Geometry and features"><h2>Feature tree</h2><div id="tree">${features.map((s,i)=>`<button data-stage="${i}" aria-pressed="${i===6}"><span>0${i+1}</span>${s}</button>`).join('')}</div>
<div class="replay"><label>Build replay<input id="sequence" type="range" min="0" max="6" value="6"></label><button id="replay">Replay features</button><button id="skip" hidden>Skip to final</button></div><h2>Dimensions</h2>${range('bore','Shaft bore',46,52,50,.5,'mm')}${range('slot','Saw cut',2,5,3,.25,'mm')}
<details class="more-dimensions"><summary>More dimensions</summary>${dimensions.map(([id,label,min,max,step])=>range(id,label,min,max,PARAMS[id],step,'mm')).join('')}</details><small>Edits rebuild the solid.</small><div class="metrics" id="geometry"></div></aside>
<section class="viewport" aria-label="Model inspection"><div class="viewbar">${select('mode','Display',['Solid','Thermal','Deviation','Mesh','X-ray'])}${select('pose','Camera',['Iso','Top','Front','Right','Underside','Bore-down'])}</div>
<div id="scene"><div id="loading">Building the clamp…</div></div><div class="viewbar"><label><input id="wire" type="checkbox"> Wireframe</label><label><input id="zup" type="checkbox"> Z-up camera</label>${select('spin','Turntable',['Off','Slow','Fast'])}</div>
<div class="cut">${select('axis','Section axis',['Y','X','Z'])}${range('slice','Cut position',0,100,100,1,'%')}</div><p id="probe">Select two points on the part to measure their separation.</p>
<ol id="pinned" aria-label="Pinned probes"></ol><div id="legend"></div><details class="assembly"><summary>Assembly inspection</summary><label><input type="checkbox" id="shaft"> Show shaft</label><label><input type="checkbox" id="screw"> Show M8 screw and washer</label><label><input type="checkbox" id="explode"> Separate fasteners</label><p>Illustrative assembly. The tapped lug receives the screw. Preload and deformation are unmeasured.</p></details><label class="flow"><input id="flow" type="checkbox" disabled> Steady heat-flow paths</label><div id="timeline" hidden>${range('time','Heat-up time',0,60,60,5,'s')}<button id="play">Play heat-up</button><button id="steady">Steady field</button></div></section>
<aside aria-label="Thermal boundary conditions"><h2>Thermal study</h2><form id="setup">${select('padSet','Cooling scenario',['Four bolted pads','Single cold foot · +X/+Z','Split cooling · two +Z feet'])}${select('material','Material',Object.keys(materials))}${select('grid','Footprint grid',['26 × 26','50 × 50','4 mm pitch','3 mm pitch','2.5 mm pitch','2 mm pitch','1.5 mm pitch'])}
${select('source','Bore condition',['Fixed temperature','Heat flux'])}${number('hot','Bore temperature (°C)',100,25,500)}${number('flux','Bore flux (W/m²)',12000,1,1000000)}
${select('baseType','Mounting pads',['Contact to sink','Fixed temperature'])}${number('base','Sink temperature (°C)',20,0,150)}${number('baseH','Pad conductance (W/m²K)',1800,10,100000)}
${number('ambient','Air temperature (°C)',22,0,150)}${number('hAir','Air film (W/m²K)',12,1,500)}
<label><input type="checkbox" id="tight"> Bridge slit with contact</label><label><input id="bolt" type="checkbox"> Add steel M8 thermal bridge</label><label><input id="corrected" type="checkbox" checked> Area-corrected boundaries</label>${number('contact','Slit conductance (W/m²K)',2500,10,100000)}
<label><input type="checkbox" id="transient"> Include 60 s heat-up</label><button id="solve" class="primary">Run thermal study</button></form></aside></div>
<section id="instant" hidden><h2>Temperature sensitivity</h2><p>Steady-field preview for the completed geometry and contacts. The evidence export contains the original solve.</p><button id="prepareBasis">Prepare temperature sliders</button><div id="basisControls"></div><output id="basisSummary"></output></section><div id="kpis" role="group" aria-label="Completed study"></div><p role="status" id="status"></p><section class="report"><div><h2>Thermal evidence</h2><div id="results">Run the study to inspect heat flow and the energy balance.</div></div><div><h2>Reference comparison</h2><button id="compare">Compare surfaces</button><div id="fidelity">Area-weighted sampling in both directions.</div></div></section>
<section class="exports"><h2>Drawing and exports</h2><div>${['Drawing','STEP','STL','GLB','JSON','Print report'].map(x=>`<button id="${x.replace(' ','')}">${x}</button>`).join('')}<label><input id="inferno" type="checkbox"> Inferno palette</label><label><input id="autoRange" type="checkbox"> Auto temperature range</label></div><p><a href="/clamp/Clampforge-study.pdf">Download the nominal study (PDF)</a> · <a href="/clamp/nominal-thermal.glb" download>Nominal thermal field (GLB)</a></p><div id="sheet"></div></section>
<section class="surrogate-panel" id="surrogate" aria-label="Approximate conductance explorer"></section><section class="study-plots" aria-label="Nominal verification studies" id="studies"></section><details><summary>Mesh refinement and model limits</summary><p>ANSYS-style post-processing. Cell-centred finite volumes on the rebuilt geometry. Fixed-temperature or flux bore, selectable cooled mounting pads, convection on other exposed faces. The open slot is insulated. Tightening adds a thermal contact path with prescribed conductance; bolt preload and elastic deformation are unmeasured. Properties are nominal constants. Backward Euler uses 5 s steps.</p><p>Default open-gap study, measured on the nominal CAD reconstruction.</p><table><thead><tr><th>Cell pitch</th><th>Solid cells</th><th>Mean °C</th><th>Sink W</th></tr></thead><tbody>${evidence.cases.filter(c=>!c.tight&&[26,52,104].includes(c.n)).map(c=>`<tr><td>${c.h} mm</td><td>${c.count}</td><td>${c.mean.toFixed(2)}</td><td>${c.baseW.toFixed(2)}</td></tr>`).join('')}</tbody></table><p>Stair-stepped boundaries change the effective pad and bore area. Check mesh sensitivity before using heat rates. Free bore growth uses the mean temperature and unconstrained isotropic expansion. A small algebraic residual alone cannot establish physical accuracy.</p></details>`;
renderEvidence($('studies')).catch(e=>{$('studies').textContent=e.message});
$('padSet').addEventListener('change',()=>{if($('padSet').selectedIndex===2){$('source').selectedIndex=1;$('flux').value=12000}invalidate()});
let basisGeneration=0;
let view,refreshSurrogate,previousPoint=null;
const fmt=(v,d=2)=>Number(v).toFixed(d);
const probeText=(point,temp,flux)=>'XYZ ('+point.map(v=>fmt(v)).join(', ')+') mm'+(temp==null?'':' · '+fmt(temp)+' °C')+(flux==null?'':' · '+fmt(flux/1000)+' kW/m²');
try{view=instrument($('scene'),(point,temp,flux)=>{
 const row=document.createElement('li');row.textContent=probeText(point,temp,flux);$('pinned').append(row);if($('pinned').children.length>3)$('pinned').firstChild.remove();
 const delta=previousPoint?point.map((v,i)=>v-previousPoint[i]):null;
 $('probe').textContent=`XYZ (${point.map(v=>fmt(v)).join(', ')}) mm${temp===null?'':' · '+fmt(temp)+' °C'}${delta?' · ΔXYZ '+delta.map(v=>fmt(v)).join(', ')+' mm · Distance '+fmt(Math.hypot(...delta))+' mm':''}`;previousPoint=point;
},(point,temp,flux)=>{$('probe').textContent=probeText(point,temp,flux)})}catch{$('loading').textContent='WebGL unavailable. Numerical studies, drawing and exports are available.'}
let worker;const pending=new Map();
let serial=0,stage=6,revision=0,timer,working=false,valid=false,metrics,result,comparison,runSettings,frame=-1,player;
function message(s){$('status').textContent=s}
function request(action,data={}){if(!worker){worker=new Worker(new URL('./worker.mjs',import.meta.url),{type:'module'});worker.onmessage=receive;worker.onerror=failed}return new Promise((resolve,reject)=>{const id=++serial;pending.set(id,{resolve,reject});worker.postMessage({id,action,params:params(),stage,...data})})}
const receive=({data})=>{if(data.kernelBytes){message('Geometry kernel · '+(data.kernelBytes/1e6).toFixed(1)+' MB loaded');return}const p=pending.get(data.id);if(!p)return;pending.delete(data.id);data.error?p.reject(Error(data.error)):p.resolve(data.payload)};
const failed=e=>{pending.forEach(p=>p.reject(Error(e.message)));pending.clear();message('The calculation worker could not load. Reload to try again.')};
const params=()=>Object.fromEntries(['bore','slot',...dimensions.map(d=>d[0])].map(id=>[id,+$(id).value]));
const nominalShape=()=>Object.entries(params()).every(([k,v])=>v===PARAMS[k]);
const value=id=>+$ (id).value;
const bc=()=>({...defaults,...params(),material:$('material').value,singlePad:$('padSet').selectedIndex===1,splitCooling:$('padSet').selectedIndex===2,corrected:$('corrected').checked,bolt:$('tight').checked && $('bolt').checked,tight:$('tight').checked,fixedBase:$('baseType').selectedIndex===1,fluxMode:$('source').selectedIndex===1,...Object.fromEntries(['hot','flux','ambient','base','hAir','baseH','contact'].map(k=>[k,value(k)]))});
function controls(){
 for(const id of ['solve','compare','STEP','STL','GLB','Drawing','Printreport','JSON'])$(id).disabled=working||!valid||(['solve','compare'].includes(id)&&stage!==6)||(id==='JSON'&&!result);
 $('bolt').disabled=!$('tight').checked;
 $('flux').disabled=!$('source').selectedIndex;$('hot').disabled=!!$('source').selectedIndex;$('baseH').disabled=!!$('baseType').selectedIndex;$('contact').disabled=!$('tight').checked;
 for(const id of ['flux','hot','baseH','contact','bolt'])$(id).closest('label').hidden=$(id).disabled;
}
function table(rows){return '<dl>'+rows.map(([k,v])=>'<div><dt>'+k+'</dt><dd>'+v+'</dd></div>').join('')+'</dl>'}
function invalidate(){
 basisGeneration++;previousPoint=null;$('pinned').replaceChildren();$('instant').hidden=true;$('basisControls').replaceChildren();$('basisSummary').textContent='';$('prepareBasis').hidden=false;
 clearInterval(player);$('kpis').replaceChildren();$('play').textContent='Play heat-up';result=null;frame=-1;$('flow').disabled=true;$('timeline').hidden=true;$('legend').textContent='';
 $('results').textContent='Run the study for the current settings.';if(['Thermal','Mesh'].includes($('mode').value))$('mode').value='Solid';view?.mode($('mode').value);controls();
}
const samples=new Map();
const manifest=fetch('/clamp/features/manifest.json').then(r=>r.json());
async function nominal(i){
 if(!samples.has(i))samples.set(i,fetch(i===6?'/clamp/nominal-thermal.glb':'/clamp/features/'+i+'.bin').then(r=>r.arrayBuffer()).then(i===6?unpackPoster:unpack));
 return {metrics:(await manifest)[i],mesh:await samples.get(i)};
}
let replayTimer;
function stopReplay(){clearInterval(replayTimer);replayTimer=null;$('skip').hidden=true}
function stageTo(i){stage=i;$('sequence').value=String(i);document.querySelectorAll('[data-stage]').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.stage===stage)));rebuild()}
function replay(){if(working)return;stopReplay();stageTo(0);$('skip').hidden=false;replayTimer=setInterval(()=>{if(stage===5)stopReplay();stageTo(Math.min(6,stage+1))},900)}
$('replay').onclick=replay;$('skip').onclick=()=>{stopReplay();stageTo(6)};$('sequence').oninput=()=>{stopReplay();stageTo(+$('sequence').value)};
async function rebuild(){
 const id=++revision;refreshSurrogate?.();valid=false;invalidate();comparison=null;$('sheet').replaceChildren();$('fidelity').textContent='Compare the current solid with the supplied STL.';
 clearTimeout(timer);message('Rebuilding CAD features…');
 timer=setTimeout(async()=>{try{
 const response=nominalShape()?await nominal(stage):await request('build');if(id!==revision)return;
 metrics=response.metrics;view?.model(response.mesh);if(view)$('loading').hidden=true;
 $('geometry').innerHTML=table([['Volume',fmt(metrics.volume/1000,2)+' cm³'],['Surface',fmt(metrics.area/100,2)+' cm²']]);
 valid=true;message(features[stage]+' ready.'+(metrics.warnings.length?' '+metrics.warnings.join(' '):''));
 }catch(e){if(id===revision)message(String(e))}finally{controls()}},160)
}
async function job(label,fn){if(working||!valid)return;stopReplay();working=true;controls();message(label+'…');
 document.querySelectorAll('#tree button,#sequence,#replay,#skip,#slot,#bore,.more-dimensions input,#setup input,#setup select').forEach(el=>el.disabled=true);
 try{await fn();message(label+' complete.')}catch(e){message(String(e))}finally{working=false;document.querySelectorAll('#tree button,#sequence,#replay,#skip,#slot,#bore,.more-dimensions input,#setup input,#setup select').forEach(el=>el.disabled=false);controls()}}
function showField(){if(!result)return;const values=frame<0?result.temperature:result.frames[frame].values;
 const bounds=view?.thermal(result,values,$('inferno').checked,$('autoRange').checked?[values.reduce((a,b)=>Math.min(a,b),Infinity),values.reduce((a,b)=>Math.max(a,b),-Infinity)]:[20,100]);
 $('mode').value='Thermal';view?.mode('Thermal');$('flow').disabled=frame>=0;view?.flow(result,$('flow').checked&&frame<0);$('legend').textContent=bounds?`Temperature · ${fmt(bounds[0])} — ${fmt(bounds[1])} °C · ${frame<0?'steady':frame*5+' s'}`:'';
}
$('setup').onsubmit=e=>{e.preventDefault();job('Thermal solve',async()=>{
 runSettings={bc:{...bc(),...($('grid').selectedIndex>=2?{pitch:Number($('grid').value.split(' ')[0])}:{})},n:$('grid').selectedIndex>=2?50:parseInt($('grid').value),transient:$('transient').checked};result=await request('solve',runSettings);frame=-1;
 $('results').innerHTML=table([['Active cells',result.count.toLocaleString()],['Pitch',fmt(result.h)+' mm'],['Temperature range',fmt(result.min)+' – '+fmt(result.max)+' °C'],['Mean',fmt(result.mean)+' °C'],['Bore input',fmt(result.input)+' W'],['Pad removal',fmt(result.baseW)+' W'],['Air removal',fmt(result.airW)+' W'],['Imbalance',result.balance.toExponential(2)+' W'],['True relative residual',result.residual.toExponential(2)],['PCG iterations',result.history.length-1],['Slit contact links',result.contacts],['Peak reconstructed flux',fmt(result.maxFlux/1000)+' kW/m²'],['Peak gradient',fmt(result.maxFlux/result.conductivity)+' K/m'],['Detached voxels excluded',result.discarded],['Hot cell centre',result.cells[result.peak].map(v=>fmt((v+.5)*result.h)).join(', ')+' mm'],['Free bore growth',fmt(result.boreGrowthMm,3)+' mm']]);
 $('results').insertAdjacentHTML('beforeend',table([['Steel bolt bridge',fmt(result.boltConductance,4)+' W/K'],...Object.entries(result.boundaryAreas).map(([key,a])=>[key+' · CAD / voxel (mm²)',fmt(a.exactMm2,1)+' / '+fmt(a.voxelMm2,1)+' · ×'+fmt(a.scale,3)])]));
 const padRows = result.padHeat.map(foot =>
   '<tr><th scope="row">'+foot.xMm+', '+foot.zMm+'</th><td>'+foot.faces+'</td><td>'+fmt(foot.watts)+'</td></tr>'
 ).join('');
 $('results').insertAdjacentHTML('beforeend',
   '<details><summary>Heat through each mounting foot</summary><table><thead><tr><th scope="col">Foot centre X, Z (mm)</th><th scope="col">Pad faces</th><th scope="col">Heat to sink (W)</th></tr></thead><tbody>'+padRows+'</tbody></table></details>');
 const kpis=[['Peak',fmt(result.max)+' °C'],['Mean',fmt(result.mean)+' °C'],['Pad share',fmt(100*result.baseW/result.input,1)+' %'],['Residual',result.residual.toExponential(1)],['Pitch',fmt(result.h)+' mm']];
 $('kpis').innerHTML=kpis.map(([l,v])=>'<div><small>'+l+'</small><strong>'+v+'</strong></div>').join('');
 const chart=document.createElementNS('http://www.w3.org/2000/svg','svg');
 chart.setAttribute('viewBox','0 0 320 100');chart.setAttribute('role','img');chart.setAttribute('aria-label','PCG relative residual on a logarithmic scale versus iteration');
 const line=document.createElementNS(chart.namespaceURI,'polyline');
 const logs=result.history.map(x=>Math.log10(Math.max(x,1e-16))),high=Math.max(...logs),low=Math.min(...logs);
 line.setAttribute('points',logs.map((v,i)=>(6+308*i/Math.max(1,logs.length-1))+','+(6+88*(high-v)/(high-low||1))).join(' '));
 line.setAttribute('fill','none');line.setAttribute('stroke','#c9a15b');line.setAttribute('stroke-width','1.5');chart.append(line);
 chart.setAttribute('viewBox','-42 -10 375 137');
 for(const [x,y,t] of [[-38,10,Math.pow(10,high).toExponential(0)],[-38,91,Math.pow(10,low).toExponential(0)],[6,110,'0'],[275,110,String(logs.length-1)],[115,119,'Iteration']]){
   const tick=document.createElementNS(chart.namespaceURI,'text');tick.setAttribute('x',x);tick.setAttribute('y',y);tick.setAttribute('fill','currentColor');tick.setAttribute('font-size','10');tick.textContent=t;chart.append(tick);
 }
 if(result.input>0&&result.baseW>=0&&result.airW>=0){
   const fraction=Math.max(0,Math.min(100,100*result.baseW/result.input));
   const bar=document.createElement('div');bar.className='heat-bar';bar.style.background='linear-gradient(to right,#c9a15b '+fraction+'%,#5fd3e0 '+fraction+'%)';
   const label=document.createElement('p');label.textContent='Heat out · pads '+fmt(fraction,1)+'% / air '+fmt(100-fraction,1)+'%';$('results').append(label,bar);
 }
 const caption=document.createElement('p');caption.textContent='PCG convergence · log relative residual vs iteration';$('results').append(caption,chart);
 $('instant').hidden=false;$('timeline').hidden=!result.frames.length;showField();
})};
$('compare').onclick=()=>job('Surface comparison',async()=>{comparison=await request('fidelity');view?.errors(comparison);$('mode').value='Deviation';view?.mode('Deviation');$('fidelity').innerHTML=table([
 ['Surface samples',comparison.samples],['Volume delta',fmt(100*(metrics.volume/measured.volume_mm3-1))+' %'],['Area delta',fmt(100*(metrics.area/measured.area_mm2-1))+' %'],['Centroid distance',fmt(Math.hypot(...metrics.centroid.map((v,i)=>v-measured.centroid_mm[i])),3)+' mm'],['Envelope ΔXYZ',metrics.bounds[1].map((v,i)=>fmt(v-metrics.bounds[0][i]-(measured.bounds[1][i]-measured.bounds[0][i]),3)).join(', ')+' mm'],['Mean / P95 / sampled max',[comparison.mean,comparison.p95,comparison.max].map(v=>fmt(v,3)).join(' / ')+' mm']]);$('legend').textContent='Signed surface distance · '+fmt(Math.min(...comparison.signedDistances),3)+' to '+fmt(Math.max(...comparison.signedDistances),3)+' mm · cyan inside, amber outside, lime within ±0.10 mm.';
});
async function sheet(){const views=await request('drawing');$('sheet').innerHTML='<h3>Split clamp · dimension sheet</h3><div class="views">'+views.map(v=>`<figure><svg role="img" aria-label="${v.name}" viewBox="${v.box}"><g fill="none" stroke="currentColor" stroke-width=".35"><path opacity=".4" stroke-dasharray="1 1" d="${v.hidden.join(' ')}"/><path d="${v.lines.join(' ')}"/></g></svg><figcaption>${v.name}</figcaption></figure>`).join('')+'</div><p>Dimensions in mm · OD '+params().outer+' · bore '+params().bore+' · height '+params().height+' · mounts 4 × Ø'+params().mount+' on 80 square · slot '+params().slot+'</p><p>Yves Chaudron / Frank 3D · SOLIDWORKS Model Mania · CC BY-NC-SA 4.0</p>'}
$('Drawing').onclick=()=>job('Drawing',sheet);$('Printreport').onclick=()=>job('Report',async()=>{await sheet();window.print()});
function save(blob,name){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='clampforge-'+name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
for(const ext of ['STEP','STL'])$(ext).onclick=()=>job(ext,async()=>save(await request(ext.toLowerCase()),'phase-1.'+ext.toLowerCase()));
$('GLB').onclick=()=>job('GLB',async()=>{if(!view)throw Error('WebGL required for GLB export');const {GLTFExporter}=await import('three/examples/jsm/exporters/GLTFExporter.js');const obj=view.part().clone();obj.visible=true;save(new Blob([await new GLTFExporter().parseAsync(obj,{binary:true})]),'phase-1.glb')});
$('JSON').onclick=()=>save(new Blob([JSON.stringify({units:{length:'mm',temperature:'°C',heat:'W'},inputs:runSettings,result},(_,v)=>ArrayBuffer.isView(v)?Array.from(v):v)]),'study.json');
$('setup').oninput=invalidate;
document.querySelectorAll('input[type=range]').forEach(el=>el.addEventListener('input',()=>{if($(el.id+'Value'))$(el.id+'Value').textContent=el.value+' '+el.dataset.unit}));
$('tree').onclick=e=>{const btn=e.target.closest('button');if(btn){stopReplay();stageTo(+btn.dataset.stage)}};
for(const key of Object.keys(params()))$(key).oninput=rebuild;$('pose').onchange=()=>view?.pose($('pose').value);$('wire').onchange=()=>view?.wire($('wire').checked);$('zup').onchange=()=>view?.up($('zup').checked);
$('spin').onchange=()=>view?.spin($('spin').selectedIndex);$('slice').oninput=$('axis').onchange=()=>view?.section($('axis').value,value('slice')/100);
$('mode').onchange=()=>{let m=$('mode').value;if(m==='Deviation'&&!comparison){$('mode').value='Solid';message('Compare surfaces to inspect deviation.')}if((m==='Thermal'||m==='Mesh')&&!result){$('mode').value='Solid';message('Run a thermal study first.')}view?.mode($('mode').value);if(['Solid','X-ray'].includes($('mode').value))$('legend').textContent=''};
$('flow').onchange=()=>{if(result)view?.flow(result,$('flow').checked&&frame<0)};
$('autoRange').onchange=$('inferno').onchange=()=>{if(result)showField()};$('time').oninput=()=>{frame=value('time')/5;showField()};
$('play').onclick=()=>{if($('play').textContent==='Pause'){clearInterval(player);$('play').textContent='Play heat-up';return}$('play').textContent='Pause';player=setInterval(()=>{frame=(frame+1)%result.frames.length;$('time').value=String(frame*5);$('timeValue').textContent=frame*5+' s';showField()},450)};
$('steady').onclick=()=>{clearInterval(player);$('play').textContent='Play heat-up';frame=-1;showField()};
$('grid').selectedIndex=1;if(view&&!matchMedia('(prefers-reduced-motion: reduce)').matches){$('spin').selectedIndex=1;view.spin(1);if(!sessionStorage.getItem('clamp-intro')){sessionStorage.setItem('clamp-intro','1');replay()}else rebuild()}else rebuild();

import('./surrogate-panel.mjs').then(({mountSurrogate})=>mountSurrogate($('surrogate'),([conductivity,hAir,baseH,contact])=>request('solve',{n:50,bc:{...defaults,conductivity,hAir,baseH,contact,pitch:2.5,corrected:true,tight:true,fluxMode:true,splitCooling:true}}),()=>stage===6&&nominalShape())).then(fn=>{refreshSurrogate=fn}).catch(e=>{$('surrogate').textContent=e.message});

$('prepareBasis').onclick=()=>job('Temperature basis',async()=>{
 const revision=basisGeneration,inputs={...runSettings.bc},b=await request('basis',runSettings);
 const {combineBasis}=await import('./basis.mjs');
 if(revision!==basisGeneration)return;
 const holder=$('basisControls');holder.replaceChildren();$('prepareBasis').hidden=true;
 const update=()=>{
   const r=combineBasis(b,inputs);
   view?.thermal(result,r.temperature,$('inferno').checked,[20,100]);view?.mode('Thermal');$('mode').value='Thermal';
   view?.flow(result,false);
   $('legend').textContent='Steady sensitivity preview · 20 – 100 °C';
   $('basisSummary').textContent='Mean '+fmt(r.mean)+' °C · pads '+fmt(r.padW)+' W · air '+fmt(r.airW)+' W';
 };
 for(const key of (inputs.fluxMode?['flux','base','ambient']:['hot','base','ambient'])){
   const input=document.createElement('input'),label=document.createElement('label'),out=document.createElement('output');
   input.type='range';input.min=key==='flux'?1:0;input.max=key==='flux'?100000:Math.max(160,inputs[key]);input.value=inputs[key];out.textContent=input.value;
   label.textContent=({flux:'Bore flux (W/m²)',hot:'Bore (°C)',base:'Sink (°C)',ambient:'Air (°C)'})[key];label.append(out,input);holder.append(label);
   input.oninput=()=>{inputs[key]=+input.value;out.textContent=input.value;update()};
 }
 update();
});

for(const id of ['mode','pose']){
 const control=$(id),original=control.parentElement,group=document.createElement('div');
 group.className='segments';group.setAttribute('role','group');group.setAttribute('aria-label',id==='mode'?'Field display':'Camera presets');
 original.after(group);original.hidden=true;
 for(const option of control.options){
   const button=document.createElement('button');button.type='button';button.dataset.choice=option.value;
   button.textContent=option.value;button.onclick=()=>{control.value=option.value;control.dispatchEvent(new Event('change'));sync()};
   group.append(button);
 }
 function sync(){for(const button of group.children)button.setAttribute('aria-pressed',String(control.value===button.dataset.choice))}
 control.addEventListener('change',sync);new MutationObserver(sync).observe($('status'),{childList:true});sync();
}

function updateAssembly(){view?.hardware({showShaft:$('shaft').checked,showScrew:$('screw').checked,exploded:$('explode').checked,tight:$('tight').checked,bore:params().bore})}
for(const id of ['shaft','screw','explode','tight','bore'])$(id).addEventListener('input',updateAssembly);

if('serviceWorker' in navigator && location.protocol==='https:')navigator.serviceWorker.register('/clamp-kernel-sw.js',{scope:'/clamp.html'}).catch(()=>{});
import {instrumentLayout} from './layout.mjs';
instrumentLayout();
