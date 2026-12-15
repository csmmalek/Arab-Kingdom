// User reference stages include the terminal burst: N pictures = N-1 hits.
// Separate ruleset: legacy saved rounds and cloud receipts remain reproducible.
export const ROYAL_OBSTACLES={
 woodcrate:{stages:3,kind:'solid',material:'wood',from:3,ar:'الصندوق الخشبي',en:'Wooden Crate'},
 royalice:{stages:3,kind:'over',material:'ice',from:6,ar:'الجليد الملكي',en:'Royal Ice'},
 royalchain:{stages:3,kind:'over',dmg:'match',material:'metal',from:10,ar:'سلسلة القفل',en:'Chain Lock'},
 bush:{stages:3,kind:'solid',material:'leaf',from:14,ar:'العشب والشجيرات',en:'Grass and Bush'},
 colorbox:{stages:3,kind:'solid',material:'magic',from:18,ar:'صندوق الألوان',en:'Color Box',color:'lion'},
 royalsafe:{stages:3,kind:'solid',material:'metal',from:23,ar:'الخزنة الملكية',en:'Royal Safe'},
 honeypot:{stages:3,kind:'solid',material:'honey',from:28,ar:'جرة العسل',en:'Honey Pot'},
 royalegg:{stages:3,kind:'solid',material:'magic',from:33,ar:'البيضة الملكية',en:'Royal Egg'},
 icecube:{stages:2,kind:'over',material:'ice',from:38,ar:'مكعب الجليد',en:'Ice Cube'},
 bubble:{stages:2,kind:'over',dmg:'match',material:'glass',from:43,ar:'فقاعة الصابون',en:'Soap Bubble'},
 potion:{stages:3,kind:'solid',material:'glass',from:48,ar:'زجاجة الجرعة',en:'Potion Bottle'},
 cupboard:{stages:4,kind:'solid',material:'wood',from:54,ar:'خزانة الأطباق',en:'Cupboard'},
 piggy:{stages:4,kind:'solid',material:'glass',from:62,ar:'حصالة التاج',en:'Royal Piggy Bank'},
 mailbox:{stages:4,kind:'solid',material:'paper',from:70,ar:'صندوق البريد',en:'Mailbox'},
 vault:{stages:5,kind:'solid',material:'metal',from:82,ar:'الخزنة ذات الأقفال',en:'Locked Vault'},
 birdhouse:{stages:5,kind:'solid',material:'wood',from:96,ar:'بيت الطيور',en:'Birdhouse'},
 gargoyle:{stages:5,kind:'solid',material:'stone',from:112,ar:'التمثال الحجري',en:'Stone Gargoyle'},
 slime:{stages:2,kind:'over',material:'slime',from:128,ar:'الوحل البنفسجي',en:'Purple Slime'},
 beehive:{stages:6,kind:'solid',material:'honey',from:148,ar:'خلية النحل',en:'Beehive'},
 magichat:{stages:6,kind:'solid',material:'magic',from:172,ar:'القبعة السحرية',en:'Magic Hat'},
};
export function royalLayout(level){
 const n=level.id,all=Object.keys(ROYAL_OBSTACLES).filter(t=>ROYAL_OBSTACLES[t].from<=n);
 if(!all.length)return {...level,ruleset:2};
 const newest=all.at(-1),types=n-ROYAL_OBSTACLES[newest].from<4?[newest]:[all[(n*7)%all.length]];
 if(n>=24){const second=all[(n*11+3)%all.length];if(!types.includes(second))types.push(second);}
 if(n>=100){const third=all[(n*13+5)%all.length];if(!types.includes(third))types.push(third);}
 const occupied=new Set(level.voids.map(([r,c])=>r*8+c)),blockers=[],goals=[];
 for(const [t,type] of types.entries()){
  const def=ROYAL_OBSTACLES[type],count=def.stages>=5?3:def.stages===4?4:6;
  let placed=0;
  for(let j=0;j<48&&placed<count;j++){
   const i=16+((j*17+n*7+t*11)%48);if(occupied.has(i))continue;
   occupied.add(i);blockers.push({type,r:Math.floor(i/8),c:i%8});placed++;
  }
  goals.push({type,count:placed});
 }
 if(goals.length===1)goals.push({type:level.colors[n%level.colors.length],count:18});
 return {...level,ruleset:2,blockers,goals,keys:0};
}
