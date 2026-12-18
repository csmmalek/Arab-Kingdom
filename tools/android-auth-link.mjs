import fs from 'node:fs';
const file='android/app/src/main/AndroidManifest.xml';let xml=fs.readFileSync(file,'utf8');
if(!xml.includes('android:scheme="com.arabkingdom.game"'))xml=xml.replace('</activity>','<intent-filter><action android:name="android.intent.action.VIEW"/><category android:name="android.intent.category.DEFAULT"/><category android:name="android.intent.category.BROWSABLE"/><data android:scheme="com.arabkingdom.game" android:host="auth"/></intent-filter></activity>');
fs.writeFileSync(file,xml);
