"""Compose the approved external-asset restyle; never build an APK.
Pillow required. Run with --review to write only .arena/licensed-scenes/.
Architecture/vegetation/props: Tiny Speck CC0; gradients, paths and placement: local edits.
"""
from pathlib import Path
import argparse, hashlib, json
from PIL import Image, ImageDraw, ImageEnhance, ImageOps, ImageFilter
ROOT=Path(__file__).resolve().parents[1]
parser=argparse.ArgumentParser();parser.add_argument('--review',action='store_true');args=parser.parse_args()
base=ROOT/'art-review/abbasid'
inputs=[]
for name in ['manifest.json','extras-manifest.json']:
    inputs.extend(json.loads((base/name).read_text())['items'])
for item in inputs:
    assert hashlib.sha256((ROOT/item['file']).read_bytes()).hexdigest()==item['sha256'],item['file']
W,H=672,900

def compose(region,restored=True,quiet=False):
    im=Image.new('RGBA',(W,H));d=ImageDraw.Draw(im)
    top,bottom=((104,189,221),(244,230,182)) if region!='harbor' else ((107,191,223),(220,239,223))
    for y in range(H):
        t=min(y/560,1);d.line((0,y,W,y),fill=tuple(round(a*(1-t)+b*t)for a,b in zip(top,bottom))+(255,))
    def part(name,x,y,width,flip=False,fade=1,color=1,crop=None):
        p=Image.open(base/'parts'/f'{name}.webp').convert('RGBA')
        if crop:p=p.crop(tuple(round(v*s)for v,s in zip(crop,[p.width,p.height,p.width,p.height])))
        if flip:p=ImageOps.mirror(p)
        if color!=1:p=ImageEnhance.Color(p).enhance(color)
        if fade!=1:p.putalpha(p.getchannel('A').point(lambda a:round(a*fade)))
        p=p.resize((width,round(p.height*width/p.width)),Image.Resampling.LANCZOS);im.alpha_composite(p,(x,y))
    # Unchanged distant architecture keeps all restoration stages registered.
    part('background_buildings_1',-90,220,855,fade=.55)
    d=ImageDraw.Draw(im);ground='#c7c089' if region!='harbor' else '#c8bd92'
    d.rectangle((0,500,W,H),fill=ground)
    d.polygon([(275,500),(400,500),(585,900),(72,900)],fill='#ded2a9' if restored else '#b8aa83')
    # A low, shared horizon avoids a flat tower pasted over a differently-angled facade.
    part('background_buildings_1',100,370,470,color=1.15)
    if region=='harbor':
        d=ImageDraw.Draw(im)
        d.polygon([(0,580),(672,565),(672,900),(0,900)],fill='#6baeb9' if restored else '#809f9d')
        for y in range(600,901,35):d.line((0,y,W,y-12),fill='#97c9cb',width=2)
        part('bridge_wood_1',-20,690,440)
        if restored:
            part('boat',376,695,210);part('boat',95,822,165,flip=True)
        else:part('building_ruins_1',-20,686,420)
        part('street_tree_1',-65,330,185,color=.7 if not restored else 1.15)
        if restored:part('tree_house_01',495,460,200,flip=True)
    else:
        # The portal is used at its original orientation, not mirrored into a false facade.
        if region=='palace':
            if restored:part('archway_x',266,399,170,color=1.15)
            else:part('building_ruins_1',217,557,270)
        if region=='oasis':
            d=ImageDraw.Draw(im);d.ellipse((166,590,506,795),fill='#629fa0');d.ellipse((181,603,491,781),fill='#8cc9bf')
        if restored:
            part('street_tree_1',-48,350,200,color=1.3);part('street_tree_1',525,350,200,flip=True,color=1.3)
            part('fountain_complete',268,570 if region=='palace' else 584,137)
            # Cropped source foliage supplies shrubs without inventing new bitmap art.
            for x,y in [(38,735),(502,735),(4,827),(548,827)]:part('street_tree_1',x,y,115,color=1.25,crop=(0,0,1,.42))
        else:
            part('building_ruins_1',-30,725,255);part('building_ruins_1',470,761,230,flip=True)
            part('street_tree_1',-48,350,200,color=.25,fade=.7);part('street_tree_1',525,350,200,flip=True,color=.25,fade=.7)
    if quiet:
        # Board overlay needs a low-contrast backdrop, not high-detail architecture under tiles.
        im=im.filter(ImageFilter.GaussianBlur(3))
        veil=Image.new('RGBA',im.size,(244,231,187,55));im=Image.alpha_composite(im,veil)
    return im.convert('RGB')

outputs=[]
def save(image,target,region,state):
    file=ROOT/('.arena/licensed-scenes/'+target if args.review else target);file.parent.mkdir(parents=True,exist_ok=True);image.save(file,quality=91,method=6)
    outputs.append({'file':target,'sha256':hashlib.sha256(file.read_bytes()).hexdigest(),'bytes':file.stat().st_size,'size':list(image.size),'region':region,'state':state})
for region in ['palace','oasis','harbor']:
    for state in ['ruined','restored']:save(compose(region,state=='restored'),f'assets/estate/{region}-{state}.webp',region,state)
save(compose('palace').resize((900,1200),Image.Resampling.LANCZOS),'assets/scenes/palace-home.webp','palace','decorative-home')
save(compose('oasis',quiet=True),'assets/gameplay/garden-castle.webp','oasis','quiet-gameplay')
manifest={'schema':1,'kind':'external-CC0-composition','sourceCommit':'4a92046a0eec5c5796e1605163ea0ca41130b321','license':'CC0-1.0','licenseEvidence':'art-review/abbasid/UPSTREAM-README.md','composition':'CC0 source parts; local gradient sky, ground/path shapes, color adjustments and layer placement. No AI image generation.','sourceManifests':['art-review/abbasid/manifest.json','art-review/abbasid/extras-manifest.json'],'outputs':outputs}
file=ROOT/('.arena/licensed-scenes/manifest.json'if args.review else'assets/scenes/licensed-scenes.json');file.write_text(json.dumps(manifest,indent=2)+'\n')
print('Review only'if args.review else'Updated eight runtime scenes',sum(x['bytes']for x in outputs),'bytes')
