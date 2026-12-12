// Test harness imports public Admin SDK entrypoints exactly like production db.js.
export {initializeApp,deleteApp,getApps} from 'firebase-admin/app';
export {getFirestore} from 'firebase-admin/firestore';
