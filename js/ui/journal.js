import {readJournal,recordJourney} from '../core/journal.js';
import {me,save} from './store.js';
export function journeyOwner(){save();return me().uid||me().id;}
const key=owner=>`arab-kingdom-journal-v1:${owner}`;
export function loadJournal(owner=journeyOwner()){
 try{return readJournal(JSON.parse(localStorage.getItem(key(owner))));}catch{return readJournal(null);}
}
export function saveJourneyResult(owner,result){
 try{localStorage.setItem(key(owner),JSON.stringify(recordJourney(loadJournal(owner),result)));return true;}catch{return false;}
}
