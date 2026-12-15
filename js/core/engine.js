// محرك المطابقة الثلاثية — منطق خالص بلا DOM
import { BLOCKERS, COLORS, SPECIALS } from './defs.js';
import { makeRng } from './rng.js';

export const N = 8;
const key = (r, c) => r * N + c;
const inB = (r, c) => r >= 0 && r < N && c >= 0 && c < N;
const DIRS = [[1,0],[-1,0],[0,1],[0,-1]];
const isRocket = (s) => s === 'rocketH' || s === 'rocketV';

export class Game {
  constructor(level, seed, lightPower = 1) {
    this.lightPower=lightPower===2?2:1;
    this.level = level;
    this.rng = makeRng(seed ?? level.seed);
    this.nextId = 1;
    this.moves = level.moves;
    this.status = 'playing';
    this.turn = 0;
    this.frames = [];
    this._pending = null;
    this.goals = level.goals.map((g) => ({ ...g, left: g.count }));
    this.keysLeft = level.keys || 0;
    this.cells = Array.from({ length: N * N }, (_, i) => ({ i, void: false, piece: null, block: null, over: null }));
    for (const [r, c] of level.voids) this.cells[key(r, c)].void = true;
    for (const b of level.blockers) this.place(b.type, b.r, b.c);
    this.fillInitial();
    for (const s of level.specials) {
      const cell = this.cells[key(s.r, s.c)];
      if (cell.piece) cell.piece.special = s.type;
    }
    const spots = this.rng.shuffle(this.cells.filter((c) => c.piece && !c.over && !c.piece.special));
    spots.slice(0, this.keysLeft).forEach((c) => { c.piece.key = true; });
    this.ensureMoves();
    this.frames = [];
  }

