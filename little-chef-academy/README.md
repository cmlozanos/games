# Versión 2.0.0

Base infantil común: letra ligada local, aspecto público, ajustes con multiplicación, puntos locales de sesión y medición de viewport antiguo. Se conservan los retos de entrada/cada diez minutos y datos previos. Sin audio automático. Nueva apertura con conexión actualiza PWA.

# Little Chef Academy

Educational 3D browser game for children. The implementation uses English names for code, files, and data structures, while all player-facing text is localized in Spanish and English.

## Run Locally

```bash
make serve
```

Then open `http://localhost:7777`.

## Modes

- Words: collect letters in order.
- Numbers: collect the requested quantity.
- Colors: collect ingredients by color.

## Controls

- Keyboard: `W/A/S/D` or arrow keys.
- Touch: on-screen direction buttons.
- Audio: the listen button uses browser speech synthesis in the selected language.

## Rendering

The game uses a local copy of Three.js r160 (MIT license in `vendor/`). It builds the kitchen, chef, ingredients, lighting, shadows, particle effects, and UI labels procedurally. Pixel ratio is limited to one to reduce GPU memory on older tablets. WebGL remains necessary for this 3D game.

The educational gate is local/offline, on entry and every ten minutes. Gameplay,
pending round transitions and input pause while solving; manual pause is preserved.
Sound starts off. The home link returns to the games-only catalogue.
Chrome 95 uses `vh` layout fallbacks and a game-state class instead of CSS `:has()`.

Run `make check` for syntax and offline asset checks; the parent repository's
`make test` runs browser integration checks.

V2 mechanics corrections: required item on an inaccessible rear position moved to side corridor; completion updates final HUD before summary, pending summaries cancel on Home, and retry restores chef position/feedback/cooldown/pause label. `make test-playability` passes40native rounds/five modes using real key-input simulation, without teleport or forcing victory. It is a simulation/DOM proof, not a physical child's usability assessment.

### Touch and graphics regression (local)

Run from this directory with the catalogue's Playwright and Chromium installed:

- `make check`: syntax, assets, input cleanup and deterministic movement/cooldown at 10, 15, 20, 30 and 60 FPS, including bounded recovery and obstacle collision.
- `make test-playability`: the 40-round keyboard mechanics fixture described above.
- `make test-touch`: a loopback server and isolated Chromium profiles. Swipes to the last mission at 740×360, 800×480 and 768×1024; checks 44 CSS px hit targets, pause, taps, two fingers, ten holds with drift and restarts across five modes, cancellation, WebGL loss/restoration, unavailable WebGL and offline start with FamilyV2. The movement probe is appended only to the test response; offline uses the original files. Chromium touch emulation and SwiftShader exercise the running renderer, not a physical tablet or a hardware FPS benchmark.

### Kitchen graphics · refinement5

The Three.js r160 scene uses one painted, two-triangle floor with contact shadows generated from the collision boxes. Cabinet fronts and tile relief are painted once at startup. The chef uses indexed, vertex-coloured rigid parts with animated shoulders and hips. The three local WebP portraits show the same model and palettes. Collectibles use original canvas illustrations (`src/food.js`) or Playwrite ES for letters. A flat colour marker replaces each illuminated volume. No extra network service, WebGL 2 requirement or second renderer. Existing progress, challenges and controls remain local.

For comparison on Galaxy and Lenovo, use the same browser orientation, visible dimensions, recipe and route. Check entry, first and last missions, direction holds, simultaneous directions, pause, Home, retry, and offline reopening. Record frame intervals (median and p95) and touch response at the start and after ten minutes. The desktop render budget in `../tests/native-refinement.spec.cjs` is not a measurement of either tablet.
