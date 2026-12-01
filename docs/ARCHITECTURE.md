# Architecture

The project is a static site: HTML entry points, CSS, and browser-native JavaScript ES modules. There is no bundler, framework, or dependency installation.

## Structure and responsibilities

- `index.html`: game selection home.
- `shared/js/home.js`: renders the home catalog and initializes saved shared preferences.
- `games/dress-princess/index.html`: game entry point and accessible page structure.
- `games/dress-princess/game.js`: session state, category-based outfit validation, rounds, reward unlock, and orchestration.
- `games/dress-princess/ui.js`: DOM rendering, item tray, layered outfit, pointer/keyboard interactions, and settings.
- `games/dress-princess/data.js`: categories, scenario requirements, tagged clothing items, and optional audio paths.
- `games/dress-princess/game.css`: game-specific layout, using shared tokens.
- `games/memory-pairs/themes.html`: theme selector with the shared selection header and Home-style tiles; links to a game board with the selected theme.
- `games/memory-pairs/themes.js`: renders theme choices from game data.
- `games/memory-pairs/index.html`: matching game page, board, and completion regions.
- `games/memory-pairs/game.js`: pure two-column board generation and match-state logic, independent of the DOM.
- `games/memory-pairs/session.js`: session-round orchestration and optional audio integration for the matching game.
- `games/memory-pairs/ui.js`: DOM rendering, drag-and-drop, and accessible selection-based matching.
- `games/memory-pairs/data.js`: five rounds of six pairs for each game theme, including related-picture and rhyming-word pairs.
- `games/memory-pairs/game.css`: matching-board styling built from shared design tokens.
- `games/memory-pairs/game.test.js`: native Node tests for the pure game logic.
- `games/jigsaw/`: jigsaw game; `themes.html` and `themes.js` select a theme and difficulty, `data.js` defines five local scenes per theme, `game.js` holds placement rules, and `session.js` handles the board and short sessions.
- `games/image-interpretation/`: image-to-text game; `themes.html` and `themes.js` render the theme chooser, `data.js` defines themes and their scenes, `game.js` provides pure rules, `session.js` resolves the selected theme and orchestrates settings and audio, and `ui.js` renders choices and completion.
- `games/emotions/`: emotion-recognition game; `levels.html` and `levels.js` render level choices, `content.json` stores level questions and answer options, `game.js` provides pure rules and content validation, `session.js` orchestrates the selected level and shared audio, and `ui.js` renders questions and completion.
- `games/put-in-order/`: sentence-order game; `levels.html` and `levels.js` render level choices, `content.json` stores sentence levels and ordered word tokens, `game.js` provides pure sentence rules and content validation, `session.js` orchestrates rounds and shared audio, and `ui.js` renders the image, numbered slots, shuffled word bank, and completion.
- `games/what-do-i-say/`: communication game; `index.html` is the single entry point, `content.json` stores situation questions, spoken options, and practice phrases, `game.js` provides pure round rules and content validation, `session.js` orchestrates shared audio, and `ui.js` renders the photo, question playback, options, practice phrase, and completion.
- `shared/css/tokens.css`: canonical design tokens.
- `shared/css/base.css`: document reset, local Nunito/Fredoka faces, and global typography/layout defaults.
- `shared/css/components.css`: reusable buttons (including the translucent footer navigation pills), cards, form controls and the shared selection pattern (`.selection-panel`, `.selection-header`, `.selection-grid`, `.selection-tile`) also used by the home menu.
- `shared/css/brand.css`: shared Lulu Games logo pill (`.brand-logo`) with a compact landscape variant (`.brand-logo--compact`) used by the home page, selection pages and game panels.
- `shared/css/home.css`: full-screen home backdrop and floating menu card.
- `shared/css/scene.css`: shared game backdrop, cream panels, per-tile hover treatment and the compact landscape logo placement.
- `shared/css/celebration.css`: decorative confetti for completed games, disabled by reduced-motion and saved animation preferences.
- `shared/js/settings.js`: validated shared settings API and defaults; games consume saved audio and round preferences. The home page has no general settings panel, so saved global preferences remain active but are not currently configurable there; Vestir a Princesa exposes its own settings form.
- `shared/js/storage.js`: guarded `localStorage` read/write wrapper.
- `shared/js/audio.js`: optional short audio feedback, initialized only after user interaction.
- `shared/js/celebration.js`: reusable completion confetti and optional cheerful speech, with cancellation when leaving or restarting.
- `shared/js/orientation.js`: optional portrait-entry suggestion and one-navigation signal for game selection links.
- `shared/js/selection.js`: fills a theme or level link with the shared Home tile pattern (tone, icon, short label and full accessible name).
- `shared/js/catalog.js`: data for games shown on the home page.
- `assets/images/`: temporary SVG clothing layers with a shared `viewBox` of `0 0 240 320`; replace the art by swapping files and updating item paths in `data.js`.
- `assets/images/ui/home-bg-top.jpg` and `home-bg.jpg`: retained local Pexels photo crops.
- `assets/fonts/`: local Nunito and Fredoka variable fonts with their licenses.
- `assets/audio/`: optional local scenario instructions. The listen control stays hidden when a scenario has no audio file.
- `assets/images/memory/`: retained SVG memory artwork; Jogo dos Pares currently uses labeled Unicode picture symbols.
- `docs/`: product, design, accessibility, and contribution specifications.

