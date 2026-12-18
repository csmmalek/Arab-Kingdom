import { onCall } from 'firebase-functions/v2/https';
import { getDb } from './src/db.js';
import * as economy from './src/economy.js';
import * as orders from './src/orders.js';
import * as social from './src/social.js';
import * as clans from './src/clans.js';
import * as chat from './src/chat.js';
import * as moderation from './src/moderation.js';

const opts = { region: 'europe-west2', cors: true };
const wrap = (fn) => onCall(opts, (req) => fn(getDb(), req.auth, req.data || {}));

export const initPlayerProfile = wrap(economy.initPlayerProfile);
export const buyCoinPack = wrap(economy.buyCoinPack);
export const buyBooster = wrap(economy.buyBooster);
export const buyFrame = wrap(economy.buyFrame);
export const spinWheel = wrap(economy.spinWheel);
export const openChest = wrap(economy.openChest);
export const startLevelSession = wrap(economy.startLevelSession);
export const recordLevelResult = wrap(economy.recordLevelResult);
export const consumeInGameItem = wrap(economy.consumeInGameItem);

export const createGemOrder = wrap(orders.createGemOrder);
export const reviewGemOrder = wrap(orders.reviewGemOrder);

export const sendFriendRequest = wrap(social.sendFriendRequest);
export const respondFriendRequest = wrap(social.respondFriendRequest);
export const removeFriend = wrap(social.removeFriend);
export const blockUser = wrap(social.blockUser);
export const unblockUser = wrap(social.unblockUser);

export const createClan = wrap(clans.createClan);
export const joinClan = wrap(clans.joinClan);
export const leaveClan = wrap(clans.leaveClan);
export const setClanMemberRole = wrap(clans.setClanMemberRole);
export const kickClanMember = wrap(clans.kickClanMember);
export const requestClanHelp = wrap(clans.requestClanHelp);
export const sendClanHelp = wrap(clans.sendClanHelp);

export const sendChatMessage = wrap(chat.sendChatMessage);

export const submitReport = wrap(moderation.submitReport);
export const resolveReport = wrap(moderation.resolveReport);
export const banPlayer = wrap(moderation.banPlayer);
export const unbanPlayer = wrap(moderation.unbanPlayer);
export const updatePublicConfig = wrap(moderation.updatePublicConfig);

export const updateClanSettings=wrap(clans.updateClanSettings);
export const transferClanLeadership=wrap(clans.transferClanLeadership);
export const requestClanJoin=wrap(clans.requestClanJoin);
export const reviewClanJoin=wrap(clans.reviewClanJoin);
