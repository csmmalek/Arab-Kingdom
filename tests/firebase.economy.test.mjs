import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PACKS } from '../js/core/pricing.js';
import { CONFIG } from '../js/config/game.js';
import { FRAMES } from '../js/config/frames.js';
import { PRIZES, EXTRA_COST, FREE_MS } from '../js/core/wheel.js';
import { MOVES } from '../js/core/moves-table.js';
import * as catalog from '../functions/src/catalog.js';
import * as economy from '../functions/src/economy.js';
import * as orders from '../functions/src/orders.js';
import * as social from '../functions/src/social.js';
import * as clans from '../functions/src/clans.js';
import * as chat from '../functions/src/chat.js';
import * as moderation from '../functions/src/moderation.js';
import * as validators from '../js/firebase/validators.js';

// Transactional in-memory Firestore mock matching Admin SDK semantics
function createMockDb() {
  const store = new Map();
  let autoId = 1;
  const clone = (v) => structuredClone(v);
  const resolveVal = (v) => (v && v._serverTimestamp ? new Date().toISOString() : v);
  const resolveObj = (obj) => {
    if (Array.isArray(obj)) return obj.map(resolveObj);
    if (obj && typeof obj === 'object' && !obj._serverTimestamp) {
      return Object.fromEntries(Object.entries(obj).map(([k, v]) => [k, resolveObj(v)]));
    }
    return resolveVal(obj);
  };

  function makeDocRef(path) {
    const parts = path.split('/');
    const id = parts[parts.length - 1];
    return {
      id,
      path,
      async get() {
        const data = store.get(path);
        return { id, exists: data !== undefined, data: () => (data === undefined ? undefined : clone(data)) };
      },
      async set(data, opts = {}) {
        const resolved = resolveObj(data);
        if (opts.merge && store.has(path)) {
          store.set(path, { ...store.get(path), ...resolved });
        } else {
          store.set(path, resolved);
        }
      },
      async update(patch) {
        if (!store.has(path)) throw new Error(`Missing doc ${path}`);
        store.set(path, { ...store.get(path), ...resolveObj(patch) });
      },
      async delete() {
        store.delete(path);
      },
    };
  }

  return {
    _store: store,
    doc: makeDocRef,
    collection(colPath) {
      return {
        doc(customId) {
          const id = customId || `auto_${autoId++}`;
          return makeDocRef(`${colPath}/${id}`);
        },
      };
    },
    async runTransaction(fn) {
      const staged = new Map(store);
      const tx = {
        async get(ref) {
          const data = staged.get(ref.path);
          return { id: ref.id, exists: data !== undefined, data: () => (data === undefined ? undefined : clone(data)) };
        },
        set(ref, data, opts = {}) {
          const resolved = resolveObj(data);
          if (opts.merge && staged.has(ref.path)) {
            staged.set(ref.path, { ...staged.get(ref.path), ...resolved });
          } else {
            staged.set(ref.path, resolved);
          }
        },
        update(ref, patch) {
          if (!staged.has(ref.path)) throw new Error(`Missing doc ${ref.path}`);
          staged.set(ref.path, { ...staged.get(ref.path), ...resolveObj(patch) });
        },
        delete(ref) {
          staged.delete(ref.path);
        },
      };
      const result = await fn(tx);
      store.clear();
      for (const [k, v] of staged.entries()) store.set(k, v);
      return result;
    },
  };
}

const authOf = (uid, { email = `${uid}@example.com`, verified = true, anonymous = false } = {}) => ({
  uid,
  token: {
    email,
    email_verified: verified,
    firebase: { sign_in_provider: anonymous ? 'anonymous' : 'password' },
  },
});

