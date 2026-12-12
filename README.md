# Cinematic Hand Magic

A real-time **Three.js WebGL2 + MediaPipe Tasks Vision GPU + Procedural Web Audio** interactive 3D spell engine controlled with your bare hands via webcam—or right away in **Interactive Demo** mode with a mouse or touch screen.

**Live Demo:** [https://pankajtiwari-art.github.io/Cinematic-Hand-Magic-/](https://pankajtiwari-art.github.io/Cinematic-Hand-Magic-/)

---

## 10 Elemental 3D Power Modes (`1`–`9`, `0`)

| Key | Mode | Signature 3D Visuals & Audio |
| :-: | :--- | :--- |
| **`1`** | **Fire & Ice** | Left hand curls rising volumetric flames; right hand casts spinning 3D instanced ice crystals |
| **`2`** | **Tesla Lightning** | Recursive forked 3D lightning arcs + braided twin-hand plasma bridge & electric crackle |
| **`3`** | **Crimson & Azure** | Opposing red/cyan magnetic energy vortices with arc snaps |
| **`4`** | **Cosmic Nebula** | Fist implodes particles into a singularity; opening your palm unleashes a Supernova shockwave |
| **`5`** | **Golden Eldritch** | 6-part 3D rotating Doctor Strange rune mandalas anchored to each palm |
| **`6`** | **Nature Bloom** | Floating emerald leaves, golden pollen wisps, and shimmering forest chime bed |
| **`7`** | **Arcane Portal** | **NEW** — Swirling 3D Sling-Ring dimensional vortex shader + blazing spark halo rings |
| **`8`** | **Plasma Beam** | **NEW** — Continuous twin-hand 3D energy laser core, outer sheath & travelling shock-rings |
| **`9`** | **Shadow Void** | **NEW** — Ultraviolet dark-matter singularity pull with crackling violet void tendrils |
| **`0`** | **Prism Spectrum** | **NEW** — Dynamic HSV rainbow shifting flames, crystal shards, and harmonic prism synth |

---

## 10 Invented Studio Features

1. **Bullet-Time Freeze (`T`)** — Slows 3D particle & vortex physics to `0.06×` while keeping live hand tracking at full speed, followed by an explosive unfreeze shockwave.
2. **Spell Combo Multiplier (`1×` → `20×`)** — Chaining claps, supernovas, fusions, and surges scales spell energy up to `2.4×` with rank tiers (*Elemental Combo → Arcane Chain → Mythic Overdrive → Transcendent*) and harmonic chime fanfare.
3. **Live Microphone Audio-Reactive VFX** — Optional Web Audio `AnalyserNode` reacts to music bass & treble in real time, pulsing orbital runes and launching rhythmic bursts.
4. **Dual-Hand Elemental Fusion** — Bringing two open palms into proximity fuses left and right elements into a hybrid fusion burst (e.g., *Steam Nova*, *Overload Arc*, *Void Collapse*).
5. **3D Kinetic Orbital Runes** — Glowing instanced crystalline satellites orbit around your active palms, tinted per hand and reactive to velocity & music bass.
6. **Sling-Ring Dimensional Portal (Mode 7)** — Custom GLSL vortex shader surrounded by twin counter-rotating emissive spark rings.
7. **Twin-Hand Plasma Beam (Mode 8)** — Real-time 3D cylinder laser beam bridging both hands with 6 travelling plasma shock-rings.
8. **3 Pinch Air-Sculpting Brushes (`B`)** — Switch between **Stardust**, **Plasma Ink**, and **Crystal** ribbons while pinch-drawing in 3D space.
9. **Cinematic Atmosphere LUTs & Balanced Camera Lighting** — Linearized ACES tone-mapped webcam shader (`Dim` / `Balanced` / `Clear`) paired with 4 color moods (*Obsidian*, *Cyber Dusk*, *Solar Warmth*, *Natural*) so your face and hands stay crisp without bloom washout.
10. **Auto-Showreel Choreographer (`S`), Front/Rear Camera Flip & 1-Click Capture** — Hands-free showcase cycling all 10 modes, mobile front/rear camera toggle + mirror control, PNG snapshot, and WebM video recording.

---

## Procedural Sound Studio (Zero External Audio Files)

Every sound is synthesized live via Web Audio API:
- **10 unique 3-oscillator elemental ambient beds** + bandpass-filtered noise textures (fire crackle, ice shimmer, Tesla hum, portal rift, plasma turbine, prism harp)
- **Rich transient SFX:** palm surge whoosh, sub-bass clap shockwave, lightning crack, combo harmonic chimes, time-freeze bass drop, and fusion blasts
- **Master Volume Slider (`0–100%`)** and instant mute (`M`)

---

## Hand Gestures & Keyboard Shortcuts

### Hand Gestures
- **Open Palm** — Emit elemental streams; flick fast to throw sparks & 3D ice shards
- **Fist → Open Palm** — Implode particles (*Cosmic* / *Shadow Void*) and trigger a **Supernova**
- **Pinch (Thumb + Index)** — Air-sculpt glowing 3D calligraphy ribbons in any mode
- **Hold 3 Fingers (`0.65s`)** — Switch to the next mode with radial hold ring & cooldown guard
- **Hold Both Open Palms Facing** — Charge a 3D **Energy Orb** & trigger **Elemental Fusion**; pull apart to detonate
- **Hand Clap** — Trigger a screen-shaking 3D shockwave ring & combo multiplier boost

### Keyboard Shortcuts
| Key | Action |
| :--- | :--- |
| `1` – `9`, `0` | Switch directly to any of the 10 modes |
| `T` | Toggle Bullet-Time Freeze (`0.06×`) |
| `X` | Open / close Studio FX drawer |
| `B` | Cycle Pinch air-sculpting brush |
| `S` | Toggle Auto-Showreel mode tour |
| `Space` | Trigger Clap Shockwave (Demo mode) |
| `Shift` + Move | Pinch Air-Draw (Demo mode) |
| Hold `F` | Close Fists / Implode (Demo mode) |
| `C` | Clear air-drawn trails |
| `M` | Mute / unmute procedural sound |
| `H` | Hide / show control dock (Zen mode) |

---

## Local Development

```bash
npm install
npm run dev
```

### Run Tests, Lint & Production Build

```bash
npx tsx --test src/engine/engine.test.ts
npm run lint
npm run build
```

---

## Deploying to GitHub Pages (No Blank Page!)

This repository is pre-configured with `vite.config.ts` (`base: './'`) and `.github/workflows/deploy.yml`.

1. Push your changes to the `main` branch.
2. Open your repository on GitHub and go to **Settings → Pages**.
3. Under **Build and deployment → Source**, select **GitHub Actions** (do **not** use *Deploy from a branch*, which serves raw TypeScript files and produces a blank white page).
4. The `Deploy to GitHub Pages` workflow automatically installs dependencies, lints, builds `dist/`, adds `.nojekyll`, and publishes the compiled app.

---

## Tech Stack

- **3D Rendering:** Three.js (WebGL2, `EffectComposer`, calibrated `UnrealBloomPass` + ACES `OutputPass`, zero-GC 4800-particle GLSL `Points` pool, `InstancedMesh` shards & satellites)
- **Hand Tracking:** `@mediapipe/tasks-vision` GPU/CPU `HandLandmarker` with One Euro jitter filtering & cover-fit coordinate mapping
- **Audio:** 100% Procedural Web Audio synthesizer + live Microphone `AnalyserNode`
- **Frontend:** React 19, TypeScript, Vite 6, Tailwind CSS v4, Lucide Icons

---

## License

MIT License — see [LICENSE](./LICENSE).
