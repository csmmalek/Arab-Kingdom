import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Game } from '../js/core/engine.js';
import { obstacleLook, OBSTACLE_ASSETS } from '../js/ui/obstacle-art.js';
import { FX_TIME, impactDelay } from '../js/ui/fx-timeline.js';

test('كل حالات العوائق الثلاثين موجودة وبصيغة WebP سليمة', () => {
  assert.equal(OBSTACLE_ASSETS.filter(f=>f.includes('/atlas/')).length, 30);
  for (const file of OBSTACLE_ASSETS) {
    const data = readFileSync(new URL('../' + file, import.meta.url));
    assert.equal(data.toString('ascii', 0, 4), 'RIFF', file);
    assert.equal(data.toString('ascii', 8, 12), 'WEBP', file);
    assert.ok(data.length > 1000, file);
  }
});
test('العائق الحي لا يستخدم صورة الحطام حتى مع HP منخفض', () => {
  assert.match(obstacleLook('candle', 3, 3), /-0.webp$/);
  assert.match(obstacleLook('candle', 1, 3), /-1.webp$/);
  assert.match(obstacleLook('candle', 0, 3, true), /-2.webp$/);
});
test('قنبلة البارود تتحمل ضربتين ثم تفجر المنطقة المجاورة مرة واحدة', () => {
  const game = new Game({ id: 0, seed: 1, moves: 30, colors: ['lion', 'hexagon', 'diamond', 'crown'], voids: [],
    blockers: [{ type: 'powder', r: 3, c: 3 }], goals: [{ type: 'powder', count: 1 }], keys: 0, specials: [] }, 1);
  const first = game.newCtx(); game.hitCell(27, 'blast', first); game.drain(first);
  assert.equal(game.cells[27].block.hp, 1);
  assert.equal(first.fx.find((f) => f.type === 'crack').destroyed, false);
  assert.equal(first.fx.some((f) => f.type === 'blast'), false);
  const second = game.newCtx(); game.hitCell(27, 'blast', second); game.drain(second);
  assert.equal(game.cells[27].block, null);
  assert.equal(game.goals[0].left, 0);
  assert.equal(second.fx.filter((f) => f.type === 'blast' && f.cell === 27).length, 1);
  assert.equal(second.fx.find((f) => f.type === 'blast').radius, 1);
});
test('سرعة الصاروخ والمروحة وتوقيت الإصابة من مصدر موحد', () => {
  assert.ok(FX_TIME.rocketStep >= 90);
  assert.ok(FX_TIME.flight >= 1000);
  const rocket = { type: 'row', from: 27, r: 3 };
  assert.equal(impactDelay(rocket, 29) - impactDelay(rocket, 28), FX_TIME.rocketStep);
});
test('كرة الضوء بلا فتيل وTNT له أصل مستقل', () => {
  const light = readFileSync(new URL('../assets/specials/light.svg', import.meta.url), 'utf8');
  const tnt = readFileSync(new URL('../assets/boosters/tnt.svg', import.meta.url), 'utf8');
  assert.notEqual(light, tnt);
  assert.ok(tnt.includes('TNT'));
  assert.ok(!light.includes('TNT'));
});