test('تطابق كتالوج الأسعار والعجلة والإطارات مع قيم اللعبة الحالية', () => {
  assert.deepEqual(
    catalog.GEM_PACKS.map((p) => ({ id: p.id, gems: p.gems, usd: p.usd })),
    PACKS.map((p) => ({ id: p.id, gems: p.gems, usd: p.usd })),
  );
  assert.deepEqual(
    catalog.COIN_PACKS.map((p) => ({ coins: p.coins, gems: p.gems })),
    CONFIG.coinPacks,
  );
  for (const k of ['hammer', 'arrow', 'cannon', 'shuffle', 'lives']) {
    assert.equal(catalog.BOOSTER_PRICES[k], CONFIG.prices[k]);
  }
  assert.deepEqual(
    catalog.FRAMES.map((f) => ({ id: f.id, gems: f.gems })),
    FRAMES.map((f) => ({ id: f.id, gems: f.gems })),
  );
  assert.equal(catalog.WHEEL_EXTRA_COST, EXTRA_COST);
  assert.equal(catalog.WHEEL_FREE_MS, FREE_MS);
  assert.deepEqual(
    catalog.WHEEL_PRIZES.map((p) => ({ id: p.id, weight: p.weight })),
    PRIZES.map((p) => ({ id: p.id, weight: p.weight })),
  );
  assert.deepEqual(catalog.LEVEL_MOVES, MOVES);
});

