// روابط الأصوات الخارجية — عدّلها بحرية (mp3 أو ogg).
// الافتراضي من حزمة ion-sound (رخصة MIT) عبر jsDelivr. إن تعذّر التحميل يُشغَّل صوت مولّد بديل.
const CDN = 'https://cdn.jsdelivr.net/npm/ion-sound@3.0.7/sounds/';
export const SOUNDS = {
  click:  CDN + 'button_click.mp3',
  swap:   CDN + 'tap.mp3',
  match:  CDN + 'water_droplet.mp3',
  create: CDN + 'pop_cork.mp3',
  rocket: CDN + 'camera_flashing.mp3',
  blast:  CDN + 'door_bump.mp3',
  crack:  CDN + 'glass.mp3',
  win:    CDN + 'bell_ring.mp3',
  lose:   CDN + 'computer_error.mp3',
  // موسيقى خلفية محلية داخل المستودع (تعمل دون إنترنت).
  // ضع رابطاً خارجياً هنا إن أردت، أو اتركه فارغاً لتعطيل الموسيقى كلياً.
  music:  './Winter_season.mp3',
};
