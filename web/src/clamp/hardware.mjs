import * as T from 'three';

// Illustrative shaft and clamp screw, in the same millimetre frame as the CAD body.
// The tapped lug is the female thread in this design.
export function makeHardware(){
  const steel=new T.MeshStandardMaterial({color:0x819099,metalness:.8,roughness:.35});
  const shaft=new T.Mesh(new T.CylinderGeometry(24.95,24.95,75,64),new T.MeshStandardMaterial({color:0xae6748,metalness:.7,roughness:.45}));
  shaft.position.set(52,32,52);shaft.visible=false;
  function cylinder(r,length,z){
    const obj=new T.Mesh(new T.CylinderGeometry(r,r,length,48),steel);
    obj.rotation.x=Math.PI/2;obj.position.z=z;return obj;
  }
  const screw=new T.Group();
  screw.add(cylinder(4,28,-14),cylinder(6.5,7,3.5));
  const socket=new T.Mesh(new T.CircleGeometry(3.4,6),new T.MeshBasicMaterial({color:0x20242a}));
  socket.position.z=7.01;screw.add(socket);screw.position.set(88,42,62);screw.visible=false;
  const washer=new T.Mesh(new T.RingGeometry(4.3,7.2,48),new T.MeshStandardMaterial({color:0x909697,side:T.DoubleSide,metalness:.8,roughness:.45}));
  washer.position.set(88,42,62.1);washer.visible=false;
  return {shaft,screw,washer,set({showShaft,showScrew,exploded,tight,bore}){
    shaft.visible=showShaft;shaft.scale.set((bore-.1)/49.9,1,(bore-.1)/49.9);
    screw.visible=washer.visible=showScrew;
    screw.position.z=62+(exploded?32:0);washer.position.z=62.1+(exploded?14:0);
    screw.rotation.z=tight?Math.PI/2:0;
  }};
}