test('شراء العملات والمعززات والإطارات والعجلة والصندوق مع منع تكرار الخصم والمكافأة', async () => {
  const db = createMockDb();
  const u1 = authOf('user_1');
  await economy.initPlayerProfile(db, u1, { name: 'Hero' });
  assert.equal((await db.doc('users/user_1').get()).data().coins,500);
  // Spending scenario starts with an explicitly funded fixture, not the welcome balance.
  await db.doc('users/user_1').set({coins:2000},{merge:true});

  // Buy coin pack 0: 10 gems -> +500 coins
  const r1 = await economy.buyCoinPack(db, u1, { packIndex: 0, requestId: 'req_coin_1' });
  assert.equal(r1.wallet.gems, 40);
  assert.equal(r1.wallet.coins, 2500);

  // Duplicate requestId must NOT debit or credit again
  const r1Dup = await economy.buyCoinPack(db, u1, { packIndex: 0, requestId: 'req_coin_1' });
  assert.equal(r1Dup.deduplicated, true);
  assert.equal(r1Dup.wallet.gems, 40);
  assert.equal(r1Dup.wallet.coins, 2500);

  // Buy hammer booster: -300 coins
  const b1 = await economy.buyBooster(db, u1, { boosterKey: 'hammer', requestId: 'req_boost_1' });
  assert.equal(b1.wallet.coins, 2200);
  assert.equal(b1.wallet.boosters.hammer, 4);

  // Buy booster bundle: -1125 coins
  const b2 = await economy.buyBooster(db, u1, { bundle: true, requestId: 'req_bundle_1' });
  assert.equal(b2.wallet.coins, 1075);

  // Free wheel spin -> deterministic prize + cooldown prevents second free spin
  const w1 = await economy.spinWheel(db, u1, { paid: false, requestId: 'req_wheel_1' }, { nowMs: 1_000_000, rand: () => 0.01 });
  assert.equal(w1.paid, false);
  assert.equal(w1.prize.id, 'coins150');
  assert.equal(w1.wallet.coins, 1225);

  await assert.rejects(
    economy.spinWheel(db, u1, { paid: false, requestId: 'req_wheel_2' }, { nowMs: 1_001_000 }),
    /cooldown/,
  );

  // Paid wheel spin (-15 gems from 40 -> 25, +50 jackpot -> 75 gems)
  const w2 = await economy.spinWheel(db, u1, { paid: true, requestId: 'req_wheel_3' }, { nowMs: 1_001_000, rand: () => 0.999 });
  assert.equal(w2.paid, true);
  assert.equal(w2.prize.id, 'royal');
  assert.equal(w2.wallet.gems, 40 - 15 + 50);

  // Daily gift once per UTC day
  const g1 = await economy.openChest(db, u1, { chestType: 'daily_gift', requestId: 'req_gift_1' }, { nowMs: Date.UTC(2026, 5, 1) });
  assert.equal(g1.wallet.coins, 1325);
  await assert.rejects(
    economy.openChest(db, u1, { chestType: 'daily_gift', requestId: 'req_gift_2' }, { nowMs: Date.UTC(2026, 5, 1, 5) }),
    /already claimed/,
  );

  // Buy frame (120 gems > 75 gems -> fails)
  await assert.rejects(
    economy.buyFrame(db, u1, { frameId: 'gold_crown', requestId: 'req_frame_1' }),
    /Not enough gems/,
  );

  // Level session + win with single settlement, idempotency, and strict unlock bounds
  const tStart = 2_000_000;
  // Cannot start locked level 2 when unlocked level is 1 (no off-by-one skip!)
  await assert.rejects(
    economy.startLevelSession(db, u1, { level: 2 }, { nowMs: tStart }),
    /Cannot skip locked levels/,
  );
  const sess1 = await economy.startLevelSession(db, u1, { level: 1 }, { nowMs: tStart + 1000 });
  assert.equal(sess1.maxMoves, 18);

  // Too fast win (<3s) is rejected
  await assert.rejects(
    economy.recordLevelResult(db, u1, { level: 1, won: true, movesLeft: 10, sessionId: sess1.sessionId, requestId: 'req_lvl_fast' }, { nowMs: tStart + 1500, skipRateLimit: true }),
    /too quickly/,
  );

  // Forged movesLeft > maxMoves (e.g. 50 > 18) is rejected
  await assert.rejects(
    economy.recordLevelResult(db, u1, { level: 1, won: true, movesLeft: 50, sessionId: sess1.sessionId, requestId: 'req_lvl_badmoves' }, { nowMs: tStart + 10_000, skipRateLimit: true }),
    /Invalid movesLeft/,
  );

  // Valid win settles session once
  const lw1 = await economy.recordLevelResult(db, u1, { level: 1, won: true, stars: 1, movesLeft: 10, sessionId: sess1.sessionId, requestId: 'req_lvl_1' }, { nowMs: tStart + 10_000 });
  assert.equal(lw1.wallet.level, 2);
  assert.equal(lw1.stars, 3); // server computed 3 stars from 10/18 >= 0.3
  assert.equal(lw1.wallet.stars, 3);
  assert.equal(lw1.wallet.coins, 1325 + 50 + 50);

  // Same requestId is idempotently deduplicated without extra reward
  const lw1Dup = await economy.recordLevelResult(db, u1, { level: 1, won: true, stars: 3, movesLeft: 10, sessionId: sess1.sessionId, requestId: 'req_lvl_1' }, { nowMs: tStart + 11_000 });
  assert.equal(lw1Dup.deduplicated, true);
  assert.equal(lw1Dup.wallet.coins, 1425);

  // New requestId reusing same sessionId MUST fail (single settlement!)
  await assert.rejects(
    economy.recordLevelResult(db, u1, { level: 1, won: true, movesLeft: 10, sessionId: sess1.sessionId, requestId: 'req_lvl_replay' }, { nowMs: tStart + 15_000 }),
    /already settled/,
  );

  // Another player cannot settle u1's session
  const u2 = authOf('user_2');
  await economy.initPlayerProfile(db, u2, { name: 'Other' });
  const sessU1 = await economy.startLevelSession(db, u1, { level: 2 }, { nowMs: tStart + 20_000 });
  await assert.rejects(
    economy.recordLevelResult(db, u2, { level: 1, won: true, movesLeft: 5, sessionId: sessU1.sessionId, requestId: 'req_steal_1' }, { nowMs: tStart + 30_000 }),
    /does not belong/,
  );
});

