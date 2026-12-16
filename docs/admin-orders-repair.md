# Administration order-list failure

The owner's administrator membership was valid. Probing the actual deployed RPC chain for player 1111111 found `adminState`, `adminCatalog` and `adminPlayers` succeeding, but `adminOrders` failing with PostgreSQL 42702: `column reference "o.*" is ambiguous`. The PL/pgSQL function has a row variable named `o` and also used `o` as its order-table alias.

Migration 018 replaces that SQL alias with `orders_row` and an explicit UID join inside the existing `ak_community_v3` implementation; authorization and balances are unchanged. Applied live. A read-only transactional probe then confirmed that all four administration reads succeed, without returning player/order contents to the documentation. No grants were broadened.

The UI previously caught any late section failure in the same catch as initial authorization, replacing all working controls with a generic error. Catalog and order sections now have separate failure boundaries and per-section retry controls. General settings and player management stay available if either section fails. A browser transport regression explicitly fails the order RPC and verifies that settings/search survive and retry does not reload the authorization/state request. Segmented settings buttons also have explicit non-image dimensions.

The provided Pinterest short link returned HTTP 403 in the available page-fetch tool. No video contents were viewed or inferred, and no claim of matching its animation is made. The original video attachment is needed to analyze its motion.
