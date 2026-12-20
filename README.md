# Ashen Crown

An isometric pixel art action RPG prototype. Start **The King’s Road** by talking to Mira. Follow the gold chevrons to rescue the wounded courier. Sound the storm bell and hold its circle for 16 seconds. Dodge the orange volleys. Leaving the circle pauses the charge without losing it.

Knock on the sixth door by the bakehouse. Hold Guard and press F to knock with the hilt. Cross the bridge and defeat the watch captain. Three frontal strikes, a lightning hit, a rear strike or a perfect parry will break his shield for three seconds. Read the orders, then walk through the eastern arch to begin **The Broken Oath**.

In the woods, follow the tracks, defeat the patrol and read the inscription on the winged statue. Renewing your oath restores health and mana and doubles lightning damage against Lord Varric. Kael’s own grave lies on the path to the old court. Follow the road east to the old court. Dash out of the orange circle or time a parry as its rim fills. The duel always happens. Once Varric falls, speak to him. Hold Guard to answer his salute, or walk up with your blade down. Both give the signet. Pull up the grave marker on the way back west to return to Eastwatch.

After the first chapter, the interlude **Bread Before Midnight** plays once as Odile on the night of the west gate. Replay it from **Interludes** in the pause menu.

After the second chapter, take the coast road north of Eastwatch to **The Ferryman's Price** in Ironhold. Cut the three sea-lock chains in any order; the tide rises with each one and water carries your lightning. Defeat the Lockkeeper, run back through the flooded harbour and reach the ferry steps. The ferry leads into the later campaign. Continue through Chapter XII, The West Gate, interleaved with playable perspectives from the night Aethermoor fell. A completed Ironhold save from the older build can continue from the ferry steps.

## Play

Open `dist/Ashen-Crown.html` in a browser. This single-file build embeds the art, fonts and game code, while optional recorded audio stays in `dist/audio/` next to it so keep that folder beside the HTML file (missing files fall back silently to synthesized Web Audio). Audio starts on the first key press or tap. Progress and sound preferences are stored in the browser when local storage is available. Reloading during a fight restores the last safe approach. The forest patrol and duel have separate checkpoints. Saves from the first version are recognized on the same browser origin. The local server and the downloaded HTML file have separate browser storage. To replay the expanded opening on a completed save, return to Eastwatch and choose **Replay The King’s Road** from the pause menu.

| Action | Input |
| --- | --- |
| Walk and sprint | WASD or arrow keys, hold Shift to sprint |
| Interact | F or the on-screen prompt |
| Sword combo | Hold left click to aim or J for automatic targeting |
| Guard and parry | Right click or K, timed just before impact |
| Flash Step | Space |
| Thunder Cleave | Q |
| Chain Lightning | E with a nearby target |
| Storm Dominion | R |
| Sound | M |
| Pause, controls and restart | Escape |

Touch devices have a movement stick and six combat buttons. Follow the gold trail to your objective. The bridge guides horizontal movement along its diagonal.

## Development

When switching coding tools, start with [AGENTS.md](AGENTS.md). The current [handoff](PROGRESS.md), [owner decisions](DECISIONS.md) and [game design](GAME_DESIGN.md) live in this workspace.

Use Node 22.12+ and npm. Run `npm ci`, then `npm run dev`. Use `npm test` for simulation tests. Run `npm run build` to produce the Vite site and the standalone HTML in `dist/`. Run `npm run test:browser` after building for an offline smoke test. It uses system Chromium, a browser specified with `CHROMIUM_PATH`, or Playwright's installed Chromium.

The fixed-step simulation lives in `src/engine.js`. Terrain and collision use projected coordinates in `src/world.js`. Canvas 2D rendering, shadows, dynamic lighting, particles and sprite sorting live in `src/scene.js`. Music and effects are generated with Web Audio until recorded files are added; see `docs/AUDIO.md`. The PNGs are included. To regenerate the sprites, run the Python scripts in `art/` from the project root with Pillow installed. Export the navigation arrow separately with `cairosvg art/chevron.svg -o public/art/chevron.png`.

## Release candidate packages

Use Journey & saves in the pause menu to export or import a checkpoint when switching browsers or moving between the hosted and offline builds. Run `npm run test:release` to verify nested hosting and the save UI, `npm run test:route` to simulate the later campaign, and `npm run pack:release` once the build passes. See [release gates](docs/RELEASE_CHECKLIST.md). These commands never publish the game.
