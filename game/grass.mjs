// One static sRGB atlas. Coordinates are metres on the same 105 × 68 pitch as the
// match model. The 5 m apron lets cameras see turf beyond the touchlines.
let turf;
const newSurface=()=>typeof document==='undefined'?new OffscreenCanvas(1,1):document.createElement('canvas');
export function createGrass(compact=false) {
  const ppm = compact?14:26;
  if (turf?.width===115*ppm) return turf;
  const W = 115 * ppm, H = 78 * ppm;
  const canvas = newSurface();
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d', {alpha:false,willReadFrequently:true});
  let seed = 0x863fc127;
  function random() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  }

  // Larger patches of mixed grass species and moisture, then short tufts and
  // clippings. Use scaled pixel grids so the grain is stable under camera motion.
  const layer = newSurface();
  function grassNoise(width, height, brightness, warmth, opacity, tile=false) {
    layer.width = width; layer.height = height;
    const brush = layer.getContext('2d');
    const pixels = brush.createImageData(width, height), rgba = pixels.data;
    for (let i=0; i<rgba.length; i+=4) {
      const light = (random() - .5) * brightness;
      const yellow = (random() - .5) * warmth;
      rgba[i] = 100 + light + yellow;
      rgba[i+1] = 132 + light;
      rgba[i+2] = 58 + .76 * light - .66 * yellow;
      rgba[i+3] = 255;
    }
    brush.putImageData(pixels,0,0);
    ctx.globalAlpha = opacity;
    if (tile) {
      ctx.fillStyle = ctx.createPattern(layer,'repeat');
      ctx.fillRect(0,0,W,H);
    } else ctx.drawImage(layer,0,0,W,H);
    ctx.globalAlpha = 1;
  }
  grassNoise(22,15,23,14,1);
  grassNoise(112,76,38,21,.34);
  grassNoise(406,290,69,29,.31);
  grassNoise(compact?690:1380,compact?390:780,114,37,.27);
  grassNoise(367,281,110,46,.24,true);
  layer.width = layer.height = 1;

  ctx.setTransform(ppm,0,0,ppm,W/2,H/2);
  function wash(x,z,w,h,color,opacity) {
    ctx.fillStyle = color; ctx.globalAlpha = opacity;
    ctx.fillRect(x,z,w,h);
    ctx.globalAlpha = 1;
  }
  // Two passes of the mower. Vary the nap and retain a strip of longer grass
  // around the field. Faint wheel paths break up the clean cut edges.
  const light = '#efeda2', dark = '#102d20';
  for (let i=0; i<12; i++) {
    const x = i*8.75 - 52.5, up = i%2===0;
    wash(x,-35,8.75,70,up?light:dark,.038+random()*.019);
    wash(x+.11,-34.7,.12,69.4,dark,.017);
    wash(x+4.35,-34.6,4.38,69.2,up?dark:light,random()*.012);
  }
  for (let i=0; i<8; i++) {
    const z = i*8.5 - 34, up = i%2===1;
    wash(-53.5,z,107,8.5,up?light:dark,.036+random()*.014);
    wash(-53.2,z+.13,106.4,.1,dark,.02);
  }
  for (const sign of [-1,1]) {
    wash(-57.5,sign*35,115,sign*4,dark,.23);
    wash(sign*53.5,-35,sign*4,70,dark,.22);
    wash(-53.5,sign*34,107,sign,dark,.083);
    wash(sign*52.5,-34,sign,68,dark,.089);
  }
  function patch(x,z,rx,rz,color) {
    ctx.save();ctx.translate(x,z);ctx.scale(rx,rz);
    const g = ctx.createRadialGradient(0,0,0,0,0,1);
    g.addColorStop(0,color);g.addColorStop(1,'rgba(157,133,78,0)');
    ctx.fillStyle=g;ctx.fillRect(-1,-1,2,2);ctx.restore();
  }
  // Keeper traffic is heaviest between the posts, with smaller scars where
  // set pieces are taken. Scatter divots rather than painting a bare oval.
  for (const sign of [-1,1]) {
    patch(50.9*sign,0,3.4,6.8,'rgba(167,138,81,.30)');
    patch(41.5*sign,0,1.1,.89,'rgba(187,148,92,.25)');
    for (let i=0; i<510; i++) {
      const x = sign*(51.12+(random()+random()-1)*2.16);
      const z = (random()+random()-1)*5.22;
      wash(x,z,.03+random()*.21,.03+random()*.14,random()<.4?'#473d25':'#dec089',.07+random()*.18);
    }
  }
  patch(0,0,2.4,1.6,'rgba(167,139,84,.22)');
  for (let i=0; i<1850; i++) {
    const x=random()*104-52,z=random()*67-33.5;
    wash(x,z,.05+random()*.13,.04+random()*.05,'#3e4123',.08+random()*.16);
    wash(x+.07,z+.04,.08,.04,'#c7b368',.17);
  }

  const halfX=52.44, halfZ=33.94, pi=Math.PI, arc=Math.acos(5.5/9.15);
  ctx.beginPath();
  function segment(x,z,X,Z) {ctx.moveTo(x,z);ctx.lineTo(X,Z);}
  function curve(x,z,r,a,b) {ctx.moveTo(x+r*Math.cos(a),z+r*Math.sin(a));ctx.arc(x,z,r,a,b);}
  ctx.rect(-halfX,-halfZ,2*halfX,2*halfZ);
  segment(0,-halfZ,0,halfZ);
  curve(0,0,9.15,0,2*pi);
  for (const s of [-1,1]) {
    for (const [edge,width] of [[36,20.16],[47,9.16]]) {
      ctx.moveTo(s*halfX,-width);ctx.lineTo(s*edge,-width);
      ctx.lineTo(s*edge,width);ctx.lineTo(s*halfX,width);
    }
    const a=s<0?0:pi;
    curve(s*41.5,0,9.15,a-arc,a+arc);
    for (const t of [-1,1]) {
      const angle = s<0 ? (t<0?0:-pi/2) : (t<0?pi/2:pi);
      curve(s*halfX,t*halfZ,1,angle,angle+pi/2);
      segment(s*(halfX-10.15),t*34.12,s*(halfX-10.15),t*34.42);
      segment(s*52.62,t*(halfZ-10.15),s*52.92,t*(halfZ-10.15));
    }
  }
  // Paint with a faint overspray to retain coverage when mipmapped.
  ctx.lineJoin='round';ctx.lineWidth=.195;ctx.strokeStyle='rgba(226,233,205,.22)';ctx.stroke();
  ctx.lineWidth=.12;ctx.strokeStyle='rgba(241,244,222,.92)';ctx.stroke();
  ctx.fillStyle='#e7edd5';
  for(const x of [-41.5,0,41.5]){ctx.beginPath();ctx.arc(x,0,.145,0,pi*2);ctx.fill();}

  // Diffuse shadow along the near stand. Apply after the white markings so
  // the paint and turf share the same lighting.
  ctx.save();ctx.translate(0,30.6);ctx.rotate(-.056);
  const shade = ctx.createLinearGradient(0,-.85,0,7);
  shade.addColorStop(0,'rgba(15,34,44,0)');
  shade.addColorStop(.12,'rgba(15,34,44,.15)');
  shade.addColorStop(.20,'rgba(15,34,44,.24)');
  shade.addColorStop(1,'rgba(12,27,41,.34)');
  ctx.fillStyle = shade;ctx.fillRect(-65,-1,130,17);ctx.restore();
  turf=canvas;
  return turf;
}
