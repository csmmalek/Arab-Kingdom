// Visual aliases only: never rename engine powers, tools or replay records.
export const BOOSTER_ART=Object.freeze({rocketH:'pieces-user-royal/rocket-row.png',rocketV:'pieces-user-royal/rocket-column.png',propeller:'pieces-user-royal/propeller.png',tnt:'pieces-user-royal/tnt.png',light:'pieces-user-royal/rainbow.png',hammer:'pieces-user-royal/hammer.png'});
const legacyNames=Object.freeze({'rocket-h':'rocketH','rocket-v':'rocketV',propeller:'propeller',barrel:'tnt',light:'light'});
export function boosterAsset(path){
 const board=/^new-boosters\/(rocket-h|rocket-v|propeller|barrel|light)\.(?:png|webp)$/.exec(path);
 if(board)return BOOSTER_ART[legacyNames[board[1]]];
 const tool=/^boosters\/(hammer|tnt|propeller)(?:\.(?:png|webp|svg))?$/.exec(path);
 return tool?BOOSTER_ART[tool[1]]:path;
}
