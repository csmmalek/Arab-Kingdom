// يُولّد js/config/events-default.js من ملفات assets/events (نسخة احتياطية تعمل بلا شبكة)
import { readFileSync, writeFileSync } from 'node:fs';

const index = JSON.parse(readFileSync('assets/events/index.json', 'utf8'));
const events = index.events
  .filter((e) => e.enabled !== false)
  .map((e) => {
    const cfg = JSON.parse(readFileSync(`assets/events/${e.file}`, 'utf8'));
    cfg.__file = e.file;
    return cfg;
  });

const out = `// ملف مُولّد آلياً — عدّل assets/events/*.json ثم شغّل: node tools/events-defaults.mjs
// نسخة مدمجة داخل اللعبة تعمل حتى بلا شبكة أو داخل APK.
export const DEFAULT_INDEX = ${JSON.stringify(index, null, 2)};
export const DEFAULT_EVENTS = ${JSON.stringify(events, null, 2)};
`;
writeFileSync('js/config/events-default.js', out);
console.log(`events-default.js: ${events.length} events, ${(out.length / 1024).toFixed(1)} KB`);
