import * as T from 'three';
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js';
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js';
import {interpolateInferno} from 'd3-scale-chromatic';
import {sectionSurface} from './section.mjs';
import {makeHardware} from './hardware.mjs';
import {surfaceWeights} from './interpolate.mjs';
import {traces} from './flux.mjs';
const ramp=['#0b1b3a','#1e4e8c','#3aa0b8','#e7e1c4','#f2b35a','#e4572e','#7a1020'].map(c=>new T.Color(c));
export function colour(v,inferno){
 const t=Math.max(0,Math.min(1,v));
 if(inferno)return new T.Color(interpolateInferno(t));
 const u=t*(ramp.length-1),i=Math.min(Math.floor(u),ramp.length-2);
 return ramp[i].clone().lerp(ramp[i+1],u-i);
}
export function instrument(host,onPick,onHover){
 const renderer=new T.WebGLRenderer({antialias:true,alpha:false,preserveDrawingBuffer:true});
 renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.localClippingEnabled=true;
 renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=.85;renderer.setClearColor(0x101216);host.append(renderer.domElement);
 renderer.domElement.setAttribute('aria-label','Clamp model. Use the camera presets and section slider for keyboard inspection.');
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(34,1,.5,1200),orbit=new OrbitControls(camera,renderer.domElement);
 const pmrem=new T.PMREMGenerator(renderer),room=new RoomEnvironment(),environment=pmrem.fromScene(room);
 scene.environment=environment.texture;pmrem.dispose();room.dispose();
 orbit.target.set(52,21,52);orbit.enableDamping=true;orbit.minDistance=65;orbit.maxDistance=500;
 const hardware=makeHardware();scene.add(hardware.shaft,hardware.screw,hardware.washer);
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const key=new T.DirectionalLight(0xfff1d3,2.8);key.position.set(-80,160,70);scene.add(key,new T.HemisphereLight(0xeaf2ff,0x58442c,1.5));
 const rim=new T.DirectionalLight(0x9cc9d6,1);rim.position.set(60,45,-100);scene.add(rim);
 const disc=new T.Mesh(new T.CylinderGeometry(84,84,1,100),new T.MeshStandardMaterial({color:0x101216,roughness:.88}));disc.position.set(52,-.5,52);scene.add(disc);
 const ticks=[];for(let i=0;i<36;i++){let a=i*Math.PI/18;for(const r of [79,i%3?81:83])ticks.push(52+r*Math.cos(a),.025,52+r*Math.sin(a))}
 const marks=new T.BufferGeometry();marks.setAttribute('position',new T.Float32BufferAttribute(ticks,3));const scaleMarks=new T.LineSegments(marks,new T.LineBasicMaterial({color:0x62676e}));scene.add(scaleMarks);
 let flowLines,particles,paths=[],flowKey,phases=[],flowOn=false;
 let cap,fieldDomain,cellLookup,capCache;
 let weights,surfaceT,surfaceColours,errorColours,dirty=true;
 let part,field=null,mesh,mode='Solid',deviation,result,values,scale,axis='Y',clip=1,wire=false,spin=0,lastTouch=0,gradient=false;
 const poses={Iso:[1.4,1.1,1.55],Front:[0,.01,2.3],Right:[2.3,.01,0],Underside:[0,-2.3,.001],Top:[0,2.3,.001],'Bore-down':[0,2.3,.001]};
 function pose(name){
   const half=Math.min(Math.atan(Math.tan(camera.fov*Math.PI/360)*camera.aspect),camera.fov*Math.PI/360);
   const distance=1.12*87/Math.sin(half);
   camera.position.fromArray(poses[name]).normalize().multiplyScalar(distance).add(orbit.target);orbit.maxDistance=Math.max(distance*1.6,500);orbit.update();dirty=true;
 }
 function drop(obj){if(obj){scene.remove(obj);obj.geometry.dispose();obj.material.dispose()}}
 function section(){
   const limits={X:104,Y:result?result.ny*result.h:60,Z:104},v={X:new T.Vector3(-1,0,0),Y:new T.Vector3(0,-1,0),Z:new T.Vector3(0,0,-1)};
   const drawCap=result && clip>0 && clip<1 && ['Thermal','Mesh'].includes(mode);
   const same=capCache && capCache.values===values && capCache.axis===axis && capCache.clip===clip && capCache.domain===fieldDomain;
   if(!drawCap || !same){if(cap){cap.material.map.dispose();drop(cap);cap=null}capCache=null}
   if(drawCap && !cap){cap=sectionSurface(result,values,axis,clip*limits[axis],t=>colour(t,gradient),fieldDomain,cellLookup);scene.add(cap);capCache={values,axis,clip,domain:fieldDomain}}
   for(const o of [field,part,flowLines,particles])if(o)o.material.clippingPlanes=clip>=1?[]:[new T.Plane(v[axis],clip*limits[axis])];
 }
 function paint(){
   dirty=true;if(!part)return;
   part.visible=mode!=='Mesh'||!field;
   if(field)field.visible=!part.visible;
   if(flowLines){flowLines.visible=flowOn&&(mode==='Thermal'||mode==='Mesh');particles.visible=flowLines.visible&&!reduced.matches}
   part.material.wireframe=wire;
   part.material.transparent=mode==='X-ray';part.material.opacity=mode==='X-ray'?.34:1;
   const compare=mode==='Deviation'&&deviation;
   const thermal=mode==='Thermal'&&surfaceColours;
   if(thermal||compare)part.geometry.setAttribute('color',thermal?surfaceColours:errorColours);
   part.material.vertexColors=Boolean(compare||thermal);part.material.color.set(compare||thermal?0xffffff:0xb38e55);
   part.material.metalness=compare||thermal?0:.9;part.material.needsUpdate=true;section();
 }
 function model(m){
   weights=null;surfaceColours=null;surfaceT=null;mesh=m;drop(flowLines);drop(particles);flowLines=null;particles=null;flowKey=null;drop(part);drop(field);field=null;result=null;deviation=null;
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(mesh.vertices,3));g.setIndex(new T.Uint32BufferAttribute(mesh.triangles,1));
   g.setAttribute('normal',new T.Float32BufferAttribute(mesh.normals,3));
   part=new T.Mesh(g,new T.MeshPhysicalMaterial({roughness:.42,envMapIntensity:.6,clearcoat:0,side:T.DoubleSide}));scene.add(part);paint();
 }
 function errors(data){deviation=data;const c=[];data.signedDistances.forEach(d=>{const target=new T.Color(d<0?0x5fd3e0:0xf2b35a);const v=Math.abs(d)<=.1?new T.Color(0xb6f23c):new T.Color(0x2a2d33).lerp(target,Math.min(1,Math.abs(d)/data.p95));v.toArray(c,c.length)});errorColours=new T.Float32BufferAttribute(c,3);paint()}
 function thermal(data,temperatures,inferno,domain){
   if(result!==data){weights=null;cellLookup=new Map(data.cells.map(([x,y,z],i)=>[x+data.n*(y+data.ny*z),i]))}
   fieldDomain=domain;
   result=data;values=temperatures;scale=inferno;
   if(!field||field.count!==data.count){
     drop(field);field=new T.InstancedMesh(new T.BoxGeometry(data.h*.995,data.h*.995,data.h*.995),new T.MeshBasicMaterial(),data.count);scene.add(field);
   }
   const matrix=new T.Matrix4(),min=domain[0],max=domain[1];
   weights??=surfaceWeights(mesh.vertices,data);
   surfaceT=weights.map(row=>row.reduce((sum,[i,w])=>sum+w*temperatures[i],0));
   const colors=new Float32Array(surfaceT.length*3);
   surfaceT.forEach((t,i)=>colour((t-min)/(max-min||1),inferno).toArray(colors,3*i));
   surfaceColours=new T.BufferAttribute(colors,3);
   for(let i=0;i<data.count;i++){const [x,y,z]=data.cells[i].map(c=>(c+.5)*data.h);field.setMatrixAt(i,matrix.makeTranslation(x,y,z));field.setColorAt(i,colour((temperatures[i]-min)/(max-min||1),inferno))}
   field.instanceMatrix.needsUpdate=true;field.instanceColor.needsUpdate=true;gradient=inferno;paint();return [min,max];
 }
 function flow(data,enabled){
   flowOn=enabled;
   if(enabled&&flowKey!==data){
     drop(flowLines);drop(particles);flowKey=data;paths=traces(data);
     const coords=[];for(const {points} of paths)for(let i=1;i<points.length;i++)coords.push(...points[i-1],...points[i]);
     const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(coords,3));
     flowLines=new T.LineSegments(geometry,new T.LineBasicMaterial({color:0x59d4e0,transparent:true,opacity:.46}));scene.add(flowLines);
     const moving=new T.BufferGeometry();moving.setAttribute('position',new T.Float32BufferAttribute(new Float32Array(paths.length*3),3));
     particles=new T.Points(moving,new T.PointsMaterial({color:0xffffff,size:1.3}));particles.frustumCulled=false;scene.add(particles);
     phases=paths.map(()=>0);
   }
   paint();
 }
 function move(dt){
   if(!particles?.visible)return;
   paths.forEach(({points,speeds,step},j)=>{
     const i=Math.floor(phases[j]),t=phases[j]-i;
     particles.geometry.attributes.position.setXYZ(j,...points[i].map((v,k)=>v+(points[i+1][k]-v)*t));
     phases[j]=(phases[j]+dt*30*speeds[i]/Math.max(1,flowKey.maxFlux)/step)%speeds.length;
   });
   particles.geometry.attributes.position.needsUpdate=true;
 }
 let down;renderer.domElement.addEventListener('pointerdown',e=>{lastTouch=performance.now();down=[e.clientX,e.clientY]});
 function probe(e,pin){
   if(!part)return;
   const b=renderer.domElement.getBoundingClientRect(),ray=new T.Raycaster();
   ray.setFromCamera(new T.Vector2(2*(e.clientX-b.left)/b.width-1,1-2*(e.clientY-b.top)/b.height),camera);
   const obj=field?.visible?field:part;
   const hit=ray.intersectObject(obj).find(h=>!obj.material.clippingPlanes?.some(p=>p.distanceToPoint(h.point)<0));
   if(!hit)return;
   let temp=null,flux=null;
   if(obj===field){temp=values[hit.instanceId]}
   else if(mode==='Thermal'&&surfaceT){
     const face=[hit.face.a,hit.face.b,hit.face.c],pos=part.geometry.attributes.position;
     const bary=T.Triangle.getBarycoord(hit.point,...face.map(i=>new T.Vector3().fromBufferAttribute(pos,i)),new T.Vector3()).toArray();
     temp=face.reduce((v,j,k)=>v+bary[k]*surfaceT[j],0);
   }
   if(temp!==null && result && values===result.temperature){
     const p=hit.point.toArray().map(v=>Math.floor(v/result.h)),i=obj===field?hit.instanceId:cellLookup.get(p[0]+result.n*(p[1]+result.ny*p[2]));
     if(i!==undefined)flux=result.conductivity*Math.hypot(...result.gradient.subarray(3*i,3*i+3));
   }
   (pin?onPick:onHover)?.(hit.point.toArray(),temp,flux);
 }
 let lastHover=0;
 renderer.domElement.addEventListener('pointermove',e=>{if(e.buttons||field?.visible||performance.now()-lastHover<80)return;lastHover=performance.now();probe(e,false)});
 renderer.domElement.addEventListener('pointerup',e=>{if(down&&Math.hypot(e.clientX-down[0],e.clientY-down[1])<=4)probe(e,true);down=null});
 const resize=new ResizeObserver(()=>{const {clientWidth:w,clientHeight:h}=host;if(w&&h){renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();pose('Iso')}});resize.observe(host);
 let framesPainted=0;let last=performance.now();pose('Iso');renderer.setAnimationLoop(now=>{move(Math.min(.05,(now-last)/1000));last=now;orbit.autoRotate=spin>0&&!reduced.matches&&performance.now()-lastTouch>8000;orbit.autoRotateSpeed=spin;const moved=orbit.update();if(dirty||moved||particles?.visible){disc.visible=camera.position.y>=0;scaleMarks.visible=disc.visible;renderer.render(scene,camera);framesPainted++;if(part&&!host.dataset.firstPartMs)host.dataset.firstPartMs=String(performance.now());dirty=false}});
 host.addEventListener('clamp-frame-sample',()=>{host.dataset.painted=String(framesPainted);host.dataset.seatErrorMm=String(mesh?Math.abs(part.geometry.attributes.position.array.reduce((min,v,i)=>i%3===1?Math.min(min,v):min,Infinity)-(disc.position.y+.5)):NaN)});
 return {hardware:settings=>{hardware.set(settings);dirty=true},model,thermal,errors,flow,pose,section:(a,c)=>{axis=a;clip=c;section();dirty=true},mode:v=>{mode=v;paint()},wire:v=>{wire=v;paint()},spin:v=>{spin=v},up:z=>{camera.up.set(0,z?0:1,z?1:0);orbit.update()},canvas:renderer.domElement,part:()=>part};
}
