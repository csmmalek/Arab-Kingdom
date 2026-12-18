# Google native login dependencies

- `capacitor-google-bridge.js`: minified local ESM bundle of the native-only `registerPlugin('SocialLogin')` bridge from `@capacitor/core` 9.1.1, MIT; see CAPACITOR-LICENSE.txt. No browser OAuth implementation or ID token is embedded.
- Android CI installs `@capgo/capacitor-social-login` 9.0.2 (MPL-2.0); license in SOCIAL-LOGIN-LICENSE.txt. Unmodified plugin source: https://github.com/Cap-go/capacitor-social-login/tree/9.0.2 (npm package of the same name/version is the source used by the build). Source package: https://registry.npmjs.org/@capgo/capacitor-social-login/-/capacitor-social-login-9.0.2.tgz . The plugin does not require a Capgo account/subscription for this native login integration.
- Only Google provider enabled in capacitor.config.json. Firebase credentials continue to be validated by Firebase; Google profiles alone never create a local authenticated identity or a Supabase session.

Rebuild the bridge with esbuild 0.25.12:

```sh
npm install --prefix .arena/social --no-audit --no-fund @capgo/capacitor-social-login@9.0.2 @capacitor/core@9.1.1 esbuild@0.25.12
# .arena/social/bridge-entry.js:
# import {registerPlugin} from '@capacitor/core';
# export const SocialLogin=registerPlugin('SocialLogin');
.arena/social/node_modules/.bin/esbuild .arena/social/bridge-entry.js --bundle --format=esm --target=es2020 --minify --outfile=js/vendor/capacitor-google-bridge.js
```
