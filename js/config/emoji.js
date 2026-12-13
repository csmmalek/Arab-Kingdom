// الإيموجي المفصولة من صورة اللاعب (35) — تُستخدم في الدردشة
const ALL_EMOJIS = [
  'cool_red', 'joy', 'cool_blue_sad', 'angry_green', 'king_glasses', 'shock', 'sleeping',
  'hearts_eyes', 'crying', 'devil', 'vomit', 'party', 'furious', 'headphones',
  'rich_king', 'hoodie', 'scarf', 'clown', 'tophat', 'ninja', 'kiss',
  'scream', 'cool_thumb', 'sob', 'angel', 'nose_pick', 'laugh_tears', 'money_eyes',
  'fork_knife', 'bomb', 'frozen', 'mindblown', 'cowboy', 'thinking', 'gamer',
];
// Keep old filenames valid for chat history; show only the friendlier existing art in the picker.
export const EMOJIS=ALL_EMOJIS.filter(name=>['joy','king_glasses','sleeping','hearts_eyes','party','headphones','scarf','tophat','kiss','cool_thumb','angel','laugh_tears','cowboy','thinking','gamer'].includes(name));
export const emojiArt = (name) => `assets/emoji/${name}.webp`;
