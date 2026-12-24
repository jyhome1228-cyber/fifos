// Offline: npm install meshoptimizer@0.25.0 and run node tools/build-lods.cjs
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {MeshoptSimplifier}=require('meshoptimizer');
const root=path.resolve(__dirname,'..'),source=fs.readFileSync(path.join(root,'assets/player-03.glb'));
const jsonLen=source.readUInt32LE(12),g=JSON.parse(source.subarray(20,20+jsonLen)),data=20+jsonLen+8,p=g.meshes[0].primitives[0];
function read(i){
 const a=g.accessors[i],v=g.bufferViews[a.bufferView],size={SCALAR:1,VEC2:2,VEC3:3,VEC4:4}[a.type],bytes={5121:1,5123:2,5126:4}[a.componentType],stride=v.byteStride||size*bytes,offset=data+(v.byteOffset||0)+(a.byteOffset||0),out=new Float32Array(a.count*size);
 for(let n=0;n<a.count;n++)for(let k=0;k<size;k++){const off=offset+n*stride+k*bytes;out[n*size+k]=a.componentType===5126?source.readFloatLE(off):a.componentType===5123?source.readUInt16LE(off):source[off];}
 return out;
}
(async()=>{
 await MeshoptSimplifier.ready;
 const indices=Uint32Array.from(read(p.indices)),pos=read(p.attributes.POSITION),norm=read(p.attributes.NORMAL),uv=read(p.attributes.TEXCOORD_0),joints=read(p.attributes.JOINTS_0),weights=read(p.attributes.WEIGHTS_0),n=pos.length/3;
 // Joint influence per bone as continuous attributes, rather than treating joint IDs as distances.
 const jointCount=g.skins[0].joints.length,stride=5+jointCount,attr=new Float32Array(n*stride);
 for(let i=0;i<n;i++){attr.set(norm.subarray(i*3,i*3+3),i*stride);attr.set(uv.subarray(i*2,i*2+2),i*stride+3);for(let k=0;k<4;k++)attr[i*stride+5+joints[i*4+k]]+=weights[i*4+k];}
 const aw=[.30,.30,.30,1.5,1.5,...Array(jointCount).fill(.6)],meta={version:1,sourceSha256:crypto.createHash('sha256').update(source).digest('hex'),baseTriangles:indices.length/3,vertexCount:n,levels:{}};
 const contents=[];
 for(const [name,target,error] of [['medium',3000,.035],['low',950,.075]]){
   const [idx,err]=MeshoptSimplifier.simplifyWithAttributes(indices,pos,3,attr,stride,aw,null,target*3,error,['Prune']);
   const out=Buffer.alloc(idx.length*2);idx.forEach((v,i)=>out.writeUInt16LE(v,i*2));contents.push(out);meta.levels[name]={offset:contents.slice(0,-1).reduce((a,b)=>a+b.length,0),count:idx.length,triangles:idx.length/3,error:err};
   console.log(name,idx.length/3,'triangles, error',err);
 }
 fs.writeFileSync(path.join(root,'assets/player-03-lod.bin'),Buffer.concat(contents));fs.writeFileSync(path.join(root,'assets/player-03-lod.json'),JSON.stringify(meta,null,2)+'\n');
})().catch(e=>{console.error(e);process.exit(1)});
