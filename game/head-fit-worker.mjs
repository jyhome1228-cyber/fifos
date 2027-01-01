// A single match owns this worker. The bind pose and collar topology are
// reused, while each fitted shape is returned as independent typed arrays.
import {buildApprovedMeshData} from './approved-head.mjs?v=motion10-fit2-approved-head1-shirt5';
let raw,index;
self.onmessage=({data})=>{
 if(data.raw){raw=data.raw;index=data.index;return;}
 const mesh=buildApprovedMeshData(data.face,raw,data.fit,index);
 // The shared body index stays on the worker for the next player.
 mesh.tri=Uint32Array.from(mesh.tri);
 self.postMessage(mesh,[mesh.positions.buffer,mesh.normals.buffer,mesh.uv.buffer,mesh.tri.buffer]);
};
