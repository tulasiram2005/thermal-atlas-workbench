import * as T from 'three';

// Sample a cell-centred field on a half-millimetre section. The containing
// voxel supplies the material mask; only active neighbours enter interpolation.
export function sectionSurface(study,values,axis,offset,ramp,domain,lookup){
  const d={X:0,Y:1,Z:2}[axis],u=(d+1)%3,v=(d+2)%3;
  const dims=[study.n,study.ny,study.n],h=study.h,ext=dims.map(n=>n*h);
  const width=Math.ceil(2*ext[u]),height=Math.ceil(2*ext[v]);
  const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
  const ctx=canvas.getContext('2d'),image=ctx.createImageData(width,height);
  const at=(a,b,c)=>a<0||b<0||c<0||a>=dims[0]||b>=dims[1]||c>=dims[2]?undefined:lookup.get(a+study.n*(b+study.ny*c));
  const palette=Array.from({length:256},(_,i)=>ramp(i/255).convertLinearToSRGB().toArray().map(x=>Math.round(x*255)));
  const levels=new Int16Array(width*height).fill(-32768);
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const p=[0,0,0];p[d]=offset/h;p[u]=(x+.5)*dims[u]/width;p[v]=(height-y-.5)*dims[v]/height;
    const nearest=at(...p.map(Math.floor));if(nearest===undefined)continue;
    const lo=p.map(t=>Math.floor(t-.5)),frac=p.map((t,k)=>t-.5-lo[k]);
    let sum=0,mass=0;
    for(let n=0;n<8;n++){
      const dx=n&1,dy=n>>1&1,dz=n>>2;
      const id=at(lo[0]+dx,lo[1]+dy,lo[2]+dz);if(id===undefined)continue;
      const w=(dx?frac[0]:1-frac[0])*(dy?frac[1]:1-frac[1])*(dz?frac[2]:1-frac[2]);
      sum+=w*values[id];mass+=w;
    }
    const t=mass?sum/mass:values[nearest],i=x+y*width,l=Math.floor(t/5);
    const line=(x&&levels[i-1]!==-32768&&levels[i-1]!==l)||(y&&levels[i-width]!==-32768&&levels[i-width]!==l);
    levels[i]=l;
    const idx=Math.min(255,Math.max(0,Math.round(255*(t-domain[0])/(domain[1]-domain[0]||1))));
    image.data.set([...(line?[230,226,215]:palette[idx]),255],i*4);
  }
  ctx.putImageData(image,0,0);
  const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;
  const surface=new T.Mesh(new T.PlaneGeometry(ext[u],ext[v]),new T.MeshBasicMaterial({map:texture,alphaTest:.5,side:T.DoubleSide,toneMapped:false}));
  const vectors=[new T.Vector3(1,0,0),new T.Vector3(0,1,0),new T.Vector3(0,0,1)];
  surface.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(vectors[u],vectors[v],vectors[d]));
  surface.position.fromArray(ext.map((e,k)=>k===d?offset:e/2));return surface;
}
