// Little-endian typed arrays for the seven tessellated CAD feature states.
export function unpack(buffer){
 const [vertices,indices]=new Uint32Array(buffer,0,2);
 if(buffer.byteLength!==8+4*(vertices*2+indices))throw Error('Incomplete feature mesh');
 return {vertices:new Float32Array(buffer,8,vertices),normals:new Float32Array(buffer,8+4*vertices,vertices),triangles:new Uint32Array(buffer,8+8*vertices,indices)};
}
