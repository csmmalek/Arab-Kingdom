# Supabase browser SDK

`supabase.js` bundles the official `@supabase/supabase-js` version 2.89.0 and its npm dependencies into local ESM, using esbuild 0.25.12. The SDK is MIT licensed; see `supabase.LICENSE` and the retained legal comments in the bundle. No CDN needed on the player's device.

Rebuild in an ignored tooling directory:

```
npm install --prefix .arena/supabase @supabase/supabase-js@2.89.0 esbuild@0.25.12
printf "export {createClient} from '@supabase/supabase-js';\n" > .arena/supabase/entry.js
.arena/supabase/node_modules/.bin/esbuild .arena/supabase/entry.js --bundle --format=esm --platform=browser --minify --legal-comments=eof --outfile=js/vendor/supabase.js
```