test('حدود معدل الطلبات (Rate Limiting) تمنع الإغراق', async () => {
  const db = createMockDb();
  const u1 = authOf('rate_user');
  await economy.initPlayerProfile(db, u1, { name: 'Spammer' });

  // Minimum interval guard on chat (700ms)
  await chat.sendChatMessage(db, u1, { channel: 'global', text: 'first' }, { nowMs: 5_000_000 });
  await assert.rejects(
    chat.sendChatMessage(db, u1, { channel: 'global', text: 'too fast' }, { nowMs: 5_000_200 }),
    /Rate limit/,
  );

  // Window count cap on gem orders (max 5 per 10 min)
  for (let i = 0; i < 5; i++) {
    await orders.createGemOrder(db, u1, { packId: 'gems-1000', phone: '+966501234567', requestId: `rl_ord_${i}` }, { nowMs: 6_000_000 + i * 5000 });
  }
  await assert.rejects(
    orders.createGemOrder(db, u1, { packId: 'gems-1000', phone: '+966501234567', requestId: 'rl_ord_6' }, { nowMs: 6_030_000 }),
    /Rate limit/,
  );
});

test('طلبات شحن الجواهر: إنشاء بالهاتف + موافقة المشرف فقط + منع الموافقة المكررة', async () => {
  const db = createMockDb();
  const buyer = authOf('buyer_1');
  const adminUnverified = authOf('admin_1', { verified: false });
  const adminVerified = authOf('admin_1', { verified: true });

  await economy.initPlayerProfile(db, buyer, { name: 'Buyer' });
  await economy.initPlayerProfile(db, adminVerified, { name: 'Admin' });
  await db.doc('admins/admin_1').set({ role: 'admin' });

  const ord = await orders.createGemOrder(db, buyer, {
    packId: 'gems-2500',
    phone: '+966 501234567',
    requestId: 'ord_req_1',
  });
  assert.equal(ord.gems, 2500);
  assert.equal(ord.status, 'pending');
  assert.equal(ord.phone, '+966501234567');

  // Duplicate order requestId returns same orderId without creating a second order
  const ordDup = await orders.createGemOrder(db, buyer, {
    packId: 'gems-2500',
    phone: '+966 501234567',
    requestId: 'ord_req_1',
  });
  assert.equal(ordDup.deduplicated, true);
  assert.equal(ordDup.orderId, ord.orderId);

  // Non-admin cannot approve
  await assert.rejects(
    orders.reviewGemOrder(db, buyer, { orderId: ord.orderId, decision: 'approved', requestId: 'rev_req_1' }),
    /Admin privileges required/,
  );

  // Unverified email admin cannot approve
  await assert.rejects(
    orders.reviewGemOrder(db, adminUnverified, { orderId: ord.orderId, decision: 'approved', requestId: 'rev_req_2' }),
    /Verified email required/,
  );

  // Verified admin approves
  const rev = await orders.reviewGemOrder(db, adminVerified, {
    orderId: ord.orderId,
    decision: 'approved',
    requestId: 'rev_req_3',
  });
  assert.equal(rev.gemsCredited, 2500);
  assert.equal(rev.newGemsBalance, 2550);

  // Different requestId cannot approve an already approved order again
  await assert.rejects(
    orders.reviewGemOrder(db, adminVerified, { orderId: ord.orderId, decision: 'approved', requestId: 'rev_req_4' }),
    /already approved/,
  );
});

