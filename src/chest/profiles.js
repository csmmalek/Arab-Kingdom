export const RARITIES=Object.freeze({
 COMMON:{color:'#ccd7e1',accent:'#91a5b8',particles:64,power:.7,label:['عادية','Common']},
 RARE:{color:'#58beff',accent:'#257fe7',particles:100,power:1,label:['نادرة','Rare']},
 EPIC:{color:'#ce80ff',accent:'#8b38d5',particles:140,power:1.3,label:['ملحمية','Epic']},
 LEGENDARY:{color:'#ffda76',accent:'#dd8d22',particles:180,power:1.7,label:['أسطورية','Legendary']},
 MYTHICAL:{color:'#79ffe3',accent:'#dcad48',particles:220,power:2,label:['خرافية','Mythical']},
});
export const CHEST_PROFILES=Object.freeze({
 wooden:{body:'#673d24',metal:'#ab8553',rarity:'COMMON',name:['الصندوق الخشبي','Wooden chest']},
 silver:{body:'#334d68',metal:'#d6e6ee',rarity:'RARE',name:['الصندوق الفضي','Silver chest']},
 crystal:{body:'#562d85',metal:'#d3a1fa',rarity:'EPIC',name:['صندوق الكريستال','Crystal chest']},
 golden:{body:'#733f1b',metal:'#ffcc59',rarity:'LEGENDARY',name:['الصندوق الذهبي الملكي','Royal golden chest']},
 dragon:{body:'#402536',metal:'#e5a441',rarity:'LEGENDARY',name:['صندوق التنين','Dragon chest']},
 arabian:{body:'#125552',metal:'#f1cb75',rarity:'MYTHICAL',name:['كنز المملكة العربية','Arabian treasure']},
});
export const productProfile=id=>({'chest:snow':'silver','chest:royal':'golden','chest:treasure':'arabian'}[id]||'wooden');
