# Sect Patriarch (working title)

A browser cultivation-sect management game. You are the patriarch of a tiny sect: recruit disciples, guide their
cultivation, send them on expeditions for spirit stones and treasure, and grow the sect's renown.

**Play:** https://mervmacdo.github.io/cultivationsectsimulator/ (after the first deploy from `main`)

This is the first playable slice from the design doc: Local tier only, Qi Condensation and Foundation Establishment,
three gathering sites, four buildings and three pills.

## Develop

```sh
npm install
npm run dev     # local dev server
npm test        # simulation tests
npm run build   # type-check and production build into dist/
```

## Layout

- `src/sim/` is the simulation: plain TypeScript, no UI. `advanceDay(state)` in, new state out.
  - `config.ts` holds every tunable number, including the open design decisions (pace, offline rules, permadeath).
  - `actions.ts` holds player actions; each returns a new state or an error.
  - `save.ts` handles versioned saves, migrations and offline catch-up.
- `src/ui/` is the React interface. `useGame.ts` owns the clock and autosave.

## Saves

The game autosaves to browser storage every 30 seconds and when you leave the tab. Use **Save → Export** to download
your playthrough and **Import** to load it in another browser. Every save carries a version number; when the game state
changes shape, bump `SAVE_VERSION` and add a migration in `src/sim/save.ts` so old playthroughs keep working.

The random seed lives in the save, so reloading never rerolls a result.
