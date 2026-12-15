import {ROYAL_OBSTACLES} from '../core/royal-obstacles.js';
import { BLOCKERS } from '../core/defs.js';
import { db, me } from './store.js';
import { el, img, btn, modal } from './dom.js';
import { obstacleLook } from './obstacle-art.js';
import { t } from './i18n.js';
const tr = (ar, en) => db.settings.lang === 'en' ? en : ar;

export function openHelp() {
  const content = el('div', { class: 'help-guide' });
  let section = 'specials';
  const entry = (art, title, description, badge = '') => el('article', { class: 'guide-card' },
    img(art, '', ''), el('div', {}, el('strong', {}, title), badge && el('small', { class: 'guide-unlock' }, badge), el('p', {}, description)));
  function draw() {
    const tabs = el('div', { class: 'guide-tabs' }, [
      ['specials', tr('المساعدات', 'Power-ups')], ['blockers', tr('العوائق', 'Obstacles')],
    ].map(([key, title]) => btn(title, () => { section = key; draw(); }, `guide-tab ${section === key ? 'active' : ''}`, { 'aria-pressed': String(section === key) })));
    let cards;
    if (section === 'specials') cards = [
      entry('match3_gems/rocket', tr('الصاروخ', 'Rocket'), tr('طابق 4 قطع بخط مستقيم. ينظف صفًا أو عمودًا بحسب اتجاهه.', 'Match 4 in a straight line. Clears a row or column according to its direction.')),
      entry('boosters/propeller', t('propeller'), tr('كوّن مربع 2×2. تطير المروحة إلى هدف تختاره اللعبة للمساعدة في إكمال الأهداف.', 'Make a 2×2 square. The propeller flies toward a target selected to help complete your goals.')),
      entry('boosters/tnt', t('tnt'), tr('كوّن شكل T أو L. ينفجر الديناميت في منطقة حوله.', 'Make a T or L shape. Dynamite blasts the surrounding area.')),
      entry('specials/light.svg', t('light'), tr('طابق 5 قطع بخط مستقيم. تزيل كرة الضوء قطع لون واحد؛ ليست قنبلة.', 'Match 5 in a straight line. The light ball removes one color; it is not a bomb.')),
      entry('boosters/hammer', t('hammer'), tr('تضرب خلية تختارها دون استهلاك حركة. تتطلب بعض العوائق عدة ضربات.', 'Hits a chosen cell without spending a move. Some obstacles require multiple hits.')),
      entry('boosters/arrow', t('arrow'), tr('اختر خلية لتنظيف صفها وعمودها.', 'Choose a cell to clear its row and column.')),
      entry('boosters/cannon', t('cannon'), tr('ينظف ثلاثة صفوف حول الخلية المختارة، ضمن حدود اللوحة.', 'Clears up to three rows around the chosen cell.')),
      entry('boosters/shuffle', t('shuffle'), tr('يعيد ترتيب القطع القابلة للتحريك دون استهلاك حركة.', 'Reshuffles movable pieces without spending a move.')),
    ];
    else cards = Object.entries(BLOCKERS).map(([type, def]) => {
      let rule = def.dmg === 'blast' ? tr('يتضرر بالمساعدات فقط.', 'Damaged by power-ups only.') : def.dmg === 'key' ? tr('اجمع المفاتيح لكسره.', 'Collect keys to break it.') : def.dmg === 'match' ? tr('طابق القطعة داخل السلسلة أو استخدم مساعدة.', 'Match the piece inside the chain or use a power-up.') : tr('طابق بجانبه أو اضربه بمساعدة.', 'Match beside it or hit it with a power-up.');
      if (type === 'powder') rule += tr(' ينفجر حوله عند تحطمه.', ' Blasts nearby cells when destroyed.');
      if (type === 'trap') rule += tr(' يتجدد إن تركته دون ضربات.', ' Regenerates if left unhit.');
      if (type === 'portal') rule += tr(' حاجز طاقة؛ لا ينقل القطع.', ' An energy barrier; does not teleport pieces.');
      if(type==='colorbox')rule=tr('طابق قطع الأسد الذهبية بجانبه أو اضربه بمساعدة.','Match golden lion pieces beside it or hit it with a power-up.');
      const unlock=ROYAL_OBSTACLES[type]?.from||def.from;
      const art = obstacleLook(type) || ({ snow: 'hud_elements/snow', node: 'blockers/node', glaze: 'blockers/glaze' }[type] || `blockers/${type}`);
      const card=entry(art, def[db.settings.lang === 'en' ? 'en' : 'ar'], rule,
        tr(`من المرحلة ${unlock} · التحمل ${def.hp}`, `From level ${unlock} · Durability ${def.hp}`) + (unlock > me().level ? tr(' · لاحقًا', ' · Upcoming') : ''));
      if(def.royal)card.append(el('div',{class:'obstacle-stages'},Array.from({length:def.stages},(_,i)=>img(`blockers/royal/${type}-${i}.webp`,'',`${i+1}`))));
      return card;
    });
    content.replaceChildren(tabs, el('p', { class: 'guide-tip' }, tr('اضغط المساعدة داخل اللوحة مرتين لتفعيلها، أو بدّلها مع قطعة مجاورة. اجمع مساعدتين للحصول على تأثير مشترك.', 'Tap an on-board power-up twice to activate it, or swap it with a neighboring piece. Combine two for a joint effect.')), ...cards);
  }
  draw();
  return modal(t('howToPlay'), content);
}