test('الأصدقاء والحظر والكلان والدردشة والبلاغات والحظر الإداري', async () => {
  const db = createMockDb();
  const a = authOf('user_a');
  const b = authOf('user_b');
  const c = authOf('user_c');
  const admin = authOf('admin_u');

  await economy.initPlayerProfile(db, a, { name: 'Alpha' });
  await economy.initPlayerProfile(db, b, { name: 'Beta' });
  await economy.initPlayerProfile(db, c, { name: 'Gamma' });
  await economy.initPlayerProfile(db, admin, { name: 'Mod' });
  await db.doc('admins/admin_u').set({ role: 'admin' });

  // Friend request -> accept -> private DM works
  const fr = await social.sendFriendRequest(db, a, { targetUid: 'user_b' });
  await social.respondFriendRequest(db, b, { requestId: fr.requestId, action: 'accept' });
  assert.equal((await db.doc('users/user_a/friends/user_b').get()).exists, true);
  assert.equal((await db.doc('users/user_b/friends/user_a').get()).exists, true);

  const dmOk = await chat.sendChatMessage(db, a, { channel: 'dm', targetId: 'user_b', text: 'مرحبا' }, { skipRateLimit: true });
  assert.equal(dmOk.ok, true);

  // Block removes friendship and prevents DMs & friend requests
  await social.blockUser(db, b, { targetUid: 'user_a', reason: 'spam' });
  assert.equal((await db.doc('users/user_a/friends/user_b').get()).exists, false);
  await assert.rejects(
    chat.sendChatMessage(db, a, { channel: 'dm', targetId: 'user_b', text: 'hello' }, { skipRateLimit: true }),
    /blocked/,
  );
  await assert.rejects(
    social.sendFriendRequest(db, a, { targetUid: 'user_b' }, { skipRateLimit: true }),
    /blocked/,
  );

  // Clan creation, join, chat restriction, help request
  const clan = await clans.createClan(db, a, { name: 'FROST' });
  await clans.joinClan(db, b, { clanId: clan.clanId });
  await assert.rejects(
    chat.sendChatMessage(db, c, { channel: 'clan', targetId: clan.clanId, text: 'intruder' }, { skipRateLimit: true }),
    /Not a member/,
  );
  const clanMsg = await chat.sendChatMessage(db, b, { channel: 'clan', text: 'هيا نلعب' }, { skipRateLimit: true });
  assert.equal(clanMsg.ok, true);

  // Clan life help: cannot help self, B helps A
  await db.doc('users/user_a').update({ lives: 3 });
  const help = await clans.requestClanHelp(db, a);
  await assert.rejects(clans.sendClanHelp(db, a, { clanId: clan.clanId, helpId: help.helpId }), /Cannot help yourself/);
  await clans.sendClanHelp(db, b, { clanId: clan.clanId, helpId: help.helpId });
  assert.equal((await db.doc('users/user_a').get()).data().lives, 4);
  await assert.rejects(clans.sendClanHelp(db, b, { clanId: clan.clanId, helpId: help.helpId }), /Already helped/);

  // Moderation: report + admin ban blocks chat & economy
  const rep = await moderation.submitReport(db, b, { targetUid: 'user_c', context: 'chat', reason: 'إساءة' }, { skipRateLimit: true });
  assert.equal(rep.ok, true);
  await moderation.banPlayer(db, admin, { targetUid: 'user_c', reason: 'abuse', hours: 24 });
  await assert.rejects(chat.sendChatMessage(db, c, { channel: 'global', text: 'hi' }, { skipRateLimit: true }), /banned/);
});

test('أدوات التحقق في العميل وبناء رابط واتساب اليدوي', () => {
  assert.equal(validators.normalizePhone('+966 50-123-4567'), '+966501234567');
  assert.equal(validators.normalizePhone('123'), null);
  assert.equal(validators.dmThreadId('uid_b', 'uid_a'), 'uid_a_uid_b');
  assert.equal(validators.validateReportReason('ab'), null);
  assert.equal(validators.validateReportReason('  مشكلة شحن  '), 'مشكلة شحن');
  const reqId = validators.newRequestId('ord');
  assert.equal(reqId.startsWith('ord_'), true);
  assert.equal(reqId.length >= 10, true);
  const url = validators.buildWhatsAppUrl('+966 50-000-1111', {
    orderId: 'ORD123',
    packId: 'gems-2500',
    gems: 250,
    usd: 2.25,
    phone: '+966501234567',
    playerName: 'Hero',
  });
  assert.equal(url.startsWith('https://wa.me/966500001111?text='), true);
  assert.equal(decodeURIComponent(url).includes('ORD123'), true);
  assert.equal(decodeURIComponent(url).includes('+966501234567'), true);
});

