// Optional real-browser regression checks; dependency setup is documented in README.
import { chromium as playwright } from '../.arena/browser/node_modules/playwright-core/index.mjs';
import chromium from '../.arena/browser/node_modules/@sparticuz/chromium/build/index.js';
import { inflate } from '../.arena/browser/node_modules/@sparticuz/chromium/build/lambdafs.js';
import assert from 'node:assert/strict';
const libs = await inflate(new URL('../.arena/browser/node_modules/@sparticuz/chromium/bin/al2023.tar.br', import.meta.url).pathname);
const browser = await playwright.launch({ args: chromium.args, executablePath: await chromium.executablePath(), headless: true,
  env: { ...process.env, LD_LIBRARY_PATH: libs + '/lib' + (process.env.LD_LIBRARY_PATH ? ':' + process.env.LD_LIBRARY_PATH : '') } });
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const errors = []; page.on('pageerror', (error) => errors.push(error.message));
  await page.addInitScript(() => {
    window.__pieceTravels = [];
    const animate = Element.prototype.animate;
    Element.prototype.animate = function (frames, options) {
      if (this.matches('.cell.piece')) window.__pieceTravels.push({ frames, duration: options.duration });
      return animate.call(this, frames, options);
    };
  });
  await page.goto('http://localhost:8080/index.html');
  await page.waitForSelector('.living-king');
  await page.evaluate(async () => {
    const { db } = await import('/js/ui/store.js');
    const { play } = await import('/js/ui/screens.js');
    db.overrides.levels[1] = { moves: 30, goals: [{ type: 'lion', count: 999 }], blockers: [], specials: [{ type: 'tnt', r: 1, c: 2 }] };
    play(1);
  });
  const lives = () => page.evaluate(async () => (await import('/js/ui/store.js')).me().lives);
  const before = await lives();
  await page.locator('.pausebtn').click();
  await page.getByRole('button', { name: 'دليل اللعب', exact: true }).click();
  await page.getByRole('button', { name: 'العوائق', exact: true }).click();
  assert.equal(await page.locator('.guide-card').count(), 20);
  await page.screenshot({ path: '.arena/help.png' });
  await page.locator('.overlay').last().locator('.btn.close').click();
  await page.getByRole('button', { name: 'متابعة', exact: true }).click();
  assert.equal(await lives(), before, 'Pausing and reading help must not spend a life');
  await page.locator('.piece[data-at="10"]').click({ force: true });
  await page.locator('.piece[data-at="10"]').click({ force: true });
  await page.locator('.pausebtn').click({ force: true });
  await page.getByRole('button', { name: 'متابعة', exact: true }).waitFor({ timeout: 20000 });
  assert.equal(await page.locator('.overlay').count(), 1, 'Only one pause dialog after resolution');
  assert.equal(await lives(), before - 1, 'First action spends exactly one life');
  const turn = await page.evaluate(async () => (await import('/js/ui/game-view.js')).current.game.turn);
  await page.waitForTimeout(400);
  assert.equal(await page.evaluate(async () => (await import('/js/ui/game-view.js')).current.game.turn), turn);
  await page.getByRole('button', { name: 'متابعة', exact: true }).click();
  // An old confirmation button must never charge twice.
  await page.evaluate(async () => { const { me } = await import('/js/ui/store.js'); me().coins = 2000; me().boosters.hammer = 0; });
  // Redraw the footer without starting a new run by re-entering this test level.
  await page.evaluate(async () => (await import('/js/ui/screens.js')).play(1));
  await page.locator('.booster').filter({ hasText: 'مطرقة الجليد' }).click();
  const result = await page.evaluate(async () => {
    const { me } = await import('/js/ui/store.js');
    const button = [...document.querySelectorAll('.dialog button')].find((node) => node.textContent === 'شراء');
    button.click(); button.click();
    return { coins: me().coins, count: me().boosters.hammer };
  });
  assert.deepEqual(result, { coins: 1700, count: 1 });
  await page.evaluate(async () => (await import('/js/ui/game-view.js')).current.lose());
  const continued = await page.evaluate(async () => {
    const { me } = await import('/js/ui/store.js'); const { current } = await import('/js/ui/game-view.js');
    const button = [...document.querySelectorAll('.dialog button')].find((node) => node.textContent.includes('+5'));
    button.click(); button.click();
    return { coins: me().coins, moves: current.game.moves };
  });
  assert.deepEqual(continued, { coins: 1000, moves: 5 });
  const travels = await page.evaluate(() => window.__pieceTravels);
  assert.ok(travels.some((motion) => motion.duration === 420 && motion.frames.length === 4), 'fall uses explicit keyframes rather than a skipped CSS transition');
  assert.deepEqual(errors, []);
  console.log('PASS: guide, pause-after-resolution, one-life debit, duplicate-purchase and extra-moves protection; no browser errors');
} finally { await browser.close(); }
