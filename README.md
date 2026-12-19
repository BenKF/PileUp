# PILEUP

PILEUP is a local, single-player arcade crash game. Launch into traffic, keep the chain reaction going, and turn one well-timed blast into a bigger pileup. Three cars and three junctions are available from the start. Earn gold at any junction to unlock the armored Ram Van.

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
| Quick retry | R |
| Pause, close a dialog, or skip a replay | Esc |
| Scout the junction from the garage | V |
| Mute / unmute | M |

On a touch screen, tap Launch, hold the steering arrows or Boost, and tap Detonate once the blast is charged. After firing the blast, you can let the crash timer run out or use Finish when it appears.

Midnight Mile has a stunt ramp in the launch lane. Clear its far edge for a $10,000 jump bonus, or steer left to bypass it. On Tanker Row, a pump explosion or a hard hit to a support can collapse the near forecourt canopy.

Damage and combos come from a fixed-step Rapier simulation. Vehicle bodies and nearby storefronts lose real voxels, and severed pieces can fall away. Distant scenery and some structural supports are not destructible. The current run can be replayed until you start a new one or return to the garage. Best scores and settings are saved in browser storage; there is no account, leaderboard, or network play.
