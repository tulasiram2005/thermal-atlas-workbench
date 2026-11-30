// Little-endian typed arrays for the seven tessellated CAD feature states.
export function unpack(buffer){
 const [vertices,indices]=new Uint32Array(buffer,0,2);
 if(buffer.byteLength!==8+4*(vertices*2+indices))throw Error('Incomplete feature mesh');
 return {vertices:new Float32Array(buffer,8,vertices),normals:new Float32Array(buffer,8+4*vertices,vertices),triangles:new Uint32Array(buffer,8+8*vertices,indices)};
}

// The build-time GLB uses uncompressed glTF buffer views. Geometry is in
// local millimetres; the scene node converts to metres for external viewers.
export function unpackPoster(buffer){
 const view=new DataView(buffer);
 if(view.getUint32(0,true)!==0x46546c67||view.getUint32(4,true)!==2)throw Error('Invalid CAD poster');
 const length=view.getUint32(12,true),doc=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,20,length)));
 const start=28+length;
 function attribute(i,Type){const v=doc.bufferViews[doc.accessors[i].bufferView];return new Type(buffer,start+v.byteOffset,v.byteLength/4)}
 return {vertices:attribute(0,Float32Array),normals:attribute(1,Float32Array),triangles:attribute(2,Uint32Array),colors:attribute(3,Float32Array)};
}
