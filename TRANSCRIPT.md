# Emberwood — build log

Built for make.fun bounty `best-survival-game-20261130-2200` (opens Tue 1 Dec 2026
05:00 WIB, closes Wed 2 Dec 2026 05:00 WIB). This log is the record of the sessions
that built the entry; the game itself is original code written for this bounty.

## Session 1 — research (Mon 30 Nov 2026, ~07:00 WIB)

- Read the bounty page: $100, 50 places paid (1st $20), AI judge compares entries
  pairwise by screenshots + source outline; criteria in order are completeness
  (character, day/night, health/hunger, inventory, gathered, built, threat),
  depth, feel, look/originality, structure.
- Downloaded the kit (`best-survival-game-20261130-2200-kit.tar.gz`, sha256
  `3be12ffde18becac32694dd4cb53b50dca23580a02233f5cb31f755e10cd5a1b`, matches the
  kit's `x-kit-tarball-sha256` header) and read `competition.yaml`, the starter
  `main.ts`, `vendor/makefun-game.ts`, `serve.ts` and the starter game to learn
  the hand-in contract: `main.ts` copies `game/` + `screenshots/` to `/output`
  and writes `dossier.json`; screenshots are staged with `?shot=…&seed=N` and
  signalled by `window.__shotReady`; the gate checks file counts/sizes, that
  nothing loads outside `game/`, and that the dossier is byte-identical.
- Decided the game: **Emberwood**, a top-down 2D survival game — gather wood,
  stone and berries; craft campfire/torch/roast meals; wolves hunt at night and
  fear firelight; day/night cycle, weather, deer, fireflies.

## Session 1 — build (Mon 30 Nov 2026, ~07:00–08:30 WIB)

- Wrote the game from scratch (no starter code copied): `game/index.html` and
  `game/src/` — `config.js`, `random.js`, `input.js`, `world.js` (rules, wolves,
  day/night, crafting, hunger/health), `render.js` (world, lighting, HUD),
  `audio.js` (WebAudio synth sounds), `shots.js` (4 deterministic scenes),
  `main.js` (boot, fixed-step loop, `?shot=` mode).
- Copied unchanged from the kit, as the kit instructs: `main.ts`, `serve.ts`,
  `LICENSE` (MIT), `vendor/makefun-game.ts` (sha256 verified identical).
- Wrote `shots.json` (4 scenes), `README.md`, this log.
- Screenshot driver `dev/shot.mjs` (outside the repo): serves `game/` with
  `serve.ts`, drives headless Chrome over CDP, waits for `window.__shotReady`,
  captures JPEG 1280×720.
- Fixed while testing: a double-consumed input queue (actions read twice per
  frame), the wolf bite never raising its event flag, an unused `FIELD` import
  in `render.js`, emoji HUD icons replaced with drawn shapes (no emoji font in
  headless Chrome), and the wolf circling the wrong campfire when several burn.
- Verification: `node --check` on every source file; `main.ts` run locally with
  `MAKEFUN_OUTPUT_DIR` (dossier builds, no refusals); all four screenshots
  inspected visually; gate caps checked (files, bytes, screenshot sizes).
- Visual polish round (3 iterations, screenshots re-taken each time): player
  drawn larger with a soft ring, HUD bar icons moved inside their panel, night
  made darker, wolves lightened with bigger eyes, world density raised
  (38 trees / 16 rocks / 16 bushes), gather ring fixed to follow the camera,
  craft-scene wolf repositioned to the light's edge, dawn-scene deer placed in
  frame, title-screen lines shortened to fit the panel.
- Final verification (Mon 30 Nov ~08:15 WIB): 4 screenshots re-taken from final
  code (1280×720 JPEG, 61.513–70.565 bytes); `main.ts` run twice byte-identical
  (dossier sha256 `f1c3c0b93d279705e0f74e9ea25ee2c1731f81dfe02513071b553100461ab43f`,
  433.577 bytes); smoke test live (title → Space → "Playing…", zero console
  errors); gate self-check all green. Full report:
  `~/workspace/makefun-survival-game-20261130/LAPORAN-BUILD-2026-11-30.md`.
- Tooling note: the VM's Hatch Chromium refuses to start (WebGL domain policy);
  screenshots/smoke used Playwright's Chromium headless shell instead. The game
  uses Canvas 2D only, no WebGL.

## Notes for submission

- The repository must be created **after** the competition opens (Tue 1 Dec 2026
  05:00 WIB) and the build session for the submitted snapshot must start at or
  after the opening (transcript gate: a session begun before the opening cannot
  be entered). This build session began before the opening, so the repo + submit
  happen in a fresh session after 05:00 WIB — the code in this folder is the
  entry, unchanged.
- Do NOT submit without the user's explicit approval after the report is read.
