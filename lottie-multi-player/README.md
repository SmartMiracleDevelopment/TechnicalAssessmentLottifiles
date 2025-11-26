# Multi Lottie Player

A React application for comparing Lottie animations across multiple renderer implementations: DotLottie Web, Skottie (via CanvasKit), and Lottie Web.

![Architecture Overview](https://img.shields.io/badge/React-19-blue) ![XState](https://img.shields.io/badge/XState-5-green) ![TypeScript](https://img.shields.io/badge/TypeScript-5.9-blue)

## Features

- **Multiple Renderers**: Compare the same animation rendered by different Lottie implementations
- **Synchronized Playback**: Global controls for play, pause, stop, and seek across all players
- **Individual Controls**: Each player has its own playback controls for detailed comparison
- **Real-time Updates**: Live time display and progress tracking during playback
- **Error Handling**: Graceful handling of unsupported formats and loading errors

## Quick Start

```bash
# Install dependencies
npm install

# Start development server
npm run dev

# Run tests
npm test

# Build for production
npm run build
```

## Project Structure

```
src/
├── app/
│   ├── App.tsx                    # Main application component
│   ├── App.module.css             # App styles
│   ├── types.ts                   # TypeScript types and PlayerAdapter interface
│   ├── components/
│   │   ├── GlobalControls.tsx     # Global playback controls
│   │   ├── PlayerGrid.tsx         # 2x2 grid of player cards
│   │   └── PlayerCard.tsx         # Individual player card
│   ├── machines/
│   │   ├── globalPlaybackMachine.ts  # Global state machine
│   │   └── playerMachine.ts          # Per-player state machine
│   └── players/
│       ├── lottieWebPlayer.ts     # Lottie Web adapter
│       ├── dotLottiePlayer.ts     # DotLottie Web adapter
│       └── skottiePlayer.ts       # Skottie/CanvasKit adapter
├── test/
│   ├── setup.ts                   # Vitest setup
│   ├── playerMachine.test.ts      # Player machine tests
│   └── globalPlaybackMachine.test.ts  # Global machine tests
└── main.tsx                       # Application entry point
```

## Architecture

### State Management with XState

The application uses XState v5 for state management, providing predictable state transitions and clear separation of concerns.

#### Global Playback Machine

Coordinates playback across all player instances:

```
                    ┌─────────┐
                    │  idle   │
                    └────┬────┘
                         │ FILE_SELECTED
                         ▼
                    ┌─────────┐
                    │ loading │
                    └────┬────┘
                         │ (after 500ms)
                         ▼
                    ┌─────────┐
         ┌─────────│  ready  │─────────┐
         │         └─────────┘         │
         │              │              │
    PLAY_ALL       PAUSE_ALL      STOP_ALL
         │              │              │
         └──────────────┴──────────────┘
                 (broadcast to all players)
```

**Key Events:**
- `FILE_SELECTED`: Load animation data and broadcast to all players
- `PLAY_ALL`, `PAUSE_ALL`, `STOP_ALL`: Synchronized playback control
- `SEEK_ALL`: Jump to specific position across all players
- `SET_GLOBAL_LOOP`, `SET_GLOBAL_SPEED`: Apply settings to all players

#### Per-Player Machine

Manages individual player lifecycle:

```
    ┌─────────┐
    │  idle   │
    └────┬────┘
         │ LOAD
         ▼
    ┌─────────┐          ┌─────────┐
    │ loading │─ error ─►│  error  │
    └────┬────┘          └─────────┘
         │ success              │
         ▼                      │ LOAD (retry)
    ┌─────────────┐             │
    │    ready    │◄────────────┘
    └─────────────┘
         │
    ┌────┴────┐
    │         │
    ▼         ▼
┌────────┐  ┌─────────┐
│ paused │◄─│ playing │
└────────┘  └─────────┘
    │  PLAY      │ PAUSE
    └────────────┘
```

**Key Events:**
- `LOAD`: Load animation data into the player
- `PLAY`, `PAUSE`, `STOP`: Control playback
- `SEEK`: Jump to position (progress 0-1)
- `SET_LOOP`, `SET_SPEED`: Configure playback settings
- `TICK`: Update current time (sent by animation frame loop)

### Player Adapter Pattern

All player implementations follow the `PlayerAdapter` interface, enabling:

1. **Uniform API**: React components interact with all players identically
2. **Easy Testing**: Adapters can be mocked for unit tests
3. **Extensibility**: New renderers can be added by implementing the interface

```typescript
interface PlayerAdapter {
  mount(container: HTMLElement, options: { loop: boolean; speed: number }): void;
  loadLottie(data: ArrayBuffer): Promise<void>;
  play(): void;
  pause(): void;
  stop(): void;
  seek(progress: number): void;  // 0-1
  setLoop(loop: boolean): void;
  setSpeed(speed: number): void;
  getCurrentTime(): number;      // seconds
  getDuration(): number;         // seconds
  destroy(): void;
}
```

### Player Implementations

| Player | Library | Format Support | Renderer |
|--------|---------|----------------|----------|
| DotLottie Web | @lottiefiles/dotlottie-web | .lottie, .json | Canvas/WebGL |
| Skottie | canvaskit-wasm | .json | WebGL |
| Lottie Web | lottie-web | .json | SVG |

**Note**: `.lottie` (ZIP) format is natively supported only by DotLottie Web. Lottie Web and Skottie require plain JSON animation files.

## Performance Optimizations

1. **Single Animation Frame Loop**: Instead of each player having its own interval, a single `requestAnimationFrame` loop in `PlayerGrid` sends `TICK` events only to players in the `playing` state.

2. **React.memo**: `PlayerCard` and `GlobalControls` use `React.memo` to prevent unnecessary re-renders.

3. **Selective State Updates**: XState's `useSelector` is used to subscribe only to specific parts of the state machine context.

4. **Adapter Lifecycle**: Adapters are created outside React state and stored in refs, avoiding recreation on re-renders.

5. **Binary Data Handling**: Animation data (ArrayBuffer) is stored in machine context, not React state, to avoid serialization overhead.

## Scaling Considerations

### Adding More Players

The current implementation uses a fixed 4-player grid. To support dynamic player counts:

1. **Modify `PLAYER_CONFIGS`** in `types.ts` to be configurable or load from user preferences.

2. **Update `globalPlaybackMachine`** to dynamically spawn player actors:

```typescript
// Example: Dynamic player creation
on: {
  ADD_PLAYER: {
    actions: assign({
      playerIds: ({ context, event }) => [...context.playerIds, event.id],
    }),
  },
}
```

3. **Update `PlayerGrid`** to render based on dynamic config rather than fixed array.

### Performance at Scale

For many simultaneous players:

- Consider using `IntersectionObserver` to pause off-screen players
- Implement virtualized rendering for very long player lists
- Add option to disable certain renderers to reduce resource usage

## Development

### Prerequisites

- Node.js 18+
- npm 9+

### Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Start development server |
| `npm run build` | Build for production |
| `npm run preview` | Preview production build |
| `npm run lint` | Run ESLint |
| `npm test` | Run tests once |
| `npm run test:watch` | Run tests in watch mode |

### Testing

Tests use Vitest with React Testing Library. Mock adapters are used to test state machines without actual Lottie libraries.

```bash
# Run all tests
npm test

# Run tests in watch mode
npm run test:watch
```

## XState Visualizer

You can visualize the state machines using the [XState Visualizer](https://stately.ai/viz):

1. Copy the machine code from `playerMachine.ts` or `globalPlaybackMachine.ts`
2. Paste into the visualizer
3. Explore state transitions interactively

## License

MIT

## Acknowledgments

- [lottie-web](https://github.com/airbnb/lottie-web) - Original Lottie library by Airbnb
- [DotLottie](https://dotlottie.io/) - Modern Lottie player and format
- [Skia/CanvasKit](https://skia.org/docs/user/modules/canvaskit/) - High-performance 2D graphics library
- [XState](https://xstate.js.org/) - State machine library for JavaScript