## Naming and module conventions

Use kebab-case for file and folder names, camelCase for JavaScript variables/functions, and UPPER_SNAKE_CASE for immutable module constants. Use ES module imports/exports; avoid globals and inline event handlers. Keep UI text in Brazilian Portuguese, while code identifiers and comments are in English.

## Data organization

Keep game content separate from presentation markup. In Vestir a Princesa, every scenario defines `requiredTags`, each clothing item defines its category and `tags`, and an outfit is suitable only when it has one selected item in every category and every selected item shares at least one required scenario tag. Multiple items may share a tag, so more than one outfit can be accepted. In Jogo dos Pares, each theme defines five rounds of six pairs, which may be related pictures or rhyming words. The pure game logic chooses the set for the current round and checks that matching cards come from opposite columns. In Jogo das Emoções, `content.json` is the source of truth for levels and questions. Questions reference local Pexels images, define their answer among the options, include an explanation and difficulty tag, and are validated before play; the pure game logic samples five questions without repeats for each round.

In Coloque em Ordem, `content.json` is the source of truth for levels and sentence-order questions. Each question defines its exact word count, complete sentence, local Pexels image reference and query, ordered word tokens, and difficulty; an optional `alternativeOrders` list can describe other fully valid sentence orders. The pure game logic samples five questions without repeats, shuffles the word bank, and validates every placement against the remaining accepted orders.

In O que eu digo?, `content.json` is the source of truth for the whole game. Each question defines a skill category, a local Pexels image and its Brazilian Portuguese query, the situation question, three options, the correct answer, a difficulty tag, and an optional practice phrase. The pure game logic samples five questions without repeats, shuffles the options, and validates the content before play.

## Add a catalog game

Create a new `games/<game-name>/` entry point and modules, then add an object in `shared/js/catalog.js`: stable `id`, full Portuguese `title`, one-to-three-word Portuguese `label`, local SVG `icon`, soft design-token `color` (for example `var(--color-surface-soft)`), relative `href`, and `available` boolean. Add a recognizable icon in the existing outlined SVG style; no layout code change is needed. The tile shows only the label and icon; its accessible name uses the visible label. Choose a label that clearly identifies the game. Use `hidden: true` to omit an entry, and keep unavailable entries marked and non-interactive until ready. The grid wraps and scrolls as needed.

Import `setupOrientationSuggestion` from `shared/js/orientation.js` on each game entry and call it once on page entry. Selection pages call it with `{ selection: true }` and pass its return value to `markSelectionLink(link, suggested)` for each game link, including links generated asynchronously. The game page calls it without options, consuming the one-navigation signal while preserving the theme or level parameter. Include `shared/css/components.css` for the dialog. For asynchronous game initialization, use `focusGameOnEntry` from `shared/js/initial-focus.js` so initial focus waits for an open orientation dialog. Keep the dialog optional; do not lock orientation.
