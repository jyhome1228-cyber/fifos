// A single match owns this worker. The bind pose and collar topology are
// reused, while each fitted shape is returned as independent typed arrays.
import {buildApprovedMeshData,packApprovedMesh} from './approved-head.mjs?v=live07-live6-motion10-fit3-approved-head1-shirt5-fe5';
let raw,index;
self.onmessage=({data})=>{
 if(data.raw){raw=data.raw;index=data.index;return;}
 const mesh=packApprovedMesh(buildApprovedMeshData(data.face,raw,data.fit,index),data.fit.length/3);
 self.postMessage(mesh,[mesh.positions.buffer,mesh.normals.buffer,mesh.uv.buffer,mesh.indices.buffer]);
};
