# AGENTS.md

## What this is

**Aurora** — a local-first Hi-Res music player. Electron shell + React 19 renderer. No backend, no streaming: the user drops audio files/folders onto the window or picks them, they are decoded in the browser, metadata is read client-side, and playback runs through a Web Audio EQ graph. There is no tests suite, and there is no server.

All product copy, comments, and docs are **Spanish** (`index.html` has `lang="es"`). Keep new user-facing strings and comments in Spanish.

## Commands

```bash
npm install          # postinstall runs install-electron + electron-builder install-app-deps
npm run dev          # electron-vite dev with renderer HMR
npm run build        # typecheck (node + web) then electron-vite build -> out/
npm run typecheck    # both tsconfigs; run this before claiming a change works
npm run lint         # eslint --cache .
npm run format       # prettier --write .
npm run build:win|mac|linux   # electron-builder packages
```

Gotcha: `build` typechecks, but `build:mac` and `build:linux` call `electron-vite build` directly and **skip typecheck**. Run `npm run typecheck` yourself.

No test runner is configured. Do not invent one; verify by `npm run typecheck`, `npm run lint`, and manual `npm run dev`.

## Layout

```
electron.vite.config.ts     main:{} preload:{} renderer:{react, tailwindcss, @/@renderer aliases}
src/main/index.ts           BrowserWindow, native theme IPC, titlebar overlay
src/preload/index.ts        contextBridge -> window.electron / window.api
src/renderer/index.html     CSP lives here
src/renderer/src/
  main.tsx                  Buffer polyfill, React root
  App.tsx                   layout shell, drag&drop, hidden file inputs
  hooks/usePlayer.ts        ALL playback/queue/EQ/playlist/keyboard logic (~780 lines)
  hooks/useSystemTheme.ts   light/dark, toggles .dark on <html>
  lib/player.ts             Track types, EQ constants/presets, formatting, filename parsing
  lib/files.ts              FileSystemEntry walking for drag&drop of folders
  components/player/*       TopBar, NowPlaying, LibraryPanel, EqDialog, PlaylistsDialog
  components/ui/*           shadcn-style primitives (generated; see below)
  assets/main.css           Tailwind v4 theme + custom classes/keyframes
```

## Renderer conventions

- Path aliases: `@/…` and `@renderer/…` both map to `src/renderer/src` (vite config + tsconfig). Main/preload use relative paths.
- **`cn` comes from the npm package `cn`**, not from `@/lib/utils`. `components.json` claims `utils: "@/lib/utils"` but that file does not exist — do not add an import of it or create a competing helper.
- Radix primitives are imported from the unified `radix-ui` package (`import { Slot } from 'radix-ui'`), not `@radix-ui/react-*`.
- `components/ui/*` are shadcn (style `radix-nova`) output: double quotes, no semicolons, long class strings. Rest of the codebase uses single quotes, no semicolons, `printWidth: 100` (Prettier). Prefer matching neighboring file style rather than reformatting generated primitives.
- Mockups/strings in `ui/` are base-library code; player logic and composition belong in `components/player/`.
- Custom utility classes and keyframes (`cover-playing`, `eq-bar`, `live-dot`, `drop-icon`, `scroll-thin`, `track-row`, `app-header`, `app-content`) live in `assets/main.css`; reuse them instead of adding ad-hoc animation classes.

## Playback architecture (the non-obvious part)

`usePlayer()` is the single state owner; every component receives `player: PlayerApi` (`ReturnType<typeof usePlayer>`) as a prop and mutates through its actions. Do not introduce a second copy of player state.

