"""Review-only CC0 composition. Requires Pillow; no network, AI generation or build.
Run: python tools/compose-abbasid-review.py
Inputs are transparent rendered source parts with hashes in art-review/abbasid/manifest.json.
"""
from pathlib import Path
import hashlib
import json
from PIL import Image, ImageDraw, ImageEnhance, ImageOps
ROOT = Path(__file__).resolve().parents[1]
BASE = ROOT / 'art-review/abbasid'
manifest = json.loads((BASE / 'manifest.json').read_text())
for item in manifest['items']:
    assert hashlib.sha256((ROOT / item['file']).read_bytes()).hexdigest() == item['sha256'], item['file']
W, H = 672, 900

def scene(ruined):
    image = Image.new('RGBA', (W, H))
    draw = ImageDraw.Draw(image)
    for y in range(H):
        t = min(y / 560, 1)
        top, bottom = (103, 184, 209), (245, 220, 164)
        draw.line((0, y, W, y), fill=tuple(round(a*(1-t)+b*t) for a,b in zip(top,bottom))+(255,))
    def part(name, x, y, width, flip=False, saturation=1):
        source = Image.open(BASE / 'parts' / (name+'.webp')).convert('RGBA')
        if flip: source = ImageOps.mirror(source)
        if saturation != 1: source = ImageEnhance.Color(source).enhance(saturation)
        source = source.resize((width, round(source.height*width/source.width)), Image.Resampling.LANCZOS)
        image.alpha_composite(source, (x,y))
    # Background, paving and vegetation remain registered between both states.
    part('background_buildings_1', -75, 235, 830, saturation=.8)
    draw = ImageDraw.Draw(image)
    draw.polygon([(0,490),(672,490),(672,900),(0,900)], fill='#c5b784')
    part('ground_tiles_1', -15, 620, 702)
    part('ground_tiles_1', -15, 714, 702)
    part('ground_tiles_1', -15, 808, 702)
    part('river_1', -55, 670, 775)
    part('bridge_wood_1', 70, 705, 535)
    if not ruined:
        part('adobe_1_tall', 222, 285, 218)
        part('building_tan_top', 184, 260, 298)
        part('archway_x', 227, 430, 225)
        part('tree_house_01', -80, 465, 325)
        part('tree_house_01', 435, 465, 325, flip=True)
    else:
        part('building_ruins_1', 153, 528, 367)
        part('building_ruins_1', -88, 558, 322)
        part('building_ruins_1', 465, 558, 322, flip=True)
    part('street_tree_1', -105, 302, 245, saturation=.65 if ruined else 1.2)
    part('street_tree_1', 540, 302, 245, flip=True, saturation=.65 if ruined else 1.2)
    if ruined:
        image = ImageEnhance.Color(image).enhance(.72)
    return image.convert('RGB')

for state in ('restored','ruined'):
    target = BASE / f'courtyard-{state}.webp'
    scene(state == 'ruined').save(target, quality=91, method=6)
    print(target.relative_to(ROOT))
