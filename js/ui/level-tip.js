import { BLOCKERS } from '../core/defs.js';
import { db, save } from './store.js';
import { el, btn } from './dom.js';
import { openHelp } from './help.js';
export function levelTip(level, test = false) {
  if (test) return null;
  const en = db.settings.lang === 'en';
  const types = [...new Set(level.blockers.map(b => b.type))];
  const unseen = types.find(type => !db.tutorialSeen?.[`blocker:${type}`]);
  const fresh = unseen ? [BLOCKERS[unseen]] : [];
  const key = unseen ? `blocker:${unseen}` : level.id <= 2 ? `basics:${level.id}` : null;
  if (!key || db.tutorialSeen?.[key]) return null;
  const text = fresh.length ? (en ? `New obstacle: ${fresh.map(d => d.en).join(', ')}. Check its rule in the guide.` : `عائق جديد: ${fresh.map(d => d.ar).join('، ')}. تعرّف على طريقة كسره من الدليل.`) :
    (en ? 'Swap neighboring pieces to match 3. Match 4 for a rocket, a square for a propeller, and 5 for a light ball.' : 'بدّل قطعتين متجاورتين لمطابقة 3. طابق 4 لصاروخ، ومربعًا لمروحة، و5 لكرة الضوء.');
  const tip = el('aside', { class: 'level-tip', role: 'note' }, el('p', {}, text),
    btn(en ? 'Guide' : 'الدليل', openHelp, 'blue small'),
    btn(en ? 'Got it' : 'فهمت', () => { db.tutorialSeen ??= {}; db.tutorialSeen[key] = true; save(); tip.remove(); }, 'gold small'));
  return tip;
}
