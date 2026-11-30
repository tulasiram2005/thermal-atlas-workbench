import {chromium} from 'playwright';
import {createServer} from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
const root=path.resolve('dist-demo'), report={layouts:[],errors:[],external:[],checks:[]};
const server=createServer(async(req,res)=>{
 try{const pathname=new URL(req.url,'http://localhost').pathname;const file=path.join(root,pathname==='/'?'index.html':pathname);
 const data=await fs.readFile(file);const cfg=JSON.parse(await fs.readFile('../vercel.json','utf8'));for(const h of cfg.headers.flatMap((rule,i)=>!i||pathname.startsWith('/assets/clamp-cad-worker-')?rule.headers:[]))res.setHeader(h.key,h.value);res.setHeader('Content-Type',({'.js':'text/javascript','.mjs':'text/javascript','.wasm':'application/wasm','.html':'text/html','.css':'text/css','.woff2':'font/woff2','.json':'application/json'})[path.extname(file)]??'application/octet-stream');
 res.end(data)}catch{res.writeHead(404).end()}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
let browser;
try{
 browser=await chromium.launch({channel:process.env.CLAMP_CHROME||'chrome',args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const page=await browser.newPage(); page.on('console',m=>{if(m.type()==='error')console.error(m.text())});page.on('pageerror',console.error);page.on('pageerror',e=>report.errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')report.errors.push(m.text())});
 page.on('request',r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith(base))report.external.push(r.url())});
 const base='http://127.0.0.1:'+server.address().port;
 await page.emulateMedia({reducedMotion:'reduce'});await page.goto(base+'/clamp.html');await page.waitForFunction(()=>document.querySelector('#solve')?.disabled===false,{},{timeout:60000});
 for(const w of [360,768,1280,1920]){
  await page.setViewportSize({width:w,height:900});
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));report.layouts.push(w);
 }
 await page.evaluate(()=>new MutationObserver(()=>console.info(document.querySelector('#status').textContent)).observe(document.querySelector('#status'),{childList:true}));page.on('console',m=>{if(m.type()==='info')console.log(m.text())});await page.click('#compare');await page.waitForFunction(()=>document.querySelector('#fidelity').textContent.includes('P95'));
 await page.locator('summary').filter({hasText:'Slit and solver'}).click();await page.check('#transient');await page.click('#solve');await page.waitForFunction(()=>document.querySelector('#results').textContent.includes('True relative residual'));
 await page.check('#flow');await page.focus('#time');await page.keyboard.press('ArrowLeft');await page.click('#steady');await page.click('#Drawing');
 await page.waitForSelector('#sheet figure:nth-child(5)',{timeout:60000});
 const download=page.waitForEvent('download',{timeout:120000});await page.locator('#JSON').focus();await page.keyboard.press('Enter');assert((await download).suggestedFilename().endsWith('.json'));
 await page.setViewportSize({width:1440,height:900});await fs.mkdir('../results/clamp',{recursive:true});await page.screenshot({path:'../results/clamp/thermal.png',fullPage:true});
 await page.getByRole('button',{name:'Solid',exact:true}).click();await page.evaluate(()=>scrollTo(0,0));await page.screenshot({path:'../results/clamp/solid.png'});
 for (const [width, height] of [[1440,900],[390,844]]) {
   await page.setViewportSize({width,height});
   for (const [name,mode,cut] of [['solid','Solid',100],['thermal','Thermal',100],['deviation','Deviation',100],['section','Thermal',50]]) {
     await page.getByRole('button',{name:mode,exact:true}).click();
     await page.locator('#slice').evaluate((slider,value)=>{slider.value=value;slider.dispatchEvent(new Event('input',{bubbles:true}))},String(cut));
     await page.locator('#scene').scrollIntoViewIfNeeded();
     await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
     await page.screenshot({path:`../results/clamp/${name}-${width}.png`});
   }
 }
 await page.getByRole('button',{name:'Underside',exact:true}).click();
 await page.locator('#prepareBasis').click();
 await page.waitForSelector('#basisControls input');
 await page.locator('#basisControls input').first().focus();await page.keyboard.press('ArrowRight');
 assert.match(await page.locator('#basisSummary').innerText(),/pads.*W/);
 await page.getByRole('button',{name:'Confirm with solver',exact:true}).click();
 await page.waitForFunction(()=>document.querySelector('#surrogate').innerText.includes('Prediction minus solve'));
 await page.getByRole('button',{name:'Thermal settings',exact:true}).click();await page.selectOption('#padSet',{index:2});await page.check('#tight');await page.check('#bolt');await page.uncheck('#transient');
 await page.click('#solve');await page.waitForFunction(()=>document.querySelector('#results').textContent.includes('0.0698 W/K'));
 report.checks.push('Underside inspection','Steady temperature basis','Surrogate confirmed with FVM','Split cooling with bolt bridge');
 await page.getByRole('button',{name:'Parts',exact:true}).click();await page.locator('#slot').focus();await page.keyboard.press('ArrowRight');await page.waitForFunction(()=>!document.querySelector('#solve').disabled);assert(await page.isDisabled('#JSON'));
 await page.emulateMedia({reducedMotion:'no-preference'});await page.selectOption('#spin','Fast');
 const frameCheck=await page.evaluate(async()=>{
   const scene=document.getElementById('scene');
   const sample=()=>{scene.dispatchEvent(new Event('clamp-frame-sample'));return Number(scene.dataset.painted)};
   await new Promise(r=>setTimeout(r,8200));const a=sample(),t=performance.now();
   await new Promise(r=>setTimeout(r,3000));
   return {fps:(sample()-a)*1000/(performance.now()-t),firstPartMs:+scene.dataset.firstPartMs,seatErrorMm:+scene.dataset.seatErrorMm};
 });
 assert(frameCheck.seatErrorMm<1e-4);report.renderer={...frameCheck,environment:'Headless Chrome CI with SwiftShader, 390 px viewport'};
 await page.emulateMedia({reducedMotion:'reduce'});
 report.checks.push('Surface comparison','50-grid solve','Transient keyboard scrub','Drawing sheet','JSON download','Stale result invalidation');
 await page.evaluate(await fs.readFile('node_modules/axe-core/axe.min.js','utf8'));report.axe=await page.evaluate(async()=>(await window.axe.run()).violations.map(v=>({id:v.id,nodes:v.nodes.map(n=>n.target)})));await fs.writeFile('../results/clamp/browser.json',JSON.stringify(report,null,2));assert.deepEqual(report.axe,[]);assert.deepEqual(report.errors,[]);assert.deepEqual(report.external,[]);console.log(JSON.stringify(report));
}finally{await browser?.close();server.close()}
