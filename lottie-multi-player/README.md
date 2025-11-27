## Quick Start

```bash
npm install
npm run dev
```

## Features

- Drag & drop `.lottie` or `.json` files
- Files for testing located in animation_example_OPEN_ME folder 
- Synchronized playback across all players
- Global controls: play, pause, stop, seek, speed, loop
- Individual player controls
- Real-time time display

## Project Structure

```
src/app/
├── components/
│   ├── shared/           # Reusable UI components
│   ├── GlobalControls.tsx
│   ├── PlayerCard.tsx
│   └── PlayerGrid.tsx
├── consts/               # Constants
├── helpers/              # Utility functions
├── icons/                # SVG icons
├── machines/             # XState machines
│   ├── globalPlaybackMachine.ts
│   └── playerMachine.ts
├── players/              # Player adapters
│   ├── dotLottiePlayer.ts
│   ├── lottieWebPlayer.ts
│   └── skottiePlayer.ts
└── types.ts
```

## Player Adapters

All renderers implement a unified `PlayerAdapter` interface:

| Renderer | Library | Formats | Output |
|----------|---------|---------|--------|
| DotLottie | @lottiefiles/dotlottie-web | .lottie, .json | Canvas |
| Skottie | canvaskit-wasm | .json | WebGL |
| Lottie Web | lottie-web | .json | SVG |

## Author

Test assignment by Mikhail Butuzov
