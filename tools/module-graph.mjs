import fs from 'node:fs';
import path from 'node:path';
export function moduleGraph(entry='js/main.js'){
 const seen=new Set();
 function visit(file){file=path.normalize(file);if(seen.has(file))return;seen.add(file);const source=fs.readFileSync(file,'utf8');
  const matches=[...source.matchAll(/(?:\bfrom\s*|\bimport\s*\(\s*|\bimport\s*)['"]([^'"\n]+)['"]/g)];
  for(const [,specifier] of matches){if(!specifier.startsWith('.'))continue;visit(path.join(path.dirname(file),specifier));}
 }
 visit(entry);return [...seen].sort();
}
if(process.argv[1]?.endsWith('module-graph.mjs'))console.log(moduleGraph().join('\n'));
