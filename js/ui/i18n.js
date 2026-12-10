import { db } from './store.js';
const D = {
  play: ['العب', 'PLAY'], level: ['المرحلة', 'LEVEL'], shop: ['المتجر', 'Shop'], home: ['الرئيسية', 'Home'], leaders: ['المتصدرون', 'Leaders'], clans: ['التحالفات', 'Clans'],
  settings: ['الإعدادات', 'Settings'], music: ['الموسيقى', 'Music'], sfx: ['المؤثرات', 'Sound FX'], vibration: ['الاهتزاز', 'Vibration'], notifications: ['الإشعارات', 'Notifications'],
  language: ['اللغة', 'Language'], support: ['الدعم والبلاغات', 'Support'], saveProgress: ['حفظ التقدم', 'Save progress'], account: ['تسجيل الدخول', 'Sign in'], logout: ['تسجيل الخروج', 'Sign out'],
  goals: ['الأهداف', 'GOALS'], moves: ['الحركات', 'MOVES'], hammer: ['مطرقة الجليد', 'Ice Hammer'], arrow: ['القوس الجليدي', 'Frost Arrow'], cannon: ['مدفع العاصفة', 'Blizzard Cannon'], shuffle: ['التبديل البلوري', 'Crystal Shuffle'],
  paused: ['إيقاف مؤقت', 'Paused'], resume: ['متابعة', 'Resume'], quit: ['خروج (يخصم قلباً)', 'Quit (costs a life)'], victory: ['انتصار!', 'Victory!'], outMoves: ['نفدت الحركات', 'Out of moves'],
  next: ['المرحلة التالية', 'Next level'], lobby: ['الرئيسية', 'Lobby'], giveUp: ['إنهاء', 'Give up'], more: ['+5 حركات', '+5 moves'], retry: ['إعادة', 'Retry'],
  myTeam: ['فريقي', 'My Team'], friends: ['الأصدقاء', 'Friends'], search: ['بحث', 'Search'], members: ['الأعضاء', 'Members'], score: ['النقاط', 'Score'], sendLife: ['أرسل قلباً', 'Send life'], sent: ['تم الإرسال', 'Sent'], helped: ['ساعد', 'Helped'],
  join: ['انضمام', 'Join'], joined: ['منضم', 'Joined'], add: ['إضافة', 'Add'], players: ['اللاعبون', 'Players'], teams: ['التحالفات', 'Teams'], stars: ['النجوم', 'Stars'],
  buy: ['شراء', 'Buy'], noCoins: ['العملات لا تكفي', 'Not enough coins'], noLives: ['لا توجد قلوب', 'No lives left'], bought: ['تم الشراء', 'Purchased'], lives: ['تعبئة القلوب', 'Refill lives'], bundle: ['حزمة المعززات الملكية', 'Royal booster bundle'],
  soon: ['قريباً', 'Coming soon'], coinPack: ['باقة عملات', 'Coin pack'], gift: ['الهدية اليومية', 'Daily gift'], claim: ['استلم', 'Claim'], claimed: ['استلمتها اليوم', 'Claimed today'], quests: ['المهام', 'Quests'],
  pickTarget: ['اختر خلية', 'Pick a cell'], name: ['الاسم', 'Name'], email: ['البريد', 'Email'], devKey: ['مفتاح المطور', 'Developer key'], ok: ['موافق', 'OK'], cancel: ['إلغاء', 'Cancel'], badKey: ['بيانات الدخول غير صحيحة', 'Wrong sign-in details'],
  signedIn: ['تم تسجيل الدخول', 'Signed in'], reason: ['سبب البلاغ', 'Report reason'], send: ['إرسال', 'Send'], saved: ['تقدمك محفوظ على هذا الجهاز', 'Progress is saved on this device'], banned: ['هذا الحساب محظور', 'This account is banned'], loading: ['جارٍ التحميل…', 'Loading…'], shuffled: ['أُعيد ترتيب اللوحة', 'Board reshuffled'], demo: ['بيانات تجريبية محلية', 'Local demo data'],
};
export const t = (k) => D[k]?.[db.settings.lang === 'en' ? 1 : 0] ?? k;
