# PILEUP

PILEUP is a local, single-player arcade crash game. Pick a route, time your collision, and turn one well-timed blast into a bigger pileup. Three cars and five cities are available from the start. Earn gold at any junction to unlock the armored Ram Van.

## Run locally

```sh
npm ci
npm run dev -- --host 127.0.0.1
```

Open the address printed by Vite. A WebGL 2 browser is required. Use `npm run build` to type-check and build to `dist/`, and `npm run preview` to preview that build locally.

## GitHub Pages

`main` contains the source. The `gh-pages` branch serves the contents of `dist/` at [benkf.github.io/PileUp/](https://benkf.github.io/PileUp/).

In [Settings → Pages](https://github.com/BenKF/PileUp/settings/pages), choose **Deploy from a branch**, select **gh-pages** and **/(root)**, then save. To publish a later update, run `npm run build` and publish the contents of `dist/` to the root of `gh-pages` again. Pushing source changes to `main` alone does not update the site.

## Controls

| Action | Keyboard |
| --- | --- |
| Launch, detonate when charged, or retry from results | Space |
| Steer, including aftertouch after impact | A / D or ← / → |
| Hold boost | Shift, W, or ↑ |
| Hold brake | S or ↓ |
| Quick retry | R |
| Pause, close a dialog, or skip a replay | Esc |
| Scout the junction from the garage | V |
| Choose a crossing or ring in Scout | ← / → |
| Shift traffic earlier / later in Scout | Q / E |
| Mute / unmute | M |

On a touch screen, tap Launch, hold the steering arrows, Brake or Boost, and tap Detonate once the blast is charged. After firing the blast, let the crash timer run out or use Finish when it appears.

## Routes and rewards

- **New York · Rush Hour:** Hit the first taxi wave, or jump it and aim for the express avenue.
- **Rotterdam · Tanker Row:** Follow the freight turn or jump toward the right-hand fuel depot. A pump blast or hard hit to a support can collapse the canopy.
- **Tokyo · Midnight Mile:** Take the right ramp onto the skyway or stay low for the crossing beyond it.
- **Bangkok · Market Rush:** Thread the market chicane, intercept turning tuk-tuks, or press on to the heavy traffic at River Road.
- **Paris · Grand Tour:** Pick a side of the garden median, then choose which of the roundabout’s three rotating rings of 2CV-style cars to hit.

The first main traffic area starts 128–166 m from launch, measured at the road edge. Scout shows where traffic will be at your estimated cruise arrival. Switch between targets and shift the starting traffic phase in quarter-second steps. Your boost, braking and route change when you actually get there. Use the live radar on the approach. When a lane is hit, vehicles still in that lane brake together while other lanes keep moving.

Clear a ramp’s far edge for **$10,000**. Drive through a token for **$25,000**, a **nitro** refill and speed kick, **Blast+** (ready on impact and 40% wider), or **×2 Damage** for the first three seconds after impact. Elevated tokens require a jump.

Damage and combos come from a fixed-step Rapier simulation. Vehicle bodies and nearby storefronts lose real voxels, and severed pieces can fall away. Distant scenery and some structural supports are not destructible. The current run can be replayed until you start a new one or return to the garage. Existing best scores, settings, and the Ram Van unlock are kept in browser storage; there is no account, leaderboard, or network play.
