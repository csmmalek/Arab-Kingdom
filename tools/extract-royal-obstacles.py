"""Extract only user-supplied obstacle art, not labels/arrows/frames.
Run: PYTHONPATH=.arena/pylib python3 tools/extract-royal-obstacles.py INPUT_DIRECTORY
"""
from PIL import Image
from collections import deque
from pathlib import Path
import sys,json
root=Path(sys.argv[1]);out=Path('assets/blockers/royal');out.mkdir(parents=True,exist_ok=True)
items={}
def row(name,sheet,boxes): items[name]=(sheet,boxes)
s='01_Standard_3_Stages.png'
for name,y,xs in [('woodcrate',280,[65,188,310]),('royalchain',280,[455,578,698]),('bush',505,[65,188,310]),('colorbox',505,[455,578,698]),('royalsafe',730,[65,188,310]),('royalice',730,[455,578,698]),('honeypot',956,[65,188,310]),('royalegg',956,[455,578,698])]:row(name,s,[(x,y,x+108,y+105) for x in xs])
s='02_Standard_2_4_5_6_Stages_A.png'
row('icecube',s,[(68,224,213,381),(268,224,408,381)])
row('cupboard',s,[(464,180,605,353),(648,180,791,353),(464,373,605,551),(648,373,791,551)])
row('vault',s,[(68,510,226,674),(260,510,414,674),(68,699,226,865),(260,699,414,865),(165,896,337,1080)])
row('beehive',s,[(479,617,612,764),(658,617,796,764),(479,777,612,924),(658,777,796,924),(479,940,612,1084),(658,940,796,1084)])
s='03_Standard_2_3_4_5_Stages_B.png'
row('bubble',s,[(177,126,369,302),(482,126,678,302)])
row('potion',s,[(128,405,278,583),(350,405,502,583),(571,405,728,583)])
row('mailbox',s,[(74,706,225,883),(263,706,409,883),(448,706,595,883),(632,706,797,883)])
row('gargoyle',s,[(76,936,215,1086),(228,936,369,1086),(380,936,519,1086),(532,936,671,1086),(681,936,809,1086)])
s='04_Standard_2_4_5_6_Stages_C.png'
row('slime',s,[(69,311,220,441),(267,311,410,441)])
row('piggy',s,[(474,275,618,417),(650,275,796,417),(474,435,618,575),(650,435,796,575)])
row('birdhouse',s,[(67,539,221,710),(263,539,415,710),(67,723,221,894),(263,723,415,894),(165,906,340,1083)])
row('magichat',s,[(483,666,621,803),(658,666,797,803),(483,811,621,948),(658,811,797,948),(483,957,621,1092),(658,957,797,1092)])
manifest={}
for name,(sheet,boxes) in items.items():
 im=Image.open(root/sheet).convert('RGBA');manifest[name]={'source':sheet,'stages':len(boxes),'boxes':boxes}
 for stage,box in enumerate(boxes):
  tile=im.crop(box);w,h=tile.size;p=tile.load();seen=set();q=deque()
  def bg(x,y):
   r,g,b,a=p[x,y];return b>r*1.22 and b>g*1.04 and r<115 and g<158
  for x in range(w):
   for y in [0,h-1]:
    if bg(x,y):seen.add((x,y));q.append((x,y))
  for y in range(h):
   for x in [0,w-1]:
    if bg(x,y) and (x,y) not in seen:seen.add((x,y));q.append((x,y))
  while q:
   x,y=q.popleft();p[x,y]=(0,0,0,0)
   for a,b in [(x-1,y),(x+1,y),(x,y-1),(x,y+1)]:
    if 0<=a<w and 0<=b<h and (a,b) not in seen and bg(a,b):seen.add((a,b));q.append((a,b))
  # Discard disconnected arrows, frame slivers and lettering outside the asset.
  remaining={(x,y) for y in range(h) for x in range(w) if p[x,y][3]};groups=[]
  while remaining:
   start=remaining.pop();component={start};pending=[start]
   while pending:
    x,y=pending.pop()
    for at in [(x-1,y),(x+1,y),(x,y-1),(x,y+1)]:
     if at in remaining:remaining.remove(at);component.add(at);pending.append(at)
   groups.append(component)
  main=max(groups,key=len) if groups else set()
  for group in groups:
   if group is not main:
    for x,y in group:p[x,y]=(0,0,0,0)
  bbox=tile.getbbox()
  if bbox:tile=tile.crop(bbox)
  ratio=178/max(tile.size);tile=tile.resize((round(tile.width*ratio),round(tile.height*ratio)),Image.Resampling.LANCZOS);canvas=Image.new('RGBA',(192,192));canvas.alpha_composite(tile,((192-tile.width)//2,(192-tile.height)//2));canvas.save(out/f'{name}-{stage}.webp',quality=92,method=6)
(out/'sources.json').write_text(json.dumps(manifest,indent=2))
