// Retain source/history in Git while keeping retired media out of production.
// Active music lives under assets/audio, not in the duplicate repository root.
export const WEB_ROOT_FILES=Object.freeze(['index.html','manifest.webmanifest']);
export const RETIRED_WEB_ASSETS=Object.freeze([
 ...['lion','hexagon','diamond','pearl','crown'].map(id=>`assets/gameplay/${id}.webp`), // replaced reference-derived ordinary pieces
 'assets/hud_elements/king.webp', // removed from the last loading-screen reference
 'assets/cards', // delivered through the existing 72-card resource gate
 'assets/audio/alternatives', // retired audition-only cue set, outside runtime graph
 'assets/audio/victory', // unapproved trumpet and previous audition, never active
 'assets/audio/designed', // retired synthesized experiments
 'assets/icy_castle_snowstorm.mp4', // icy video scene is not in the sunny runtime graph
]);
export function excludedWebPath(relative){return RETIRED_WEB_ASSETS.some(prefix=>relative===prefix||relative.startsWith(prefix+'/'));}
