# Architecture Documentation

## State Machines

The application uses XState v5 for predictable state management with two interconnected machines.

### Global Playback Machine

Coordinates all players and handles file loading.

```
States:
┌─────────────────────────────────────────────────────────┐
│                                                         │
│    ┌──────┐    FILE_SELECTED    ┌─────────┐            │
│    │ idle │ ──────────────────► │ loading │            │
│    └──────┘                     └────┬────┘            │
│        ▲                             │                 │
│        │                             │ after 500ms     │
│        │                             ▼                 │
│        │                        ┌─────────┐            │
│        └─────── FILE_SELECTED ──│  ready  │◄──┐       │
│                                 └────┬────┘   │       │
│                                      │        │       │
│                              PLAY_ALL│PAUSE_ALL│STOP_ALL
│                              SEEK_ALL│SET_SPEED│SET_LOOP
│                                      │        │       │
│                                      └────────┘       │
│                                                        │
└────────────────────────────────────────────────────────┘
```

**States:**
- `idle` - Initial state, waiting for file
- `loading` - Broadcasting animation data to all players
- `ready` - All players loaded, accepting playback commands

**Key Events:**
| Event | Description |
|-------|-------------|
| `FILE_SELECTED` | User drops/selects animation file |
| `PLAY_ALL` | Start all players |
| `PAUSE_ALL` | Pause all players |
| `STOP_ALL` | Stop and reset all players |
| `SEEK_ALL` | Jump to position (0-1) |
| `SET_GLOBAL_SPEED` | Change playback speed |
| `SET_GLOBAL_LOOP` | Toggle loop mode |
| `REGISTER_PLAYER` | Add player actor to registry |

**Context:**
```typescript
{
  animationData: ArrayBuffer | null,  // Raw animation file
  playerActors: Map<PlayerId, Actor>, // Registered players
  isFileLoaded: boolean,
  isGlobalLoop: boolean,
  globalSpeed: number,
  errorMessage: string | null
}
```

### Player Machine

Manages individual player lifecycle and playback state.

```
States:
┌───────────────────────────────────────────────────────────┐
│                                                           │
│   ┌──────┐     SET_ADAPTER      ┌─────────────────────┐  │
│   │ idle │ ───────────────────► │ waitingForAnimation │  │
│   └──────┘                      └──────────┬──────────┘  │
│                                            │              │
│                                       LOAD │              │
│                                            ▼              │
│   ┌───────┐                         ┌─────────┐          │
│   │ error │◄─────── onError ────────│ loading │          │
│   └───┬───┘                         └────┬────┘          │
│       │                                  │               │
│       │ LOAD (retry)                     │ onDone        │
│       │                                  ▼               │
│       │                            ┌───────────┐         │
│       └──────────────────────────► │   ready   │         │
│                                    └─────┬─────┘         │
│                                          │               │
│                              ┌───────────┼───────────┐   │
│                              │           │           │   │
│                              ▼           ▼           ▼   │
│                         ┌────────┐  ┌─────────┐  ┌──────┐│
│                         │ paused │◄─│ playing │  │ idle ││
│                         └────┬───┘  └────┬────┘  └──────┘│
│                              │           │               │
│                              │   PLAY    │ PAUSE         │
│                              └───────────┘               │
│                                                          │
└──────────────────────────────────────────────────────────┘
```

**States:**
- `idle` - Waiting for adapter
- `waitingForAnimation` - Adapter mounted, waiting for data
- `loading` - Loading animation into renderer
- `ready.paused` - Loaded, not playing
- `ready.playing` - Animation is playing
- `error` - Load failed

**Key Events:**
| Event | Description |
|-------|-------------|
| `SET_ADAPTER` | Inject player adapter |
| `LOAD` | Load animation data |
| `PLAY` | Start playback |
| `PAUSE` | Pause playback |
| `STOP` | Stop and reset to frame 0 |
| `SEEK` | Jump to position |
| `TICK` | Update current time |
| `SET_SPEED` | Change speed |
| `SET_LOOP` | Toggle loop |

**Context:**
```typescript
{
  id: PlayerId,
  adapter: PlayerAdapter | null,
  status: PlayerStatus,
  currentTime: number,
  duration: number,
  loop: boolean,
  speed: number,
  errorMessage: string | null
}
```

### Machine Communication

```
┌─────────────────────┐         ┌─────────────────────┐
│  GlobalPlayback     │         │   PlayerMachine     │
│     Machine         │         │   (per renderer)    │
├─────────────────────┤         ├─────────────────────┤
│                     │         │                     │
│  PLAY_ALL ──────────┼────────►│  PLAY               │
│  PAUSE_ALL ─────────┼────────►│  PAUSE              │
│  STOP_ALL ──────────┼────────►│  STOP               │
│  SEEK_ALL ──────────┼────────►│  SEEK               │
│  FILE_SELECTED ─────┼────────►│  LOAD               │
│                     │         │                     │
│  playerActors.forEach(send)   │                     │
│                     │         │                     │
└─────────────────────┘         └─────────────────────┘
```

---

## Performance Optimizations

### 1. Single Animation Frame Loop

Instead of each player running its own timer, one `requestAnimationFrame` loop in `PlayerGrid` updates all players:

```typescript
// PlayerGrid.tsx
const tick = useCallback(() => {
  playerActors.forEach((actor) => {
    if (actor.getSnapshot().matches({ ready: "playing" })) {
      actor.send({ type: "TICK" });
    }
  });
  requestAnimationFrame(tick);
}, [playerActors]);
```

