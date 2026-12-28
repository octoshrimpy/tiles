# Zen32

A small number-merging game originally created in 24 hours. It has Classic, Zen, and 3×4 modes and works as an installable, offline-capable PWA. Zen guarantees that replacement tiles can merge with the current board; the other modes retain natural game-over states.

## Run locally

Serve the directory over HTTP, then open the printed URL:

```sh
python3 -m http.server
```

## Controls

Place a source tile into an empty board cell. If it touches an equal tile above, below, left, or right, that neighbor collapses into the placed tile; the new value keeps merging while another equal neighbor exists. Board tiles stay fixed, so placement creates the puzzle.

Double-click or double-tap a source tile to place it in an empty cell beside a match when possible, otherwise in the first empty cell. It shakes when no cell is available.

## Where to go next

1. Replace jQuery UI and Touch Punch with native Pointer Events. Dragging is the game's main technical risk and its only runtime dependency.
2. Persist preferences and the current run in local storage.

After the core loop is solid, the request, timed, and batched modes are good variations. Rewards, streak effects, keyboard controls, and extra links can stay in the backlog until then.
