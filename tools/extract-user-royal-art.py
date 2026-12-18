"""Extract user-supplied sprites, not AI generation. Requires Pillow; source hashes are checked."""
from pathlib import Path
from collections import deque
from PIL import Image
import hashlib,json
ROOT=Path(__file__).resolve().parents[1]
SOURCE=ROOT/'art-review/user-royal-gems/sources'
OUT=ROOT/'unity/ArabKingdom/Assets/ArabKingdom/Resources/RoyalArt'
CROPS={
 'gold':('gems-sheet.png',(35,330,240,550)), 'blue':('gems-sheet.png',(255,330,460,550)),
 'green':('gems-sheet.png',(475,330,680,550)), 'red':('gems-sheet.png',(690,330,895,550)),
 'purple':('gems-sheet.png',(910,330,1110,550)),
 'propeller':('boosters-sheet.png',(100,140,365,420)), 'bomb':('boosters-sheet.png',(455,135,735,420)),
 'tnt':('boosters-sheet.png',(815,125,1050,420)), 'rocket':('boosters-sheet.png',(80,500,365,777)),
 'hammer':('boosters-sheet.png',(445,495,740,777)), 'rainbow':('boosters-sheet.png',(795,495,1085,777))}
def digest(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def isolate(image):
 im=image.convert('RGBA');w,h=im.size;px=im.load();seen=set();q=deque()
 for x in range(w):q.extend([(x,0),(x,h-1)])
 for y in range(h):q.extend([(0,y),(w-1,y)])
 while q:
  x,y=q.popleft()
  if (x,y) in seen or not(0<=x<w and 0<=y<h):continue
  r,g,b,a=px[x,y]
  if max(r,g,b)>30:continue
  seen.add((x,y));q.extend([(x-1,y),(x+1,y),(x,y-1),(x,y+1)])
 for x,y in seen:
  r,g,b,a=px[x,y];alpha=max(0,min(1,(max(r,g,b)-3)/27))
  px[x,y]=tuple(min(255,round(v/max(alpha,.001)))for v in (r,g,b))+(round(alpha*255),)
 box=im.getbbox()
 if box:im=im.crop(box)
 im.thumbnail((216,216),Image.Resampling.LANCZOS)
 canvas=Image.new('RGBA',(256,256));canvas.alpha_composite(im,((256-im.width)//2,(256-im.height)//2));return canvas
EXPECTED_SOURCE_HASHES={'gems-sheet.png': '9c0a74b30787ae86a8b96999ad7ee694efc636c43000d2a9acf0fee724695346', 'boosters-sheet.png': '72ebffd6650408fac172352e970ce0fd93e81ab7c541de11699a5edf6273c457'}
for name,expected in EXPECTED_SOURCE_HASHES.items():
 if digest(SOURCE/name)!=expected:raise ValueError('Source hash mismatch: '+name)
OUT.mkdir(parents=True,exist_ok=True)
rows=[]
for name,(source,box) in CROPS.items():
 image=isolate(Image.open(SOURCE/source).crop(box));target=OUT/(name+'.png');image.save(target)
 rows.append({'file':target.name,'source':source,'sourceSha256':digest(SOURCE/source),'crop':list(box),'rotation':0,'sha256':digest(target),'bytes':target.stat().st_size})
for name,angle in [('rocket-row',-45),('rocket-column',45)]:
 rotated=Image.open(OUT/'rocket.png').rotate(angle,Image.Resampling.BICUBIC,expand=True)
 rotated=rotated.crop(rotated.getbbox());rotated.thumbnail((216,216),Image.Resampling.LANCZOS)
 image=Image.new('RGBA',(256,256));image.alpha_composite(rotated,((256-rotated.width)//2,(256-rotated.height)//2));target=OUT/(name+'.png');image.save(target)
 base=next(r for r in rows if r['file']=='rocket.png');rows.append({**base,'file':target.name,'rotation':angle,'derivedFrom':'rocket.png','sha256':digest(target),'bytes':target.stat().st_size})
manifest={'provenance':'User-uploaded reference sheets; ownership/license not independently verified. Not classified as Kenney or CC0.','method':'Explicit text-free crops; flood-connected near-black background alpha, unmatting, centering. No image generation. Source resolution is unchanged in detail; 256px canvases do not add detail.','files':rows}
(OUT/'manifest.json').write_text(json.dumps(manifest,indent=2)+'\n')
# Review board only, not a screenshot of Unity.
preview=Image.new('RGB',(832,832),(22,40,58))
for i,row in enumerate(rows):
 x=(i%4)*208;y=(i//4)*208
 sprite=Image.open(OUT/row['file']);sprite.thumbnail((184,184),Image.Resampling.LANCZOS);preview.paste(sprite,(x+12,y+12),sprite)
preview.save(ROOT/'art-review/user-royal-gems/extraction-preview.png')
print('Extracted',len(rows),'RGBA sprites')
