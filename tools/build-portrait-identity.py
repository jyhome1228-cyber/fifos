"""Read the game's original atlas pixels; emit compact appearance/edge hints.
No source pixels, roster data or assets are changed. Alpha-only geometry is
estimated only for central, connected head silhouettes; opaque or ambiguous
portraits retain the old deterministic identity and seam guard.
"""
from pathlib import Path
import hashlib, json, re
from PIL import Image
import numpy as np

ROOT=Path(__file__).resolve().parents[1]
PALETTES=json.loads(re.search(r'const cardColors = (\{.*?\});', (ROOT/'game/portrait-palette.mjs').read_text()).group(1))
SIZE=96
def quant(v): return format(int(np.clip(round((v+1)*7.5),0,15)), 'x')
def band(v,lo,hi): return float(np.clip((v-lo)/(hi-lo),0,1))
def row_span(mask, row):
    # Central connected silhouette; ignore transparent fringes and adjacent gestures.
    xs=np.flatnonzero(mask[row])
    if not len(xs): return None
    groups=np.split(xs,np.where(np.diff(xs)>1)[0]+1)
    candidates=[g for g in groups if len(g)>=3 and g[-1]>=33 and g[0]<=63]
    if not candidates: return None
    g=min(candidates,key=lambda g:abs((g[0]+g[-1])/2-48)-.12*len(g))
    return float(g[0]),float(g[-1]+1)
def descriptor(tile):
    a=np.asarray(tile.resize((SIZE,SIZE),Image.Resampling.LANCZOS).convert('RGBA'))
    mask=a[:,:,3]>200
    if np.mean(mask[:40])>.86: return '00000000'
    rows=[row_span(mask,j) for j in range(55)]
    top=next((j for j in range(20) if rows[j] and rows[j][1]-rows[j][0]>=5 and rows[j+2]),None)
    if top is None:return '00000000'
    spans=np.array([r if r else [np.nan,np.nan] for r in rows])
    widths=spans[:,1]-spans[:,0]
    initial=widths[top+7:top+19]
    if len(initial)<10 or not np.isfinite(initial).all():return '00000000'
    head=float(np.median(initial))
    if not 16<=head<=40:return '00000000'
    fringe=mask[:5]
    center0=(rows[top][0]+rows[top][1])/2
    outside=np.arange(SIZE)<max(0,center0-head*.7-3)
    outside|=np.arange(SIZE)>min(SIZE-1,center0+head*.7+3)
    safe=0
    if top<=4 and not fringe[:,outside].any() and not np.any(fringe.sum(axis=1)>head*1.2):
        safe=2 if not np.any(np.asarray(tile.convert('RGBA'))[:3,:,3]>32) else 1
    fallback='000000'+str(safe)+'0'
    # Detect the start of torso/shoulders, not the chin. Require a sustained
    # widening on three rows. A raised hand should not be a head landmark.
    shoulder=next((j for j in range(top+19,min(top+46,52)) if np.isfinite(widths[j:j+3]).all() and min(widths[j:j+3])>head*1.40 and min(widths[j:j+3])>40),None)
    if shoulder is None:return fallback
    height=shoulder-top-4
    if not 21<=height<=44:return fallback
    def region(lo,hi):
        ids=range(max(top,round(top+height*lo)),min(shoulder,round(top+height*hi)+1))
        return np.array([widths[j] for j in ids if np.isfinite(widths[j])])
    cheeks=region(.42,.63);jaw=region(.71,.83);temple=region(.24,.39)
    if min(len(cheeks),len(jaw),len(temple))<3:return fallback
    cw,jw,tw=map(np.median,[cheeks,jaw,temple])
    if not 15<cw<42 or not .52<jw/cw<1.31 or not .60<tw/cw<1.40:return fallback
    center=np.nanmean(spans[top+5:min(shoulder,top+height)],axis=1)
    spread=np.nanmax(center)-np.nanmin(center)
    if not np.isfinite(spread) or spread>12:return fallback
    confidence=2 if spread<6 and 25<=height<=41 else 1
    width=np.clip((cw/height-.78)/.20,-1,1)
    angle=np.clip((jw/cw-.82)/.19,-1,1)
    length=np.clip((height/cw-1.28)/.42,-1,1)
    brow=np.clip((tw/cw-.97)/.20,-1,1)
    # Estimate facial hair from cheek-relative luminance, never from a fixed
    # skin brightness. Exclude the lip opening, outer edge and neck.
    rgb=a[:,:,:3].astype(float)
    lum=rgb@[.25,.60,.15]
    def pixels(lo,hi,left,right):
        vals=[]
        for j in range(round(top+height*lo),round(top+height*hi)+1):
            if not rows[j]:continue
            c=(rows[j][0]+rows[j][1])/2
            w=widths[j]
            for x in range(max(0,round(c-w*right)),min(SIZE,round(c+w*right)+1)):
                if abs(x-c)<w*left or not mask[j,x]:continue
                vals.append(rgb[j,x])
        return np.array(vals)
    upper=pixels(.43,.59,.13,.32); lower=pixels(.66,.84,.15,.32)
    beard=0
    if len(upper)>=12 and len(lower)>=12:
        up=upper@[.25,.60,.15];low=lower@[.25,.60,.15]
        reference=float(np.quantile(up,.65))
        if reference>25:
            ratio=float(np.median(low))/reference
            dark=float(np.mean(low<reference*.70))
            chroma=float(np.median((upper[:,0]-upper[:,2])/(up+1))-np.median((lower[:,0]-lower[:,2])/(low+1)))
            # Lower jaw shadows alone are common, especially on dark skin.
            # Require a second, independent indication of dark hair.
            beard=round(7*band(dark,.30,.78)*band(ratio,.80,.50)*band(chroma,.035,.19))
    return str(confidence)+quant(width)+quant(angle)+quant(length)+quant(brow)+format(beard,'x')+str(safe)+'0'

