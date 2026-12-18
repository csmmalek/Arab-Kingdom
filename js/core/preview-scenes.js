// سيناريوهات قابلة للتنفيذ من محرك اللعبة الحقيقي، لا نتائج مرسومة مسبقًا.
import { Game } from './engine.js';
import { generateLevel } from './levels.js';
export const PREVIEW_HELPERS = [
  ['rocketH','صاروخ أفقي'], ['rocketV','صاروخ عمودي'], ['tnt','قنبلة'], ['propeller','مروحة'], ['light','كرة الضوء'],
];
const basic = ['rocketH','tnt','propeller','light'];
const label = key => PREVIEW_HELPERS.find(([k])=>k===key)[1];
export const PREVIEW_SCENES = [
  { id:'normal', name:'مطابقة عادية', group:'play', description:'بدّل قطعتين متجاورتين. كسر خفيف للمطابقة ثم سقوط وارتداد قصير.' },
  ...[['make-rocket','تكوين صاروخ من 4','rocketH'],['make-tnt','تكوين قنبلة من T أو L','tnt'],['make-propeller','تكوين مروحة من مربع','propeller'],['make-light','تكوين كرة ضوء من 5','light']].map(([id,name,creates])=>({id,name,creates,group:'play',description:'تبديل فعلي يكوّن المساعدة من المطابقة؛ شاهد تجمع القطع ثم ظهور المساعدة والسقوط.'})),
  ...PREVIEW_HELPERS.map(([key,name])=>({id:key,name,group:'single',specials:[key],description:key==='tnt'?'قنبلة واحدة: مساحة 5×5 ضمن حدود اللوحة، دون تنظيف اللوحة كلها.':key==='propeller'?'كسر الخلايا المجاورة، ثم إقلاع إلى هدف يختاره المحرك.':key==='light'?'كهرباء ملونة تحدد لونًا واحدًا، ثم تفريغ الأهداف معًا.':'رأسان باتجاهين؛ إصابة الخلايا متزامنة مع وصول الصاروخ.'})),
  ...basic.flatMap((a,i)=>basic.slice(i).map(b=>({id:`${a}+${b}`,name:`${label(a)} + ${label(b)}`,group:'combo',specials:[a,b],description:a==='light'&&b==='light'?'اندماج الكرتين، شحن مركزي ثم موجة ضوء تنظف كامل اللوحة.':a==='light'||b==='light'?'تحديد لون، تحويل قطعه إلى المساعدة الأخرى، ثم تفعيل المساعدات المتحوّلة.':a==='propeller'||b==='propeller'?(a===b?'ثلاث مراوح إلى أهداف مختلفة.':'المروحة تحمل تأثير المساعدة الأخرى إلى الهدف.'):(a==='tnt'&&b==='tnt'?'انفجار مركب أوسع من القنبلة الواحدة.':a==='tnt'||b==='tnt'?'ثلاثة صفوف وثلاثة أعمدة.':'صف وعمود متقاطعان.')}))),
];
export function createPreviewScene(id,seed=8317) {
  const scene=PREVIEW_SCENES.find(s=>s.id===id);if(!scene)throw new Error('UNKNOWN_SCENE');
  const level=generateLevel(1,{moves:40,goals:[{type:'lion',count:9999}],blockers:[],specials:[]});
  let game=new Game(level,seed),move=game.possibleMoves().find(([a,b])=>a!==b);
  if(scene.creates){
    const pattern=scene.creates==='rocketH'?[26,28,29]:scene.creates==='light'?[25,26,28,29]:scene.creates==='tnt'?[28,29,35,43]:[28,35,36];
    const donor=scene.creates==='tnt'?26:19;
    let found=false;
    for(let trial=0;trial<1000;trial++){
      const candidate=new Game(level,seed+trial);for(const i of [...pattern,donor])candidate.cells[i].piece.color='lion';candidate.cells[27].piece.color='diamond';
      if(candidate.findMatches().length)continue;
      candidate.swapPieces(donor,27);const matches=candidate.findMatches();const good=matches.some(g=>candidate.specialFor(g)===scene.creates);candidate.swapPieces(donor,27);
      if(good){game=candidate;move=[donor,27];found=true;break;}
    }
    if(!found)throw new Error('MATCH_SCENE_NOT_FOUND');
  }
  if(scene.specials){scene.specials.forEach((type,i)=>{game.cells[27+i].piece.special=type;});move=scene.specials.length===1?[27,27]:[27,28];}
  return {game,scene,move};
}
