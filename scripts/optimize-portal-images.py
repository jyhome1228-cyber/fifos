#!/usr/bin/env python3
"""Generate responsive WebP copies with ImageMagick from repo root; retain originals."""
from pathlib import Path
import subprocess,json
out=Path('public/assets/portal-optimized');out.mkdir(exist_ok=True)
sources={
'public/assets/brand/campaign-manager.webp':[640,960],
'public/assets/brand/campaign-welcome.webp':[480,768],
'public/assets/match-scenes/fans-arrival.webp':[480,768],
'public/assets/match-scenes/goal-celebration.webp':[640,960],
'public/assets/match-scenes/player-tunnel.webp':[640,960],
'public/assets/match-scenes/touchline-coach.webp':[640],
'public/assets/match-scenes/goalkeeper-save.webp':[480],
'public/assets/stadiums/STAD-06_red-white_medium.webp':[768,1200],
'guide/images/match-3d.webp':[480],
}
result={}
for path, widths in sources.items():
 p=Path(path);orig_width=int(subprocess.check_output(['magick','identify','-format','%w',str(p)]))
 items=[]
 for width in widths:
  target=out/(p.stem.lower()+'-'+str(width)+'.webp')
  subprocess.run(['magick',str(p),'-resize',str(width)+'x','-strip','-define','webp:method=6','-quality','82',str(target)],check=True)
  if target.stat().st_size>=p.stat().st_size:
   target.unlink();continue
  items.append((str(target),width))
  print(target.name,p.stat().st_size,target.stat().st_size)
 items.append((path,orig_width))
 result[path]=items
# Output variants are referenced in the portal HTML.
