import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {GLTFLoader} from '../game/3d-test/vendor/three-runtime.mjs';
import {fitHeadUV} from '../game/player-shape.mjs';
import {finishKit} from '../game/kit-finish.mjs';

test('the flared neck stays inside the skin on both Player 03 islands',async()=>{
 // Use the game mesh without asking Node to decode the embedded image.
 const glb=readFileSync(new URL('../game/3d-test/assets/player-03.glb',import.meta.url));
 const end=20+glb.readUInt32LE(12),data=JSON.parse(glb.toString('utf8',20,end));
 for(const mesh of data.meshes)for(const primitive of mesh.primitives)delete primitive.material;
 glb.fill(32,20,end).write(JSON.stringify(data),20);
 const {scene}=await new GLTFLoader().parseAsync(glb.buffer.slice(glb.byteOffset,glb.byteOffset+glb.length),'');
 let geometry;
 scene.traverse(o=>{if(o.isSkinnedMesh)geometry=o.geometry;});
 const {position,uv}=geometry.attributes,original=uv.clone();
 fitHeadUV(geometry);
 const sides=new Set();
 for(let i=0;i<position.count;i++){
  const h=position.getY(i),x=uv.getX(i)*1312,y=uv.getY(i)*1199;
  if(h<1.52)assert.ok(uv.getX(i)===original.getX(i)&&uv.getY(i)===original.getY(i));
  if(h<1.52||h>1.55||Math.abs(h-1.528)<.001)continue;
  const back=x>656,d=Math.abs(x-(back?983:327));
  assert.equal(back,original.getX(i)>.5);
  assert.ok(d<36&&y>158&&y<(back?171:194),'sample skin clear of the key and the neckline');
  sides.add(back);
 }
 assert.equal(sides.size,2);
});

test('the collar and sleeve keep the team colours without tinting skin',()=>{
 // Actual mixed, shadow and skin samples from the Player 03 atlas.
 const width=1312,height=1199,data=new Uint8ClampedArray(width*height*4);
 const pixel=(x,y)=>data.subarray((y*width+x)*4,(y*width+x)*4+3);
 pixel(326,210).set([102,78,96]);
 pixel(219,313).set([7,4,6]);
 pixel(326,209).set([201,152,129]);
 finishKit({width,height,data},'#10805b','#142e48');
 assert.ok(pixel(326,210).every(v=>v>180),'the mixed edge joins the ivory trim');
 const [r,g,b]=pixel(219,313);
 assert.ok(g>70&&g>b&&b>r,'deep sleeve folds remain green');
 assert.deepEqual([...pixel(326,209)],[201,152,129]);
});
