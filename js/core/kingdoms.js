// Presentation catalog only; the legacy frozen ID stays stable for guardian saves. No level-rule changes.
export const KINGDOMS = Object.freeze([
 {id:'frozen',ar:'مملكة الشمس',en:'Sun Kingdom',subtitleAr:'حدائق القصر وممرات الذهب',subtitleEn:'Palace gardens and golden pathways',from:1,to:100,sky:'#6bbbd4',haze:'#ffe5a6',land:'#498862',stone:'#f3d5a0',accent:'#ffe089'},
 {id:'desert',ar:'مملكة الرمال',en:'Desert Kingdom',subtitleAr:'قباب الواحة وطريق القوافل',subtitleEn:'Oasis domes and the caravan road',from:101,to:200,sky:'#643b58',haze:'#f1bb7b',land:'#b57c50',stone:'#e8c58c',accent:'#f6d57d'},
 {id:'forest',ar:'الغابة المسحورة',en:'Enchanted Forest',subtitleAr:'جسور الجذور وفوانيس الزمرد',subtitleEn:'Root bridges and emerald lanterns',from:201,to:300,sky:'#123e42',haze:'#87bda6',land:'#285448',stone:'#a3b9a0',accent:'#a9ecc0'},
 {id:'volcanic',ar:'مملكة البراكين',en:'Volcanic Kingdom',subtitleAr:'حصون البازلت ونهر الجمر',subtitleEn:'Basalt citadels and the ember river',from:301,to:400,sky:'#352c48',haze:'#df8f70',land:'#4e3d4b',stone:'#8d7f89',accent:'#ffb586'},
 {id:'dark',ar:'مملكة الظلال',en:'Dark Kingdom',subtitleAr:'أبراج القمر وبوابة النجوم',subtitleEn:'Moon towers and the star gate',from:401,to:500,sky:'#211e45',haze:'#9587bf',land:'#383758',stone:'#9e97b9',accent:'#d4bef4'},
]);
export function completedLevels(values) {
 return [...new Set((Array.isArray(values)?values:[]).filter(n=>Number.isInteger(n)&&n>=1&&n<=500))].sort((a,b)=>a-b);
}
export function campaignFrontier(values) {
 const won=new Set(completedLevels(values));
 for(let i=1;i<=500;i++)if(!won.has(i))return i;
 return 500;
}
export function kingdomForLevel(n) {return KINGDOMS.find(k=>n>=k.from&&n<=k.to)||KINGDOMS[0];}
export function kingdomProgress(kingdom,values) {
 const won=completedLevels(values),frontier=campaignFrontier(won);
 return {won:won.filter(n=>n>=kingdom.from&&n<=kingdom.to).length,total:kingdom.to-kingdom.from+1,unlocked:frontier>=kingdom.from,frontier};
}