- A bare `new Audio()` element (not in the DOM) is created once in a ref and exposed nowhere.
- **Two index layers**: `tracks` is the library, `order` is an array of *indices into `tracks`*, and `pos` indexes into `order`. `currentTrack = tracks[order[pos]]`. Any queue edit must update the matching `*Ref` mirrors (`tracksRef`, `orderRef`, `posRef`) and then call `commitQueue()` — state alone will desync playback. Shuffle rewrites `order`; repeat is `off | all | one`.
- Playback path: `MediaElementAudioSourceNode -> preamp GainNode -> 5 BiquadFilters (60/230/910/3600/14000 Hz, peaking) -> gain -> destination`. The graph is built lazily in `initAudioGraph()` on the first play because an `AudioContext` needs a user gesture. Never create the context at module load; it will stay suspended.
- **`EQ_FREQS` is defined twice** — exported from `lib/player.ts` and re-declared locally in `usePlayer.ts` (which shadows the import). Keep the two in sync (5 bands; EQ arrays are assumed length 5).
- Tracks are enriched asynchronously (`enrichTrack`) via dynamic `import('music-metadata-browser')`, staggered ~80 ms apart, and mutate the track object in place before `commitQueue()`. `music-metadata-browser` needs `Buffer`, which is polyfilled in `main.tsx`; the renderer has no Node access.
- Object URLs (`src` audio, `picture`) are created with `URL.createObjectURL` and **revoked** in `removeTrack`. Revoke anything new you create, or memory leaks across imports.
- Persistence is `localStorage` only: `aurora_dsp` (`{eqValues, preampDb, gainDb, volume, muted}`) and `aurora_playlists` (`SavedPlaylist[]`). Playlists store track ids, so imported *local files* cannot be restored across sessions — the UI states this.
- Global shortcuts are implemented inside `usePlayer` (`space`, `←/→` ±5s/`shift` ±15s, `↑/↓` volume, `m n b s r`, `/` focuses search). They bail out while focus is in `INPUT/TEXTAREA/SELECT/contenteditable`; `Escape` blurs. Adding a shortcut means editing that keydown effect.
- DOM-id coupling: `togglePlay()` on an empty queue clicks `#aurora-file-input`; `/` focuses `#aurora-search`. Those ids live in `App.tsx` / `LibraryPanel.tsx`. Renaming an id silently breaks behavior.

## Electron specifics

- IPC contract: main sends `aurora:theme` (boolean dark) on `did-finish-load` and on `nativeTheme` updates. Preload exposes it as `window.api.onThemeChange(cb)` returning an unsubscribe. Types live in **both** `src/preload/index.d.ts` (`api: unknown`) and `src/renderer/src/env.d.ts` (the accurate shape) — update `env.d.ts` when adding to the preload `api` object, and keep `index.d.ts` honest.
- Custom titlebar: `titleBarStyle: 'hidden'` + `titleBarOverlay` (transparent color, symbol color flips with theme). `.app-header` uses `-webkit-app-region: drag` and `env(titlebar-area-*)`; every interactive child needs `app-region: no-drag` (or `data-no-drag`). Full-window drag overlays can break the native window controls.
- `page-title-updated` is prevented and `setTitle('')` called, so `document.title` updates in `usePlayer` (for the media session / task switcher) never appear in the title bar.
- `sandbox: false` and `contextIsolation` default-on; `window.open` is denied and handed to `shell.openExternal`.
- **CSP is enforced from `index.html`**: `img-src/media-src 'self' data: blob:`, `connect-src 'self' ws: wss:`. Local files (audio, covers) rely on `blob:`. Remote artwork, fonts, or fetch() to third-party APIs will be blocked — changing this requires editing the meta tag and justifying it.
- Packaging config is `electron-builder.yml` (`appId: com.electron.app`, asar unpack of `resources/**`, generic auto-update URL still the `https://example.com/auto-updates` placeholder). `dev-app-update.yml` mirrors it.
- Output dir is `out/`; `package.json#main` is `./out/main/index.js`. `out/`, `dist/`, `node_modules/` are ignored by ESLint and git.

## Style rules already configured

- Prettier: single quotes, no semicolons, 100 columns, no trailing comma (`.prettierrc.yaml`); `.prettierignore` skips `tsconfig*.json`.
- EditorConfig: 2-space indent, LF, final newline, trimmed trailing whitespace.
- ESLint: `@electron-toolkit` TS + Prettier configs, react, react-hooks, react-refresh (`--cache`, cache file `.eslintcache`). React 19 + `jsx: react-jsx`, so no `React` import needed.
- Tailwind CSS v4 with **CSS-first config**: tokens are `oklch` CSS variables in `main.css` under `:root` / `.dark`, surfaced via `@theme inline`. There is no `tailwind.config.*` — add colors/spacing in `main.css`, not a JS config.
- Theme switching toggles `.dark` on `<html>`; `@custom-variant dark (&:is(.dark *))` makes `dark:` utilities work. Components also carry explicit `dark:` classes — check both light and dark before finishing UI work.
- `prefers-reduced-motion` disables the decorative keyframes; keep that for new animations.
