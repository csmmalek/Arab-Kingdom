import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import {moduleGraph} from './module-graph.mjs';
fs.mkdirSync('.arena',{recursive:true});fs.mkdirSync('deliverables',{recursive:true});
fs.writeFileSync('.arena/opening-package-files.json',JSON.stringify(moduleGraph()));
execFileSync('python3',['-c',`
from pathlib import Path
from zipfile import ZipFile,ZIP_DEFLATED
import json,hashlib
files={Path(p) for p in json.loads(Path('.arena/opening-package-files.json').read_text())}
for folder in ['assets','css']:
 for p in Path(folder).rglob('*'):
  if not p.is_file():continue
  if str(p).startswith('assets/cards/') and p.suffix=='.webp':continue
  if str(p).startswith('assets/audio/designed/'):continue
  files.add(p)
for p in ['README.md','index.html','opening-studio.html','manifest.webmanifest','icy_castle_snowstorm.mp4','Winter_season.mp3','package.json','docs/opening-system-delivery.md','docs/hearts-loss-only.md','supabase/migrations/016_hearts_on_loss_only.sql','docs/chest-card-integration-plan.md','docs/opening-browser-smoke-results.json','tools/build-opening-models.mjs','tools/inspect-glb.mjs','tools/module-graph.mjs','tools/package-openings.mjs','tools/opening-matrix-audit.mjs','tools/opening-scene-audit.mjs','tests/opening-assets.test.mjs','tests/opening-foundation.test.mjs','js/vendor/three/LICENSE','js/vendor/three/README.md']:files.add(Path(p))
for p in Path('js/vendor').glob('*'):
 if p.is_file() and p.suffix in ['.md','.txt']:files.add(p)
out=Path('deliverables/Arab-Kingdom-opening-system.zip')
with ZipFile(out,'w',ZIP_DEFLATED,compresslevel=6) as z:
 z.writestr('START-HERE.md','# Arab Kingdom opening implementation\\n\\nRead docs/opening-system-delivery.md including incomplete requirements and performance findings first.\\n\\nServe the extracted root using python3 -m http.server 8080 --bind 0.0.0.0 and open opening-studio.html or index.html. Cards retain the Settings resource download gate.\\n\\nNo private signing or service-role credentials are included. Models are CC0 derivatives, not original Blender sculpts. Browser audits require the optional dependencies described by the repository documentation.\\n')
 for p in sorted(files):z.write(p,p.as_posix())
with ZipFile(out) as z:assert z.testzip() is None
Path(str(out)+'.sha256').write_text(hashlib.sha256(out.read_bytes()).hexdigest()+'  '+out.name+'\\n')
print(str(out),out.stat().st_size,'bytes;',len(files),'files verified')
`],{stdio:'inherit'});
