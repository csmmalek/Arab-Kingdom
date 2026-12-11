import crypto from 'node:crypto';
import { HttpsError } from 'firebase-functions/v2/https';
import {
  GAME_DEFAULTS,
  COIN_PACKS,
  BOOSTER_PRICES,
  BUNDLE_BOOSTERS,
  BUNDLE_PRICE,
  FRAME_MAP,
  WHEEL_FREE_MS,
  WHEEL_EXTRA_COST,
  WHEEL_FULL_LIVES_COINS,
  WHEEL_PRIZES,
  CHESTS,
  LEVEL_SESSION_TTL_MS,
  LEVEL_MIN_WIN_MS,
  getLevelMaxMoves,
  isValidId,
  pickWeighted,
  sanitizeName,
  computeRegeneratedLives,
} from './catalog.js';
import {
  requireAuth,
  requireRequestId,
  runIdempotentTx,
  enforceRateLimit,
  makeTxRecord,
  serverTimestamp,
  assertNotBanned,
} from './db.js';

function randomFloat() {
  return crypto.randomInt(0, 1_000_000_000) / 1_000_000_000;
}

function walletView(user) {
  return {
    coins: user.coins,
    gems: user.gems,
    lives: user.lives,
    lifeAt: user.lifeAt || 0,
    stars: user.stars,
    level: user.level,
    boosters: user.boosters,
    helpers: user.helpers,
    frames: user.frames,
    frame: user.frame,
    lastWheelAt: user.lastWheelAt || 0,
    wheelSpins: user.wheelSpins || 0,
    lastDailyGiftDay: user.lastDailyGiftDay || '',
  };
}