test('clan settings are leader-only; closed/min-level joins blocked and leadership transferred atomically',async()=>{
 const db=createMockDb(),leader=authOf('clan_leader'),member=authOf('clan_member'),outsider=authOf('clan_outsider');
 for(const auth of [leader,member,outsider])await economy.initPlayerProfile(db,auth,{name:auth.uid});
 await assert.rejects(clans.createClan(db,leader,{name:'ab'}),/Invalid clan settings/);
 const made=await clans.createClan(db,leader,{name:'Ice Palace',description:'Original',badge:2,minLevel:1,isOpen:true});
 const clanId=made.clanId;
 await clans.joinClan(db,member,{clanId});
 await assert.rejects(clans.updateClanSettings(db,member,{clanId,name:'Stolen'}),/Only clan leader/);
 await clans.updateClanSettings(db,leader,{clanId,name:'Royal Ice',description:'New description',badge:4,minLevel:10,isOpen:false});
 const changed=(await db.doc(`clans/${clanId}`).get()).data();assert.equal(changed.badge,4);assert.equal(changed.description,'New description');
 await assert.rejects(clans.joinClan(db,outsider,{clanId}),/closed/);
 await clans.updateClanSettings(db,leader,{clanId,name:'Royal Ice',badge:4,minLevel:10,isOpen:true});
 await assert.rejects(clans.joinClan(db,outsider,{clanId}),/Required level/);
 await assert.rejects(clans.leaveClan(db,leader),/Transfer leadership/);
 await assert.rejects(clans.transferClanLeadership(db,member,{clanId,targetUid:leader.uid}),/Only clan leader/);
 await assert.rejects(clans.transferClanLeadership(db,leader,{clanId,targetUid:outsider.uid}),/Target member/);
 await clans.transferClanLeadership(db,leader,{clanId,targetUid:member.uid});
 assert.equal((await db.doc(`clans/${clanId}`).get()).data().ownerUid,member.uid);
 assert.equal((await db.doc(`users/${member.uid}`).get()).data().clanRole,'leader');
 assert.equal((await db.doc(`users/${leader.uid}`).get()).data().clanRole,'co');
 await assert.rejects(clans.updateClanSettings(db,leader,{clanId,name:'Old leader'}),/Only clan leader/);
 await clans.leaveClan(db,leader);
 assert.equal((await db.doc(`clans/${clanId}`).get()).data().memberCount,1);
});

test('closed clan join requests require officer review and cannot grant membership twice',async()=>{
 const db=createMockDb(),leader=authOf('req_leader'),applicant=authOf('req_player'),other=authOf('req_other');
 for(const auth of [leader,applicant,other])await economy.initPlayerProfile(db,auth,{name:auth.uid});
 const {clanId}=await clans.createClan(db,leader,{name:'Requests',isOpen:false});
 await clans.requestClanJoin(db,applicant,{clanId});await clans.requestClanJoin(db,applicant,{clanId});
 assert.equal((await db.doc(`clans/${clanId}`).get()).data().memberCount,1);
 await assert.rejects(clans.reviewClanJoin(db,other,{clanId,targetUid:applicant.uid,decision:'accepted'}),/Leader or co-leader/);
 await clans.reviewClanJoin(db,leader,{clanId,targetUid:applicant.uid,decision:'accepted'});
 const duplicate=await clans.reviewClanJoin(db,leader,{clanId,targetUid:applicant.uid,decision:'accepted'});
 assert.equal(duplicate.deduplicated,true);assert.equal((await db.doc(`clans/${clanId}`).get()).data().memberCount,2);
 assert.equal((await db.doc(`users/${applicant.uid}`).get()).data().clanId,clanId);
 await clans.requestClanJoin(db,other,{clanId});
 await clans.reviewClanJoin(db,leader,{clanId,targetUid:other.uid,decision:'rejected'});
 assert.equal((await db.doc(`users/${other.uid}`).get()).data().clanId,'');
 await assert.rejects(clans.reviewClanJoin(db,leader,{clanId,targetUid:other.uid,decision:'accepted'}),/already reviewed/);
});
