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
  await page.goto('http://localhost:8080/index.html');
  await page.waitForSelector('.living-king');
  await page.evaluate(async () => { const { play } = await import('/js/ui/screens.js'); play(1); });
  await page.getByRole('button', { name: 'فهمت', exact: true }).click();
  const move = await page.evaluate(async () => (await import('/js/ui/game-view.js')).current.game.possibleMoves()[0]);
  const box = await page.locator('.board').boundingBox();
  for (const cell of move) await page.mouse.click(box.x + (cell % 8 + .5) * box.width / 8, box.y + (Math.floor(cell / 8) + .5) * box.height / 8);
  await page.waitForFunction(() => !!JSON.parse(localStorage.getItem('arab-kingdom-v1')).activeRound);
  const saved = await page.evaluate(() => {const d=JSON.parse(localStorage.getItem('arab-kingdom-v1'));return {round:d.activeRound, lives:d.players.find(p=>p.id===d.meId).lives};});
  await page.reload(); await page.waitForSelector('.living-king');
  await page.getByRole('button', {name:'استئناف الجولة المحفوظة', exact:true}).click();
  const resumed = await page.evaluate(async () => {
    const {current}=await import('/js/ui/game-view.js');const {me}=await import('/js/ui/store.js');
    return {cells: current.game.cells, moves:current.game.moves, lives:me().lives};
  });
  assert.deepEqual(resumed.cells,saved.round.state.cells);
  assert.equal(resumed.moves,saved.round.state.moves);
  assert.equal(resumed.lives,saved.lives);
  assert.equal(await page.locator('.level-tip').count(),0);
  assert.deepEqual(errors,[]);
  console.log('PASS: interrupted animation reload, exact round recovery, no second life charge, tutorial dismissal persisted');
} finally { await browser.close(); }
