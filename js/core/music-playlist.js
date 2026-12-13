// Shuffle bag: every track once before reshuffle, no immediate repeat at boundaries.
export function createMusicPlaylist(tracks,random=Math.random){
 const source=[...new Set(tracks)];let bag=[],last=null;
 return {next(){if(!source.length)return null;if(!bag.length){bag=[...source];for(let i=bag.length-1;i>0;i--){const j=Math.min(i,Math.max(0,Math.floor(random()*(i+1))));[bag[i],bag[j]]=[bag[j],bag[i]];}if(bag.length>1&&bag.at(-1)===last)[bag[0],bag[bag.length-1]]=[bag.at(-1),bag[0]];}last=bag.pop();return last;}};
}
