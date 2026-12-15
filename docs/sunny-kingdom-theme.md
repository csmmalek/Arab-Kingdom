# Sunny kingdom visual identity

The shared lobby scenery now uses the gameplay garden/castle artwork instead of the icy snowstorm video. A final, standalone stylesheet (`css/sunny-kingdom.css`) unifies shell colors, wooden controls, gold borders, green primary actions, currency frames, navigation, profiles, settings, shop, social screens, atlas panels and reward-opening surroundings. The old baked-in currency bars and dialog icicles are no longer displayed. The garden entrance uses an original leafy-tree SVG.

Scope: presentation only. Board physics, numeric counters, purchases, reward receipts, cloud authorization, obstacle damage stages and rarity/type colors are unchanged. Region map illustrations and collectible artwork keep their content-specific identities; this is not a redraw of every collectible or obstacle. The prior snowstorm source file remains in the repository for provenance, but shared scenery no longer creates or plays it.

Validation: 247 unit tests; home layout in Arabic/English at four mobile sizes; small-dialog bounds/scroll; sunny-theme audit across all five tabs and settings; gameplay falling-input audit; mocked Supabase transport regression. Screenshots inspected for home, shop and settings. No physical-device performance certification.
