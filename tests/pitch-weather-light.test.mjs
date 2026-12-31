import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {THREE as T} from '../game/3d-test/vendor/three-runtime.mjs';
import {lightTurf} from '../game/pitch-details.mjs';

// Exercise the mounted weather material without a DOM or a graphics device.
const ctx={
 save(){},restore(){},scale(){},fillRect(){},drawImage(){},putImageData(){},
 createRadialGradient(){return {addColorStop(){}};},
 getImageData(){return {data:new Uint8ClampedArray(4)};}
};
const scope={document:{createElement:()=>({getContext:()=>ctx})}};
runInNewContext(readFileSync(new URL('../game/season-weather.js',import.meta.url),'utf8'),scope);

test('all weather variants keep the two moving reflections with and without the detailed turf pass',()=>{
 const keys=new Set();
 for(const period of ['day','dusk','night']){
  for(const kind of ['clear','cloud','rain','downpour','snow','blizzard']){
   const weather={period,kind,seed:'test',wind:0};
   const scene=new T.Scene();
   scene.background=new T.Color();
   const mat=new T.MeshBasicMaterial({map:new T.Texture({width:1,height:1})});
   scene.add(new T.Mesh(new T.PlaneGeometry(115,78),mat));
   const ball={material:new T.MeshLambertMaterial()};
   scope.ForzaWeather.mount(T,scene,ball,{_fixtureWeather:weather,dataset:{}},true);
   keys.add(mat.customProgramCacheKey());
   for(const detailed of [false,true]){
    const tile=detailed&&lightTurf(mat,weather,false);
    const shader={...T.ShaderLib.basic,uniforms:{}};
    mat.onBeforeCompile(shader);
    const s=shader.fragmentShader;
    assert.match(shader.vertexShader,/turfPoint=position/);
    assert.match(s,/dot\(bank4,bank4\)/);
    assert.doesNotMatch(s,/\bpow\(/);
    assert.equal(s.includes('float pools='),period==='night');
    assert.equal(s.includes('float gloss='),period!=='night');
    assert.equal(s.includes('texture2D(turfTile'),detailed);
    assert.equal(s.split('#include <map_fragment>').length,2);
    if(tile)tile.dispose();
   }
   ball.material.dispose();
   scene.traverse(o=>{o.geometry?.dispose();o.material?.map?.dispose();o.material?.dispose();});
  }
 }
 assert.equal(keys.size,18);
});

test('paired bank and sun powers match normalized reflection lobes across the pitch',()=>{
 const f=Math.fround;
 for(const x of [-57.5,-40,-12,0,17,43,57.5])for(const z of [-39,-26,0,22,39]){
  const point=new T.Vector3(x,0,z);
  for(const eye of [[0,19,41],[52,3,-14],[-58,4,3],[6,1,-40],[x,24,z]]){
   const bounce=point.clone().sub(new T.Vector3(...eye)).normalize().reflect(new T.Vector3(0,1,0));
   const original=(light,n)=>Math.max(0,bounce.dot(light)/light.length())**n;
   const bx=f(bounce.x),by=f(bounce.y),bz=f(bounce.z);
   let expected=0,bank=0;
   for(const side of [-48,48]){
    expected+=original(new T.Vector3(0,24,side).sub(point),8);
    const dz=side-z,facing=Math.max(0,f(f(-bx*x+by*24)+f(bz*dz)));
    const b2=f(f(facing*facing)/(x*x+24*24+dz*dz));
    const b4=f(b2*b2);
    bank+=f(b4*b4);
   }
   assert.ok(Math.abs(bank-expected)<.000002);
   for(const y of [29,73]){
    const sun=new T.Vector3(-44,y,-34).normalize();
    const reference=original(sun,12);
    const projection=f(Math.max(0,bx*f(sun.x)+by*f(sun.y)+bz*f(sun.z)));
    const s2=f(projection*projection),s6=f(f(s2*s2)*s2);
    assert.ok(Math.abs(f(s6*s6)-reference)<.000002);
   }
  }
 }
});