  // ---------- الإعداد ----------
  place(type, r, c) {
    const def = BLOCKERS[type];
    const obj = { type, hp: def.hp, max: def.hp, id: this.nextId++, last: 0 };
    if (type === 'giant') {
      for (const [dr, dc] of [[0,0],[0,1],[1,0],[1,1]]) this.cells[key(r + dr, c + dc)].block = obj;
      obj.anchor = key(r, c);
    } else if (def.kind === 'solid') this.cells[key(r, c)].block = obj;
    else { obj.closed = true; this.cells[key(r, c)].over = obj; }
  }
  newPiece(color) {
    return { id: this.nextId++, color: color ?? this.level.colors[this.rng.int(this.level.colors.length)], special: null };
  }
  fillInitial() {
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
      const cell = this.cells[key(r, c)];
      if (cell.void || cell.block) continue;
      const opts = this.rng.shuffle([...this.level.colors]);
      for (const color of opts) {
        cell.piece = this.newPiece(color);
        if (!this.matchAt(r, c)) break;
      }
    }
  }

  // ---------- استعلامات ----------
  color(r, c) {
    if (!inB(r, c)) return null;
    const p = this.cells[key(r, c)].piece;
    return p && !p.special ? p.color : null;
  }
  matchAt(r, c) {
    const col = this.color(r, c);
    if (!col) return false;
    for (const [dr, dc] of [[0,1],[1,0]]) {
      let n = 1;
      for (const s of [1, -1]) for (let k = 1; this.color(r + dr * k * s, c + dc * k * s) === col; k++) n++;
      if (n >= 3) return true;
    }
    for (const dr of [-1, 1]) for (const dc of [-1, 1])
      if (this.color(r + dr, c) === col && this.color(r, c + dc) === col && this.color(r + dr, c + dc) === col) return true;
    return false;
  }
  movable(cell) {
    return !!cell?.piece && !(cell.over && (cell.over.type !== 'gate' || cell.over.closed));
  }
  adjacent(a, b) {
    return Math.abs(Math.floor(a / N) - Math.floor(b / N)) + Math.abs((a % N) - (b % N)) === 1;
  }
  swapPieces(a, b) {
    const t = this.cells[a].piece;
    this.cells[a].piece = this.cells[b].piece;
    this.cells[b].piece = t;
  }
  validSwap(a, b) {
    if (!this.adjacent(a, b)) return false;
    const A = this.cells[a], B = this.cells[b];
    if (!this.movable(A) || !this.movable(B)) return false;
    if (A.piece.special || B.piece.special) return true;
    this.swapPieces(a, b);
    const ok = this.matchAt(Math.floor(a / N), a % N) || this.matchAt(Math.floor(b / N), b % N);
    this.swapPieces(a, b);
    return ok;
  }
  possibleMoves() {
    const out = [];
    for (let i = 0; i < N * N; i++) {
      if (i % N < N - 1 && this.validSwap(i, i + 1)) out.push([i, i + 1]);
      if (i + N < N * N && this.validSwap(i, i + N)) out.push([i, i + N]);
      const c = this.cells[i];
      if (c.piece?.special && this.movable(c)) out.push([i, i]);
    }
    return out;
  }

  /** يضيف قطعاً خاصة جاهزة على اللوحة (قطع المساعدة) */
  addSpecials(list = []) {
    if (!list.length) return 0;
    const free = this.cells.filter((c) => c.piece && !c.piece.special && !c.over && !c.block);
    const picked = this.rng.shuffle(free).slice(0, list.length);
    picked.forEach((c, k) => { c.piece.special = list[k]; });
    return picked.length;
  }

  // ---------- اللقطات للعرض ----------
  snap(fx = [], kind = 'state', meta = null) {
    this.frames.push({
      kind, fx, meta, moves: this.moves, goals: this.goals.map((g) => ({ ...g })),
      cells: this.cells.map((c) => ({
        void: c.void,
        piece: c.piece ? { ...c.piece } : null,
        block: c.block ? { ...c.block } : null,
        over: c.over ? { ...c.over } : null,
      })),
    });
  }
  takeFrames() { const f = this.frames; this.frames = []; return f; }

  goal(type) {
    const g = this.goals.find((x) => x.type === type);
    if (g && g.left > 0) g.left--;
  }

  // ---------- الضرر ----------
  /** source: match | adj | blast */
  damageBlocker(obj, source, ctx, i, colors) {
    const def = BLOCKERS[obj.type];
    if(obj.type==='colorbox'&&source!=='blast'&&!colors?.has(def.color))return false;
    if (def.dmg === 'key') return false;
    if (def.dmg === 'blast' && source !== 'blast') return false;
    if (def.dmg === 'match' && source === 'adj') return false;
    // ضربة واحدة لكل عائق في كل موجة
    if (ctx.hit.has(obj.id)) return false;
    ctx.hit.add(obj.id);
    obj.hp -= obj.type === 'armored' && source === 'blast' ? 2 : 1;
    obj.last = this.turn;
    ctx.fx.push({ type: 'crack', cell: i, blocker: obj.type, hp: Math.max(0, obj.hp), max: obj.max, destroyed: obj.hp <= 0 });
    if (obj.type === 'node') ctx.nodes.push(i);
    if (obj.hp <= 0) {
      for (const cell of this.cells) {
        if (cell.block === obj) cell.block = null;
        if (cell.over === obj) cell.over = null;
      }
      if (obj.type === 'powder') ctx.queue.push({ i, special: 'powder' });
      if (obj.type === 'glaze') this.glazeBroken = true;
      this.goal(obj.type);
    }
    return true;
  }

  /** إصابة خلية بانفجار أو مطابقة */
  hitCell(i, source, ctx) {
    const cell = this.cells[i];
    if (cell.void) return;
    if (cell.block) { this.damageBlocker(cell.block, source, ctx, i); return; }
    if (cell.over) {
      // الطبقة تمتص الضربة وتبقى القطعة تحتها
      const was = cell.over;
      if (was.type !== 'gate' || was.closed) {
        this.damageBlocker(was, source, ctx, i);
        return;
      }
    }
    const p = cell.piece;
    if (!p || ctx.keep.has(p.id)) return;
    if (p.special && source === 'blast') { ctx.queue.push({ i, special: p.special, color: p.color }); }
    cell.piece = null;
    ctx.cleared.push(i);
    if (!p.special) this.goal(p.color);
    if (p.key) this.collectKey(ctx);
    ctx.fx.push({ type: 'pop', cell: i, color: p.color });
  }
  collectKey(ctx) {
    this.goal('key');
    this.keysLeft--;
    if (this.keysLeft <= 0) for (const c of this.cells) if (c.block?.type === 'royallock') {
      c.block = null;
      ctx.fx.push({ type: 'crack', cell: c.i, blocker: 'royallock', hp: 0, max: 1, destroyed: true });
    }
  }
  newCtx() { return { hit: new Set(), keep: new Set(), cleared: [], fx: [], queue: [], nodes: [], transformed:false, transformQueue:[] }; }

  // ---------- القطع الخاصة ----------
  area(r, c, radius) {
    const out = [];
    for (let y = r - radius; y <= r + radius; y++) for (let x = c - radius; x <= c + radius; x++)
      if (inB(y, x)) out.push(key(y, x));
    return out;
  }
  line(r, c, horizontal) {
    return Array.from({ length: N }, (_, k) => (horizontal ? key(r, k) : key(k, c)));
  }
  pickTarget(exclude = new Set()) {
    const wanted = new Set(this.goals.filter((g) => g.left > 0).map((g) => g.type));
    let best = -1, bestScore = -1;
    for (const cell of this.cells) {
      if (cell.void || exclude.has(cell.i)) continue;
      const b = cell.block || cell.over;
      let score = -1;
      if (b && b.type !== 'royallock') score = wanted.has(b.type) ? 100 : 60;
      else if (cell.piece?.key) score = 90;
      else if (cell.piece && wanted.has(cell.piece.color)) score = 40;
      else if (cell.piece) score = 1;
      score += this.rng() * 5;
      if (score > bestScore) { bestScore = score; best = cell.i; }
    }
    return best;
  }
  lightTargets(color){
    const colors=[color];
    if(this.lightPower===2){
      const counts=new Map();for(const cell of this.cells)if(cell.piece&&!cell.piece.special&&cell.piece.color!==color)counts.set(cell.piece.color,(counts.get(cell.piece.color)||0)+1);
      const second=[...counts].sort((a,b)=>b[1]-a[1])[0]?.[0];if(second)colors.push(second);
    }
    return this.cells.filter(cell=>cell.piece&&!cell.piece.special&&colors.includes(cell.piece.color)).map(cell=>cell.i);
  }
  fire(item, ctx) {
    const r = Math.floor(item.i / N), c = item.i % N;
    const blast = (list) => list.forEach((i) => this.hitCell(i, 'blast', ctx));
    const near = () => [item.i, ...DIRS.map(([dr, dc]) => [r + dr, c + dc]).filter(([y, x]) => inB(y, x)).map(([y, x]) => key(y, x))];
    switch (item.special) {
      case 'rocketH': ctx.fx.push({ type: 'row', r, from: item.i }); blast(this.line(r, c, true)); break;
      case 'rocketV': ctx.fx.push({ type: 'col', c, from: item.i }); blast(this.line(r, c, false)); break;
      case 'powder': ctx.fx.push({ type: 'blast', cell: item.i, radius: 1 }); blast(this.area(r, c, 1)); break;
      case 'tnt': ctx.fx.push({ type: 'blast', cell: item.i, radius: 2 }); blast(this.area(r, c, 2)); break;
      case 'light': {
        const color = this.commonColor();
        const list = this.lightTargets(color);
        ctx.fx.push({ type: 'zap',...(this.lightPower===2?{powered:true}:{}), from: item.i, to: list });
        blast(list);
        break;
      }
      case 'propeller': {
        blast(near());
        const t = this.pickTarget(new Set([item.i]));
        if (t < 0) break;
        ctx.fx.push({ type: 'fly', from: item.i, to: t });
        if (item.carry) this.fire({ i: t, special: item.carry }, ctx);
        this.hitAgain(t, ctx);
        break;
      }
    }
  }
  hitAgain(i, ctx) {
    const b = this.cells[i].block || this.cells[i].over;
    if (b) ctx.hit.delete(b.id);
    this.hitCell(i, 'blast', ctx);
  }
  commonColor() {
    const count = {};
    for (const c of this.cells) if (c.piece && !c.piece.special) count[c.piece.color] = (count[c.piece.color] || 0) + 1;
    return Object.keys(count).sort((a, b) => count[b] - count[a])[0];
  }
  drain(ctx) {
    let guard = 0;
    while ((ctx.queue.length || ctx.nodes.length) && guard++ < 200) {
      while (ctx.queue.length) this.fire(ctx.queue.shift(), ctx);
      if (ctx.nodes.length) {
        const i = ctx.nodes.shift();
        const horizontal = (this.turn + i) % 2 === 0;
        const r = Math.floor(i / N), c = i % N;
        ctx.fx.push(horizontal ? { type: 'row', r } : { type: 'col', c });
        this.line(r, c, horizontal).forEach((j) => this.hitCell(j, 'blast', ctx));
      }
    }
  }
  consume(i, ctx) {
    const p = this.cells[i].piece;
    this.cells[i].piece = null;
    if (p?.key) this.collectKey(ctx);
  }

  combo(a, b, ctx) {
    const A = this.cells[a].piece, B = this.cells[b].piece;
    const sa = A?.special, sb = B?.special;
    const r = Math.floor(b / N), c = b % N;
    const has = (s) => sa === s || sb === s;
    const both = (s) => sa === s && sb === s;
    const blast = (list) => list.forEach((i) => this.hitCell(i, 'blast', ctx));

    if (!sa || !sb) { // خاصة + عادية: نفحص التطابقات حول السحبة أولاً قبل تفجير الأداة حتى لا تُبتلع القطعة قبل تكوين الأداة الجديدة
      const at = this.cells[a].piece?.special ? a : b;
      const other = at === a ? b : a;
      const special = this.cells[at].piece.special;
      const targetColor = this.cells[other].piece?.color;

      const groups = this.findMatches().filter((g) => g.cells.has(other) || g.cells.has(at));
      if (groups.length) {
        this.resolveMatches(groups, [other, at], ctx);
      }

      if (special === 'light') {
        this.consume(at, ctx);
        const list = targetColor
          ? this.lightTargets(targetColor)
          : [];
        ctx.fx.push({ type: 'zap',...(this.lightPower===2?{powered:true}:{}), from: at, to: list, color: targetColor });
        blast(list);
      } else {
        this.consume(at, ctx);
        ctx.queue.push({ i: at, special });
      }
      return;
    }

    this.consume(a, ctx);
    this.consume(b, ctx);
    if (both('light')) {
      ctx.fx.push({ type: 'blast', cell: b, radius: 8 });
      blast(this.cells.map((x) => x.i));
    } else if (has('light')) {
      const other = sa === 'light' ? sb : sa;
      const color = this.commonColor();
      const list = this.lightTargets(color).filter(i=>this.movable(this.cells[i]));
      ctx.fx.push({ type: 'zap',...(this.lightPower===2?{powered:true}:{}), from: b, to: list, color });
      for (const i of list) {
        const special = isRocket(other) ? (this.rng() < 0.5 ? 'rocketH' : 'rocketV') : other;
        this.cells[i].piece.special = special;
      }
      if (list.length) {
        this.snap(ctx.fx.splice(0), 'transform');
        ctx.transformed = true;
        ctx.transformQueue.push(...list);
      }
    } else if (both('propeller')) {
      const taken = new Set([a, b]);
      blast(DIRS.map(([dr, dc]) => [r + dr, c + dc]).filter(([y, x]) => inB(y, x)).map(([y, x]) => key(y, x)));
      for (let k = 0; k < 3; k++) {
        const t = this.pickTarget(taken, ctx);
        if (t < 0) break;
        taken.add(t);
        ctx.fx.push({ type: 'fly', from: b, to: t });
        this.hitAgain(t, ctx);
      }
    } else if (has('propeller')) {
      ctx.queue.push({ i: b, special: 'propeller', carry: sa === 'propeller' ? sb : sa });
    } else if (both('tnt')) {
      ctx.fx.push({ type: 'blast', cell: b, radius: 4 });
      blast(this.area(r, c, 4));
    } else if (has('tnt')) {
      const list = new Set();
      for (let d = -1; d <= 1; d++) {
        if (inB(r + d, c)) { ctx.fx.push({ type: 'row', r: r + d, from: b }); this.line(r + d, c, true).forEach((i) => list.add(i)); }
        if (inB(r, c + d)) { ctx.fx.push({ type: 'col', c: c + d, from: b }); this.line(r, c + d, false).forEach((i) => list.add(i)); }
      }
      blast([...list]);
    } else { // صاروخ + صاروخ
      ctx.fx.push({ type: 'row', r, from: b }, { type: 'col', c, from: b });
      blast([...new Set([...this.line(r, c, true), ...this.line(r, c, false)])]);
    }
  }

  // ---------- المطابقات ----------
  findMatches() {
    const runs = [];
    for (const horizontal of [true, false]) {
      for (let a = 0; a < N; a++) {
        let b = 0;
        while (b < N) {
          const at = (k) => (horizontal ? [a, k] : [k, a]);
          const col = this.color(...at(b));
          let e = b + 1;
          while (col && e < N && this.color(...at(e)) === col) e++;
          if (col && e - b >= 3) {
            const cells = [];
            for (let k = b; k < e; k++) cells.push(key(...at(k)));
            runs.push({ cells, horizontal, color: col });
          }
          b = e;
        }
      }
    }
    for (let r = 0; r < N - 1; r++) for (let c = 0; c < N - 1; c++) {
      const col = this.color(r, c);
      if (col && col === this.color(r, c + 1) && col === this.color(r + 1, c) && col === this.color(r + 1, c + 1))
        runs.push({ cells: [key(r, c), key(r, c + 1), key(r + 1, c), key(r + 1, c + 1)], square: true, color: col });
    }
    // دمج المجموعات المتقاطعة من نفس اللون
    const groups = [];
    for (const run of runs) {
      let g = { cells: new Set(run.cells), runs: [run], color: run.color };
      for (let i = groups.length - 1; i >= 0; i--) {
        if (groups[i].color === g.color && [...groups[i].cells].some((x) => g.cells.has(x))) {
          groups[i].cells.forEach((x) => g.cells.add(x));
          g.runs.push(...groups[i].runs);
          groups.splice(i, 1);
        }
      }
      groups.push(g);
    }
    return groups;
  }
  specialFor(group) {
    const lines = group.runs.filter((r) => !r.square);
    const longest = Math.max(0, ...lines.map((r) => r.cells.length));
    if (longest >= 5) return 'light';
    if (lines.some((r) => r.horizontal) && lines.some((r) => !r.horizontal)) return 'tnt';
    if (longest === 4) return lines.find((r) => r.cells.length === 4).horizontal ? 'rocketH' : 'rocketV';
    if (group.runs.some((r) => r.square)) return 'propeller';
    return null;
  }
  resolveMatches(groups, preferred, ctx) {
    const adj = new Set(),adjColors=new Map();
    for (const g of groups) {
      const special = this.specialFor(g);
      let spot = null;
      if (special) {
        const free = [...g.cells].filter((i) => !this.cells[i].over && !this.cells[i].piece?.key);
        spot = preferred.find((i) => free.includes(i)) ?? free[Math.floor(free.length / 2)] ?? null;
      }
      for (const i of g.cells) {
        for (const [dr, dc] of DIRS) {
          const y = Math.floor(i / N) + dr, x = (i % N) + dc;
          if (inB(y, x) && !g.cells.has(key(y, x))) {const at=key(y,x);adj.add(at);if(!adjColors.has(at))adjColors.set(at,new Set());adjColors.get(at).add(this.cells[i].piece?.color);}
        }
        if (i === spot) {
          const p = this.cells[i].piece;
          this.goal(p.color);
          p.special = special;
          ctx.keep.add(p.id);
          ctx.fx.push({ type: 'create', cell: i,special });
        } else this.hitCell(i, 'match', ctx);
      }
    }
    for (const i of adj) {
      const cell = this.cells[i];
      if (cell.block) this.damageBlocker(cell.block, 'adj', ctx, i,adjColors.get(i));
      else if (cell.over) this.damageBlocker(cell.over, 'adj', ctx, i,adjColors.get(i));
    }
  }

  // ---------- الجاذبية والتعبئة ----------
  gravity() {
    const before = new Map();
    for (const cell of this.cells) {
      if (cell.piece) before.set(cell.piece.id, { r: Math.floor(cell.i / N), c: cell.i % N });
    }
    const open = (i) => { const c = this.cells[i]; return !c.void && !c.block && !c.piece && !(c.over?.type === 'gate' && c.over.closed); };
    let moved = true, guard = 0;
    while (moved && guard++ < 200) {
      moved = false;
      // 1) سقوط مستقيم (يتخطى الخلايا المعطلة)
      for (let r = N - 1; r >= 0; r--) for (let c = 0; c < N; c++) {
        const i = key(r, c);
        if (!open(i)) continue;
        let y = r - 1;
        while (y >= 0 && this.cells[key(y, c)].void) y--;
        if (y < 0) { this.cells[i].piece = this.newPiece(); moved = true; continue; }
        const above = this.cells[key(y, c)];
        if (this.movable(above)) { this.cells[i].piece = above.piece; above.piece = null; moved = true; }
      }
      if (moved) continue;
      // 2) انزلاق قطري عند انسداد العمود
      for (let r = N - 1; r > 0 && !moved; r--) for (let c = 0; c < N && !moved; c++) {
        const i = key(r, c);
        if (!open(i)) continue;
        const above = this.cells[key(r - 1, c)];
        const blocked = above.block || (above.over && !this.movable(above));
        if (!blocked) continue;
        for (const x of this.rng.shuffle([c - 1, c + 1])) {
          if (!inB(r - 1, x)) continue;
          const src = this.cells[key(r - 1, x)];
          if (this.movable(src)) { this.cells[i].piece = src.piece; src.piece = null; moved = true; break; }
        }
      }
    }

    // حساب مسافة سقوط كل قطعة لفيزياء العرض وقابلية التبديل الفوري للأعمدة الساكنة
    const spawnedPerCol = Array(N).fill(0);
    const spawnedIds = new Set();
    for (const cell of this.cells) {
      if (cell.piece && !before.has(cell.piece.id)) {
        spawnedIds.add(cell.piece.id);
        spawnedPerCol[cell.i % N]++;
      }
    }
    const spawnSeen = Array(N).fill(0);
    const moves = [];
    for (const cell of this.cells) {
      const p = cell.piece;
      if (!p) continue;
      const toR = Math.floor(cell.i / N), toC = cell.i % N;
      const prev = before.get(p.id);
      if (prev) {
        if (prev.r !== toR || prev.c !== toC) {
          moves.push({
            id: p.id,
            cell: cell.i,
            fromR: prev.r,
            fromC: prev.c,
            toR,
            toC,
            dist: Math.max(Math.abs(toR - prev.r), Math.abs(toC - prev.c)),
            spawned: false,
          });
        }
      } else if (spawnedIds.has(p.id)) {
        const rank = spawnSeen[toC]++;
        const fromR = rank - spawnedPerCol[toC]; // -k .. -1 فوق الحافة العليا
        moves.push({
          id: p.id,
          cell: cell.i,
          fromR,
          fromC: toC,
          toR,
          toC,
          dist: toR - fromR,
          spawned: true,
        });
      }
    }
    return moves;
  }

  settle(ctx, preferred = []) {
    let chain = 0;
    for (;;) {
      this.drain(ctx);
      if (ctx.fx.length) this.snap(ctx.fx, 'clear');
      const moves=this.gravity();
      this.snap([], 'fall',{moves});
      const groups = this.findMatches();
      if (!groups.length || chain++ > 60) break;
      ctx = this.newCtx();
      this.resolveMatches(groups, preferred, ctx);
      preferred = [];
    }
  }

  // ---------- خلط ----------
  shuffle() {
    const spots = this.cells.filter((c) => this.movable(c) && !c.piece.special);
    for (let attempt = 0; attempt < 80; attempt++) {
      const pieces = this.rng.shuffle(spots.map((c) => c.piece));
      spots.forEach((c, k) => { c.piece = pieces[k]; });
      if (attempt > 40) spots.forEach((c) => { c.piece.color = this.level.colors[this.rng.int(this.level.colors.length)]; });
      if (!this.findMatches().length && this.possibleMoves().length) return true;
    }
    return false;
  }
  ensureMoves() {
    if (this.possibleMoves().length) return;
    if (!this.shuffle()) {
      // لوحة مسدودة تماماً: نزرع قطعة خاصة قابلة للتفعيل
      const c = this.cells.find((x) => this.movable(x));
      if (c) c.piece.special = 'tnt';
    }
    this.snap([{ type: 'shuffle' }], 'shuffle');
  }

  // ---------- أفعال اللاعب ----------
  endTurn() {
    this.turn++;
    // بوابات الصقيع تفتح وتغلق كل 3 حركات
    if (this.turn % 3 === 0) for (const c of this.cells) if (c.over?.type === 'gate') c.over.closed = !c.over.closed;
    for (const c of this.cells) {
      const b = c.block;
      if (b?.type === 'trap' && b.hp < b.max && this.turn - b.last >= 3) { b.hp++; b.last = this.turn; }
    }
    if (!this.glazeBroken && this.turn % 2 === 0) this.spreadGlaze();
    this.glazeBroken = false;
    this.settleAfterTurn();
  }
  settleAfterTurn() {
    const moves=this.gravity();
    this.snap([], 'fall',{moves});
    if (this.findMatches().length) {
      const ctx = this.newCtx();
      this.resolveMatches(this.findMatches(), [], ctx);
      this.settle(ctx);
    }
  }
  spreadGlaze() {
    const options = [];
    for (const c of this.cells) {
      if (c.block?.type !== 'glaze') continue;
      for (const [dr, dc] of DIRS) {
        const y = Math.floor(c.i / N) + dr, x = (c.i % N) + dc;
        if (!inB(y, x) || y === 0) continue;
        const t = this.cells[key(y, x)];
        if (t.piece && !t.piece.special && !t.piece.key && !t.over) options.push(t);
      }
    }
    if (!options.length) return;
    const t = options[this.rng.int(options.length)];
    t.piece = null;
    t.block = { type: 'glaze', hp: 1, max: 1, id: this.nextId++, last: this.turn };
    const g = this.goals.find((x) => x.type === 'glaze');
    if (g) { g.left++; g.count++; }
  }
  checkEnd() {
    if (this.goals.every((g) => g.left <= 0)) this.status = 'won';
    else if (this.moves <= 0) this.status = 'lost';
    return this.status;
  }

  // ---------- التنفيذ التدريجي المتزامن للواجهة ----------
  _ensurePending() {
    if (!this._pending) {
      this._pending = {
        ctx: this.newCtx(),
        preferred: [],
        pendingSwaps: [],
        turnsToClose: 0,
        chain: 0,
        phase: 'clear',
      };
    }
    return this._pending;
  }

  _resolveSingleSwap({ a, b }, ctx) {
    const A = this.cells[a], B = this.cells[b];
    if (!A.piece || !B.piece) return [];
    const specials = (A.piece.special ? 1 : 0) + (B.piece.special ? 1 : 0);
    if (specials) {
      this.combo(a, b, ctx);
    } else {
      const groups = this.findMatches().filter((g) => g.cells.has(a) || g.cells.has(b));
      if (groups.length) this.resolveMatches(groups, [b, a], ctx);
    }
    return [b, a];
  }

  /**
   * يبدأ سحبة أو تفعيل أداة فوراً (حتى أثناء سقوط قطع أخرى في أعمدة ثانية)
   * دون تأجيل السحبة إلى نهاية الشلال.
   */
  beginAction(a, b) {
    if (this.status !== 'playing' || this.moves <= 0) return false;
    const A = this.cells[a], B = this.cells[b];
    if (a === b) {
      if (!A?.piece?.special || !this.movable(A)) return false;
      this.moves--;
      if(this._pending?.ctx.transformQueue?.length){this.moves++;return false;}
      const pend = this._ensurePending();
      if(pend.published){pend.ctx=this.newCtx();pend.published=false;}
      const special = A.piece.special;
      this.consume(a, pend.ctx);
      pend.ctx.queue.push({ i: a, special });
      pend.turnsToClose += 1;
      if (pend.phase !== 'resolveSwap') pend.phase = 'clear';
      return true;
    }
    if(this._pending?.ctx.transformQueue?.length)return false;
    if (!this.validSwap(a, b)) return false;
    this.moves--;
    this.swapPieces(a, b);
    this.snap([], 'swap', { cells: [a, b] });
    const pend = this._ensurePending();
    if(pend.published){pend.ctx=this.newCtx();pend.published=false;}
    pend.pendingSwaps.push({ a, b });
    pend.turnsToClose += 1;
    pend.phase = 'resolveSwap';
    return true;
  }

  /** يبدأ أداة مساعدة (مطرقة/سهم/مدفع/خلط) في مسار التدفق نفسه */
  beginBooster(name, i = 0) {
    if (this.status !== 'playing') return false;
    const r = Math.floor(i / N), c = i % N;
    if (name === 'shuffle') {
      if(this.hasPending())return false;
      if (!this.shuffle()) return false;
      this.snap([{ type: 'shuffle' }], 'shuffle');
      this.checkEnd();
      this.snap([], 'end');
      return true;
    }
    if(this._pending?.ctx.transformQueue?.length)return false;
    const pend = this._ensurePending();
    if(pend.published){pend.ctx=this.newCtx();pend.published=false;}
    const ctx = pend.ctx;
    const cell = this.cells[i];
    if (name === 'hammer') {
      if (cell.void || (!cell.piece && !cell.block && !cell.over) || cell.block?.type === 'royallock') return false;
      ctx.fx.push({ type: 'blast', cell: i, radius: 0 });
      this.hitCell(i, 'blast', ctx);
    } else if (name === 'arrow') {
      ctx.fx.push({ type: 'row', r, from: i }, { type: 'col', c, from: i });
      new Set([...this.line(r, c, true), ...this.line(r, c, false)]).forEach((j) => this.hitCell(j, 'blast', ctx));
    } else if (name === 'cannon') {
      const list = new Set();
      for (let d = -1; d <= 1; d++) if (inB(r + d, c)) {
        ctx.fx.push({ type: 'row', r: r + d, from: key(r + d, c) });
        this.line(r + d, c, true).forEach((j) => list.add(j));
      }
      list.forEach((j) => this.hitCell(j, 'blast', ctx));
    } else return false;
    if (pend.phase !== 'resolveSwap') pend.phase = 'clear';
    return true;
  }

  hasPending() {
    return !!this._pending;
  }

  /** ينفذ خطوة واحدة من الشلال الحالي ويعيد نوع الموجة ('transform' | 'clear' | 'fall' | 'done' | null) */
  stepCascade() {
    const pend = this._pending;
    if (!pend) return null;

    if (pend.pendingSwaps.length || pend.phase === 'resolveSwap') {
      while (pend.pendingSwaps.length) {
        const sw = pend.pendingSwaps.shift();
        const pref = this._resolveSingleSwap(sw, pend.ctx);
        pend.preferred = [...pref, ...pend.preferred];
      }
      if (pend.ctx.transformed) {
        pend.ctx.transformed = false;
        pend.phase = 'clear';
        return 'transform';
      }
      pend.phase = 'clear';
    }

    if (pend.phase === 'clear') {
      if (pend.ctx.transformQueue?.length) {
        for (const i of pend.ctx.transformQueue.splice(0)) {
          const p = this.cells[i].piece;
          if (!p?.special) continue;
          this.goal(p.color);
          this.consume(i, pend.ctx);
          pend.ctx.queue.push({ i, special: p.special });
        }
      }
      this.drain(pend.ctx);
      if (pend.ctx.fx.length) this.snap(pend.ctx.fx, 'clear', { chain: pend.chain });
      pend.published=true;
      pend.phase = 'gravity';
      return 'clear';
    }

    if (pend.phase === 'gravity') {
      const fallMoves = this.gravity();
      this.snap([], 'fall', { moves: fallMoves, chain: pend.chain });
      pend.phase = 'cascade';
      return 'fall';
    }

    // phase === 'cascade'
    const groups = this.findMatches();
    if (groups.length && pend.chain < 60) {
      pend.chain++;
      pend.ctx = this.newCtx();
      this.resolveMatches(groups, pend.preferred, pend.ctx);
      pend.preferred = [];
      this.drain(pend.ctx);
      if (pend.ctx.fx.length) this.snap(pend.ctx.fx, 'clear', { chain: pend.chain });
      pend.published=true;
      pend.phase = 'gravity';
      return 'clear';
    }

    const turns = pend.turnsToClose;
    this._pending = null;
    for (let t = 0; t < turns; t++) this.endTurn();
    this.ensureMoves();
    this.checkEnd();
    this.snap([], 'end');
    return 'done';
  }

  /** تبديل قطعتين بشكل متزامن كامل (متوافق مع الاختبارات واللاعب الآلي) */
  swap(a, b) {
    if (!this.beginAction(a, b)) return false;
    while (this.hasPending()) this.stepCascade();
    return true;
  }

  /** معززات: لا تستهلك حركة */
  booster(name, i = 0) {
    if (!this.beginBooster(name, i)) return false;
    while (this.hasPending()) this.stepCascade();
    return true;
  }

  addMoves(n) { this.moves += n; if (this.status === 'lost') this.status = 'playing'; }
}
export { COLORS, SPECIALS };