export async function initPlayerProfile(db, auth, data = {}) {
  const uid = requireAuth(auth);
  const userRef = db.doc(`users/${uid}`);
  const privateRef = db.doc(`users/${uid}/private/info`);
  const isAnonymous = auth.token?.firebase?.sign_in_provider === 'anonymous';
  const email = typeof auth.token?.email === 'string' ? auth.token.email.slice(0, 160) : '';

  const profile = await db.runTransaction(async (tx) => {
    const snap = await tx.get(userRef);
    if (snap.exists) {
      const existing = snap.data();
      const regen = computeRegeneratedLives(existing);
      const patch = {};
      if (regen.lives !== existing.lives || regen.lifeAt !== existing.lifeAt) {
        patch.lives = regen.lives;
        patch.lifeAt = regen.lifeAt;
      }
      if (existing.isAnonymous !== isAnonymous) {
        patch.isAnonymous = isAnonymous;
      }
      if (Object.keys(patch).length) {
        patch.updatedAt = serverTimestamp();
        tx.update(userRef, patch);
      }
      tx.set(
        privateRef,
        {
          uid,
          email,
          isAnonymous,
          updatedAt: serverTimestamp(),
        },
        { merge: true },
      );
      return { ...existing, ...patch };
    }

    const name = sanitizeName(data?.name || auth.token?.name, 'Player');
    const avatarRaw = Number(data?.avatar);
    const avatar = Number.isInteger(avatarRaw) && avatarRaw >= 0 && avatarRaw <= 20 ? avatarRaw : 3;

    const fresh = {
      uid,
      name,
      avatar,
      frame: '',
      frames: [],
      level: 1,
      stars: 0,
      coins: GAME_DEFAULTS.startCoins,
      gems: GAME_DEFAULTS.startGems,
      lives: GAME_DEFAULTS.maxLives,
      lifeAt: 0,
      boosters: { ...GAME_DEFAULTS.startBoosters },
      helpers: { ...GAME_DEFAULTS.startHelpers },
      helped: 0,
      clanId: '',
      clanRole: '',
      lastWheelAt: 0,
      wheelSpins: 0,
      lastDailyGiftDay: '',
      banned: false,
      banReason: '',
      banUntil: 0,
      isAnonymous,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    tx.set(userRef, fresh);
    tx.set(privateRef, {
      uid,
      email,
      phone: '',
      isAnonymous,
      updatedAt: serverTimestamp(),
    });
    return fresh;
  });

  assertNotBanned(profile);
  return { profile };
}

export async function buyCoinPack(db, auth, data = {}) {
  const uid = requireAuth(auth);
  const requestId = requireRequestId(data);
  const idx = Number(data.packIndex);
  const pack = Number.isInteger(idx) ? COIN_PACKS[idx] : COIN_PACKS.find((p) => p.id === data.packId);
  if (!pack) {
    throw new HttpsError('invalid-argument', 'Invalid coin pack.');
  }

  return runIdempotentTx(db, uid, 'buyCoinPack', requestId, async ({ tx, userRef, user }) => {
    if ((user.gems || 0) < pack.gems) {
      throw new HttpsError('failed-precondition', 'Not enough gems.');
    }
    const nextGems = user.gems - pack.gems;
    const nextCoins = user.coins + pack.coins;
    const updated = { ...user, gems: nextGems, coins: nextCoins };
    tx.update(userRef, { gems: nextGems, coins: nextCoins, updatedAt: serverTimestamp() });
    const txRef = db.collection('transactions').doc();
    tx.set(
      txRef,
      makeTxRecord({
        uid,
        type: 'coin_pack',
        deltaCoins: pack.coins,
        deltaGems: -pack.gems,
        refId: pack.id,
        requestId,
        summary: `Bought ${pack.coins} coins for ${pack.gems} gems`,
      }),
    );
    return { response: { ok: true, pack, wallet: walletView(updated) } };
  });
}

export async function buyBooster(db, auth, data = {}) {
  const uid = requireAuth(auth);
  const requestId = requireRequestId(data);
  const isBundle = data.bundle === true;
  const key = String(data.boosterKey || '');

  if (!isBundle && !(key in BOOSTER_PRICES)) {
    throw new HttpsError('invalid-argument', 'Invalid booster key.');
  }

  return runIdempotentTx(db, uid, 'buyBooster', requestId, async ({ tx, userRef, user }) => {
    const cost = isBundle ? BUNDLE_PRICE : BOOSTER_PRICES[key];
    if ((user.coins || 0) < cost) {
      throw new HttpsError('failed-precondition', 'Not enough coins.');
    }

    const nextCoins = user.coins - cost;
    const boosters = { ...(user.boosters || GAME_DEFAULTS.startBoosters) };
    let lives = user.lives;
    let lifeAt = user.lifeAt || 0;

    if (isBundle) {
      for (const b of BUNDLE_BOOSTERS) {
        boosters[b] = (boosters[b] || 0) + 1;
      }
    } else if (key === 'lives') {
      lives = GAME_DEFAULTS.maxLives;
      lifeAt = 0;
    } else {
      boosters[key] = (boosters[key] || 0) + 1;
    }

    const updated = { ...user, coins: nextCoins, boosters, lives, lifeAt };
    tx.update(userRef, { coins: nextCoins, boosters, lives, lifeAt, updatedAt: serverTimestamp() });

    const txRef = db.collection('transactions').doc();
    tx.set(
      txRef,
      makeTxRecord({
        uid,
        type: isBundle ? 'booster_bundle' : key === 'lives' ? 'refill_lives' : 'booster',
        deltaCoins: -cost,
        deltaGems: 0,
        refId: isBundle ? 'bundle' : key,
        requestId,
        summary: `Purchased ${isBundle ? 'booster bundle' : key} for ${cost} coins`,
      }),
    );

    return { response: { ok: true, cost, wallet: walletView(updated) } };
  });
}

export async function buyFrame(db, auth, data = {}) {
  const uid = requireAuth(auth);
  const requestId = requireRequestId(data);
  const frameId = String(data.frameId || '');
  const frame = FRAME_MAP[frameId];
  if (!frame) {
    throw new HttpsError('invalid-argument', 'Invalid frame ID.');
  }

  return runIdempotentTx(db, uid, 'buyFrame', requestId, async ({ tx, userRef, user }) => {
    const owned = Array.isArray(user.frames) ? [...user.frames] : [];
    if (owned.includes(frameId)) {
      throw new HttpsError('already-exists', 'Frame already owned.');
    }
    if ((user.gems || 0) < frame.gems) {
      throw new HttpsError('failed-precondition', 'Not enough gems.');
    }
    const nextGems = user.gems - frame.gems;
    owned.push(frameId);
    const updated = { ...user, gems: nextGems, frames: owned, frame: frameId };
    tx.update(userRef, {
      gems: nextGems,
      frames: owned,
      frame: frameId,
      updatedAt: serverTimestamp(),
    });
    const txRef = db.collection('transactions').doc();
    tx.set(
      txRef,
      makeTxRecord({
        uid,
        type: 'frame',
        deltaCoins: 0,
        deltaGems: -frame.gems,
        refId: frameId,
        requestId,
        summary: `Purchased frame ${frameId} for ${frame.gems} gems`,
      }),
    );
    return { response: { ok: true, frameId, wallet: walletView(updated) } };
  });
}

export async function spinWheel(db, auth, data = {}, { nowMs = Date.now(), rand = randomFloat } = {}) {
  const uid = requireAuth(auth);
  const requestId = requireRequestId(data);
  const wantPaid = data.paid === true;

  return runIdempotentTx(db, uid, 'spinWheel', requestId, async ({ tx, userRef, user }) => {
    const lastWheelAt = Number(user.lastWheelAt || 0);
    const freeReady = lastWheelAt === 0 || nowMs - lastWheelAt >= WHEEL_FREE_MS;

    if (!freeReady && !wantPaid) {
      throw new HttpsError('failed-precondition', 'Free spin is on cooldown.');
    }

    const paid = !freeReady;
    let nextGems = user.gems || 0;
    let nextCoins = user.coins || 0;
    let nextLives = computeRegeneratedLives(user, nowMs).lives;
    let nextLifeAt = nextLives >= GAME_DEFAULTS.maxLives ? 0 : user.lifeAt || 0;
    const boosters = { ...(user.boosters || GAME_DEFAULTS.startBoosters) };

    if (paid) {
      if (nextGems < WHEEL_EXTRA_COST) {
        throw new HttpsError('failed-precondition', 'Not enough gems for extra spin.');
      }
      nextGems -= WHEEL_EXTRA_COST;
    }

    const prize = pickWeighted(WHEEL_PRIZES, rand());
    const prizeIndex = WHEEL_PRIZES.indexOf(prize);
    const gain = { coins: 0, gems: 0, booster: null, lives: 0 };

    if (prize.type === 'coins') {
      gain.coins = prize.amount;
      nextCoins += prize.amount;
    } else if (prize.type === 'gems') {
      gain.gems = prize.amount;
      nextGems += prize.amount;
    } else if (prize.type === 'booster') {
      gain.booster = prize.booster;
      boosters[prize.booster] = (boosters[prize.booster] || 0) + 1;
    } else if (prize.type === 'lives') {
      const added = Math.min(prize.amount, Math.max(0, GAME_DEFAULTS.maxLives - nextLives));
      if (added === 0) {
        gain.coins = WHEEL_FULL_LIVES_COINS;
        nextCoins += WHEEL_FULL_LIVES_COINS;
      } else {
        gain.lives = added;
        nextLives += added;
        if (nextLives >= GAME_DEFAULTS.maxLives) nextLifeAt = 0;
      }
    }

    const nextLastWheelAt = paid ? lastWheelAt : nowMs;
    const nextSpins = (user.wheelSpins || 0) + 1;

    const updated = {
      ...user,
      coins: nextCoins,
      gems: nextGems,
      lives: nextLives,
      lifeAt: nextLifeAt,
      boosters,
      lastWheelAt: nextLastWheelAt,
      wheelSpins: nextSpins,
    };

    tx.update(userRef, {
      coins: nextCoins,
      gems: nextGems,
      lives: nextLives,
      lifeAt: nextLifeAt,
      boosters,
      lastWheelAt: nextLastWheelAt,
      wheelSpins: nextSpins,
      updatedAt: serverTimestamp(),
    });

    const txRef = db.collection('transactions').doc();
    tx.set(
      txRef,
      makeTxRecord({
        uid,
        type: paid ? 'wheel_paid' : 'wheel_free',
        deltaCoins: gain.coins,
        deltaGems: gain.gems - (paid ? WHEEL_EXTRA_COST : 0),
        refId: prize.id,
        requestId,
        summary: `Wheel spin (${paid ? 'paid' : 'free'}) won ${prize.id}`,
      }),
    );

    return {
      response: {
        ok: true,
        paid,
        prize,
        prizeIndex,
        gain,
        wallet: walletView(updated),
      },
    };
  });
}

export async function openChest(db, auth, data = {}, { nowMs = Date.now(), rand = randomFloat } = {}) {
  const uid = requireAuth(auth);
  const requestId = requireRequestId(data);
  const chestType = String(data.chestType || 'daily_gift');
  const chest = CHESTS[chestType];
  if (!chest) {
    throw new HttpsError('invalid-argument', 'Unknown chest type.');
  }

  return runIdempotentTx(db, uid, 'openChest', requestId, async ({ tx, userRef, user }) => {
    let nextCoins = user.coins || 0;
    let nextGems = user.gems || 0;
    let nextLives = computeRegeneratedLives(user, nowMs).lives;
    let nextLifeAt = nextLives >= GAME_DEFAULTS.maxLives ? 0 : user.lifeAt || 0;
    const boosters = { ...(user.boosters || GAME_DEFAULTS.startBoosters) };
    const helpers = { ...(user.helpers || GAME_DEFAULTS.startHelpers) };
    let nextDailyDay = user.lastDailyGiftDay || '';
    let reward = null;
    let deltaCoins = 0;
    let deltaGems = 0;

    if (chest.id === 'daily_gift') {
      const todayKey = new Date(nowMs).toISOString().slice(0, 10);
      if (nextDailyDay === todayKey) {
        throw new HttpsError('failed-precondition', 'Daily gift already claimed today.');
      }
      nextDailyDay = todayKey;
      deltaCoins = GAME_DEFAULTS.dailyGiftCoins;
      nextCoins += deltaCoins;
      reward = { id: 'daily_coins', type: 'coins', amount: deltaCoins };
    } else {
      if (chest.currency === 'coins') {
        if (nextCoins < chest.cost) throw new HttpsError('failed-precondition', 'Not enough coins.');
        nextCoins -= chest.cost;
        deltaCoins -= chest.cost;
      } else if (chest.currency === 'gems') {
        if (nextGems < chest.cost) throw new HttpsError('failed-precondition', 'Not enough gems.');
        nextGems -= chest.cost;
        deltaGems -= chest.cost;
      }
      reward = pickWeighted(chest.loot, rand());
      if (reward.type === 'coins') {
        nextCoins += reward.amount;
        deltaCoins += reward.amount;
      } else if (reward.type === 'gems') {
        nextGems += reward.amount;
        deltaGems += reward.amount;
      } else if (reward.type === 'booster') {
        boosters[reward.booster] = (boosters[reward.booster] || 0) + (reward.amount || 1);
      } else if (reward.type === 'helper') {
        helpers[reward.helper] = (helpers[reward.helper] || 0) + (reward.amount || 1);
      } else if (reward.type === 'lives') {
        nextLives = Math.min(GAME_DEFAULTS.maxLives, nextLives + reward.amount);
        if (nextLives >= GAME_DEFAULTS.maxLives) nextLifeAt = 0;
      }
    }

    const updated = {
      ...user,
      coins: nextCoins,
      gems: nextGems,
      lives: nextLives,
      lifeAt: nextLifeAt,
      boosters,
      helpers,
      lastDailyGiftDay: nextDailyDay,
    };

    tx.update(userRef, {
      coins: nextCoins,
      gems: nextGems,
      lives: nextLives,
      lifeAt: nextLifeAt,
      boosters,
      helpers,
      lastDailyGiftDay: nextDailyDay,
      updatedAt: serverTimestamp(),
    });

    const txRef = db.collection('transactions').doc();
    tx.set(
      txRef,
      makeTxRecord({
        uid,
        type: `chest_${chest.id}`,
        deltaCoins,
        deltaGems,
        refId: reward.id,
        requestId,
        summary: `Opened ${chest.id}: won ${reward.id}`,
      }),
    );

    return { response: { ok: true, chestId: chest.id, reward, wallet: walletView(updated) } };
  });
}

export async function startLevelSession(db, auth, data = {}, { nowMs = Date.now(), skipRateLimit = false } = {}) {
  const uid = requireAuth(auth);
  const levelNum = Math.trunc(Number(data.level));
  if (!Number.isInteger(levelNum) || levelNum < 1 || levelNum > 500) {
    throw new HttpsError('invalid-argument', 'Invalid level number.');
  }

  await enforceRateLimit(db, uid, 'startLevelSession', {
    windowMs: 60_000,
    maxCalls: 25,
    minIntervalMs: 500,
    nowMs,
    skipRateLimit,
  });

  const maxMoves = getLevelMaxMoves(levelNum);
  const expiresAtMs = nowMs + LEVEL_SESSION_TTL_MS;

  return db.runTransaction(async (tx) => {
    const userRef = db.doc(`users/${uid}`);
    const userSnap = await tx.get(userRef);
    if (!userSnap.exists) {
      throw new HttpsError('failed-precondition', 'Player profile not initialized.');
    }
    const user = userSnap.data();
    assertNotBanned(user, nowMs);

    const unlockedLevel = Math.max(1, Math.trunc(Number(user.level || 1)));
    if (levelNum > unlockedLevel) {
      throw new HttpsError('failed-precondition', 'Cannot skip locked levels.');
    }

    const sessionRef = db.collection('level_sessions').doc();
    tx.set(sessionRef, {
      uid,
      level: levelNum,
      maxMoves,
      status: 'active',
      won: null,
      stars: 0,
      movesLeft: 0,
      earnedCoins: 0,
      settledRequestId: '',
      createdAtMs: nowMs,
      expiresAtMs,
      settledAtMs: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    return {
      ok: true,
      sessionId: sessionRef.id,
      level: levelNum,
      maxMoves,
      expiresAtMs,
    };
  });
}

export async function recordLevelResult(
  db,
  auth,
  data = {},
  { nowMs = Date.now(), minDurationMs = LEVEL_MIN_WIN_MS, skipRateLimit = false } = {},
) {
  const uid = requireAuth(auth);
  const requestId = requireRequestId(data);
  const sessionId = String(data.sessionId || '');
  const levelNum = Math.trunc(Number(data.level));
  const won = data.won === true;

  if (!isValidId(sessionId)) {
    throw new HttpsError('invalid-argument', 'Valid level sessionId is required.');
  }
  if (!Number.isInteger(levelNum) || levelNum < 1 || levelNum > 500) {
    throw new HttpsError('invalid-argument', 'Invalid level number.');
  }

  return runIdempotentTx(
    db,
    uid,
    'recordLevelResult',
    requestId,
    async ({ tx, userRef, user }) => {
      const sessionRef = db.doc(`level_sessions/${sessionId}`);
      const sessionSnap = await tx.get(sessionRef);
      if (!sessionSnap.exists) {
        throw new HttpsError('not-found', 'Level session not found.');
      }
      const session = sessionSnap.data();
      if (session.uid !== uid) {
        throw new HttpsError('permission-denied', 'Level session does not belong to player.');
      }
      if (Number(session.level) !== levelNum) {
        throw new HttpsError('invalid-argument', 'Level session mismatch.');
      }
      if (session.status !== 'active') {
        throw new HttpsError('failed-precondition', 'Level session already settled.');
      }
      if (Number(session.expiresAtMs || 0) > 0 && nowMs > Number(session.expiresAtMs)) {
        throw new HttpsError('failed-precondition', 'Level session expired.');
      }

      const currentUnlocked = Math.max(1, Math.trunc(Number(user.level || 1)));
      if (levelNum > currentUnlocked) {
        throw new HttpsError('failed-precondition', 'Cannot skip locked levels.');
      }

      const maxMoves = Number(session.maxMoves || getLevelMaxMoves(levelNum));
      let movesLeft = 0;
      let stars = 0;
      if (won) {
        const createdAtMs = Number(session.createdAtMs || 0);
        if (createdAtMs > 0 && nowMs - createdAtMs < minDurationMs) {
          throw new HttpsError('failed-precondition', 'Level session completed too quickly.');
        }
        const rawMoves = Number(data.movesLeft ?? 0);
        movesLeft = Math.trunc(rawMoves);
        if (!Number.isFinite(rawMoves) || movesLeft < 0 || movesLeft > maxMoves) {
          throw new HttpsError('invalid-argument', 'Invalid movesLeft for level.');
        }
        stars = movesLeft >= maxMoves * 0.3 ? 3 : movesLeft >= maxMoves * 0.1 ? 2 : 1;
      }

      const regen = computeRegeneratedLives(user, nowMs);
      let nextLives = regen.lives;
      let nextLifeAt = regen.lifeAt;
      let nextCoins = user.coins || 0;
      let nextStars = user.stars || 0;
      let nextLevel = currentUnlocked;
      let earnedCoins = 0;

      if (won) {
        earnedCoins = GAME_DEFAULTS.winCoins + movesLeft * 5;
        nextCoins += earnedCoins;
        nextStars += stars;
        if (levelNum === nextLevel) {
          nextLevel = Math.min(500, nextLevel + 1);
        }
        nextLives = Math.min(GAME_DEFAULTS.maxLives, nextLives + 1);
        if (nextLives >= GAME_DEFAULTS.maxLives) nextLifeAt = 0;
      } else if (data.lostLife === true && nextLives > 0) {
        nextLives -= 1;
        if (!nextLifeAt) nextLifeAt = nowMs + GAME_DEFAULTS.lifeMinutes * 60000;
      }

      const updated = {
        ...user,
        coins: nextCoins,
        stars: nextStars,
        level: nextLevel,
        lives: nextLives,
        lifeAt: nextLifeAt,
      };

      tx.update(sessionRef, {
        status: 'settled',
        won,
        stars,
        movesLeft,
        earnedCoins,
        settledRequestId: requestId,
        settledAtMs: nowMs,
        updatedAt: serverTimestamp(),
      });

      tx.update(userRef, {
        coins: nextCoins,
        stars: nextStars,
        level: nextLevel,
        lives: nextLives,
        lifeAt: nextLifeAt,
        updatedAt: serverTimestamp(),
      });

      if (won) {
        const txRef = db.collection('transactions').doc();
        tx.set(
          txRef,
          makeTxRecord({
            uid,
            type: 'level_win',
            deltaCoins: earnedCoins,
            deltaGems: 0,
            refId: `level-${levelNum}`,
            requestId,
            summary: `Won level ${levelNum} (${stars} stars)`,
          }),
        );
      }

      return { response: { ok: true, sessionId, stars, earnedCoins, wallet: walletView(updated) } };
    },
    skipRateLimit
      ? null
      : {
          windowMs: 60_000,
          maxCalls: 20,
          minIntervalMs: 1500,
          nowMs,
        },
  );
}

export async function consumeInGameItem(db, auth, data = {}) {
  const uid = requireAuth(auth);
  const requestId = requireRequestId(data);
  const kind = String(data.kind || '');
  const itemKey = String(data.itemKey || '');

  if (!['booster', 'helper', 'life'].includes(kind)) {
    throw new HttpsError('invalid-argument', 'Invalid item kind.');
  }

  return runIdempotentTx(db, uid, 'consumeItem', requestId, async ({ tx, userRef, user }) => {
    const boosters = { ...(user.boosters || GAME_DEFAULTS.startBoosters) };
    const helpers = { ...(user.helpers || GAME_DEFAULTS.startHelpers) };
    const regen = computeRegeneratedLives(user);
    let lives = regen.lives;
    let lifeAt = regen.lifeAt;

    if (kind === 'booster') {
      if (!['hammer', 'arrow', 'cannon', 'shuffle'].includes(itemKey)) {
        throw new HttpsError('invalid-argument', 'Invalid booster key.');
      }
      if ((boosters[itemKey] || 0) < 1) {
        throw new HttpsError('failed-precondition', 'No booster available.');
      }
      boosters[itemKey] -= 1;
    } else if (kind === 'helper') {
      if (!['rocket', 'propeller', 'light'].includes(itemKey)) {
        throw new HttpsError('invalid-argument', 'Invalid helper key.');
      }
      if ((helpers[itemKey] || 0) < 1) {
        throw new HttpsError('failed-precondition', 'No helper available.');
      }
      helpers[itemKey] -= 1;
    } else if (kind === 'life') {
      if (lives < 1) {
        throw new HttpsError('failed-precondition', 'No lives left.');
      }
      lives -= 1;
      if (!lifeAt) lifeAt = Date.now() + GAME_DEFAULTS.lifeMinutes * 60000;
    }

    const updated = { ...user, boosters, helpers, lives, lifeAt };
    tx.update(userRef, { boosters, helpers, lives, lifeAt, updatedAt: serverTimestamp() });
    return { response: { ok: true, wallet: walletView(updated) } };
  });
}