out={};counts={'eligible':0,'trusted':0,'safe':0,'beard':0}
for path,entries in PALETTES.items():
    source=ROOT/'public/assets/players'/path
    with Image.open(source) as im:
        if im.mode!='RGBA' or len(entries)!=9:continue
        w,h=im.size
        if w%3 or h%3:continue
        version=hashlib.sha256(source.read_bytes()).hexdigest()[:12]
        desc=[]
        for i in range(9):
            x,y=i%3,i//3
            code=descriptor(im.crop((x*w//3,y*h//3,(x+1)*w//3,(y+1)*h//3)))
            desc.append(code);counts['eligible']+=1
            counts['trusted']+=code[0]!='0';counts['safe']+=code[6]!='0';counts['beard']+=int(code[5],16)>=3
        if any(c[0]!='0' or c[6]!='0' for c in desc):out[path]=version+''.join(desc)
# Use a classic script shared by the card UI and match module. The lookup
# checks the image version, grid and normalized cell; never uses runtime image decode.
template="""// Generated by tools/build-portrait-identity.py from the game's original atlas alpha and luminance.
(function(root){
 if(root.FEPortraitIdentity)return;
 const cards=DATA;
 const trait=n=>(parseInt(n,16)-7.5)/7.5;
 function get(path,column,row,version){
  if(typeof path!=='string'||!path.startsWith('public/assets/players/')||!Number.isInteger(column)||!Number.isInteger(row)||column<0||column>2||row<0||row>2)return null;
  const sheet=cards[path.slice('public/assets/players/'.length)];
  if(!sheet||version&&version!==sheet.slice(0,12))return null;
  const code=sheet.slice(12+(row*3+column)*8,20+(row*3+column)*8);
  if(code.length!==8||code[0]==='0'&&code[6]==='0')return null;
  return {confidence:Number(code[0])===2?.78:code[0]==='1'?.45:0,cheekWidth:trait(code[1]),mandible:trait(code[2]),faceLength:trait(code[3]),temple:trait(code[4]),beard:parseInt(code[5],16)/7,headroom:Number(code[6])};
 }
 root.FEPortraitIdentity=Object.freeze({get});
})(globalThis);
"""
(ROOT/'game/portrait-identity.js').write_text(template.replace('DATA',json.dumps(out,separators=(',',':'))))
print(counts,'sheets',len(out))
