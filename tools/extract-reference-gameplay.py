"""User-supplied visual reference extraction (no gameplay data changes)."""
from PIL import Image
from pathlib import Path
from collections import deque
import sys,json
im=Image.open(sys.argv[1]).convert('RGBA');out=Path('assets/gameplay');out.mkdir(parents=True,exist_ok=True)
# Isolated ordinary pieces from the provided first row. Stable engine IDs retained.
boxes={'pearl':(76,440,185,515),'hexagon':(194,422,303,534),'lion':(312,420,425,536),'diamond':(545,419,656,539),'crate':(313,1128,421,1235)}
for name,box in boxes.items():
 t=im.crop(box);w,h=t.size;p=t.load();seen=set();queue=deque()
 def bg(x,y):
  r,g,b,a=p[x,y];return r<80 and g<157 and b>r*1.25
 for y in range(h):
  for x in [0,w-1]:
   if bg(x,y):seen.add((x,y));queue.append((x,y))
 for x in range(w):
  for y in [0,h-1]:
   if bg(x,y) and (x,y) not in seen:seen.add((x,y));queue.append((x,y))
 while queue:
  x,y=queue.popleft();p[x,y]=(0,0,0,0)
  for a,b in [(x-1,y),(x+1,y),(x,y-1),(x,y+1)]:
   if 0<=a<w and 0<=b<h and (a,b) not in seen and bg(a,b):seen.add((a,b));queue.append((a,b))
 t=t.crop(t.getbbox());ratio=178/max(t.size);t=t.resize((round(t.width*ratio),round(t.height*ratio)),Image.Resampling.LANCZOS);canvas=Image.new('RGBA',(192,192));canvas.alpha_composite(t,((192-t.width)//2,(192-t.height)//2));canvas.save(out/(name+'.webp'),quality=95,method=6)
# Texture only, without reference's baked-in text or numeric labels.
im.crop((708,249,749,309)).resize((160,192)).save(out/'wood-grain.webp',quality=92)
(out/'SOURCES.md').write_text('Gameplay pieces and wood texture extracted from user-supplied IMG_٢٠٢٦١٢١٥_٠٩٤٨٣٩.jpg. Transparent ordinary pieces keep stable engine/save IDs. Background is an AI-created scenery-only adaptation of that same user reference. No numbers or reference board are baked into the interactive board.\n')