**Benefits:**
- Single frame callback instead of 4
- Only active players receive updates
- Synchronized timing across all players

### 2. React.memo for Components

All major components use `React.memo`:

```typescript
export const PlayerCard = memo(function PlayerCard({ ... }) { ... });
export const GlobalControls = memo(function GlobalControls({ ... }) { ... });
```

**Benefits:**
- Prevents re-renders when props unchanged
- Especially important for PlayerCard with heavy canvas elements

### 3. Selective State Subscriptions

Using XState's `useSelector` instead of full state subscription:

```typescript
// Only re-render when specific value changes
const status = useSelector(actor, (s) => s.context.status);
const currentTime = useSelector(actor, (s) => s.context.currentTime);
```

**Benefits:**
- Components only update when their specific data changes
- Avoids cascade re-renders from unrelated state changes

### 4. Adapter Refs (Not State)

Player adapters stored in refs, not React state:

```typescript
const adapterRef = useRef<PlayerAdapter | null>(null);

useEffect(() => {
  const adapter = createAdapter();
  adapterRef.current = adapter;
  adapter.mount(containerRef.current, options);
}, []);
```

**Benefits:**
- No serialization overhead
- Adapter persists across re-renders
- Direct method calls without state updates

### 5. Binary Data in Machine Context

Animation `ArrayBuffer` stored in XState context:

```typescript
context: {
  animationData: ArrayBuffer | null,
}
```

**Benefits:**
- No React state serialization
- Single source of truth
- Efficient broadcast to all players

### 6. Lazy Component Loading

Shared components loaded on demand via barrel exports:

```typescript
// Only import what you need
import { ControlButton, SeekSlider } from "./shared";
```

---

## Scaling Strategies

### Adding More Players

**Current:** Fixed 4-player grid defined in `PLAYER_CONFIGS`.

**To scale:**

1. **Dynamic Configuration**
```typescript
// types.ts
export const PLAYER_CONFIGS: PlayerConfig[] = 
  getConfigFromStorage() || DEFAULT_CONFIGS;
```

2. **Dynamic Actor Spawning**
```typescript
// globalPlaybackMachine.ts
on: {
  ADD_PLAYER: {
    actions: [
      assign({
        playerActors: ({ context, event }) => {
          const actor = createActor(playerMachine, { input: event.config });
          actor.start();
          return new Map([...context.playerActors, [event.id, actor]]);
        }
      })
    ]
  },
  REMOVE_PLAYER: {
    actions: [
      ({ context, event }) => context.playerActors.get(event.id)?.stop(),
      assign({
        playerActors: ({ context, event }) => {
          const map = new Map(context.playerActors);
          map.delete(event.id);
          return map;
        }
      })
    ]
  }
}
```

3. **Responsive Grid**
```typescript
// PlayerGrid.tsx
<div className={`grid gap-4 ${
  count <= 4 ? 'grid-cols-2' : 
  count <= 9 ? 'grid-cols-3' : 
  'grid-cols-4'
}`}>
```

### Performance at Scale (10+ players)

1. **Viewport Culling**
```typescript
// Pause off-screen players
const observer = new IntersectionObserver((entries) => {
  entries.forEach(entry => {
    const actor = playerActors.get(entry.target.dataset.playerId);
    if (!entry.isIntersecting) {
      actor?.send({ type: "PAUSE" });
    }
  });
});
```

2. **Virtualized Rendering**
```typescript
// For 50+ players, use react-window
import { FixedSizeGrid } from 'react-window';

<FixedSizeGrid
  columnCount={columns}
  rowCount={Math.ceil(players.length / columns)}
  columnWidth={300}
  rowHeight={250}
>
  {({ columnIndex, rowIndex, style }) => (
    <PlayerCard style={style} config={getConfig(rowIndex, columnIndex)} />
  )}
</FixedSizeGrid>
```

3. **Renderer Toggle**
```typescript
// Allow disabling heavy renderers
<PlayerGrid 
  enabledRenderers={['lottie-web']} // Skip Skottie/DotLottie
/>
```

### Adding New Features

**New Renderer:**
1. Create adapter in `players/newPlayer.ts`
2. Implement `PlayerAdapter` interface
3. Add to `PLAYER_CONFIGS`
4. Add factory case in `getAdapterFactory`

**New Global Control:**
1. Add event to `globalPlaybackMachine`
2. Broadcast to players if needed
3. Add UI in `GlobalControls`

**New Player Control:**
1. Add event to `playerMachine`
2. Update adapter interface if needed
3. Add UI in `PlayerCard`

---

## File Organization

```
src/app/
├── components/
│   ├── shared/           # Reusable UI (buttons, sliders, etc.)
│   ├── GlobalControls    # Top-level playback controls
│   ├── PlayerCard        # Single player with controls
│   └── PlayerGrid        # Grid layout + tick loop
├── consts/               # SPEED_OPTIONS, STATUS_STYLES, etc.
├── helpers/              # formatTime, getAdapterFactory, etc.
├── icons/                # SVG icon components
├── machines/             # XState state machines
├── players/              # Renderer adapters
└── types.ts              # TypeScript interfaces
```

This separation ensures:
- Components are pure UI
- Business logic lives in machines
- Adapters are framework-agnostic
- Helpers are reusable utilities

