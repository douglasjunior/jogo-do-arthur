---
name: heroes-and-models
description: >
  How the game looks and how its models are made: visual identity of heroes and karts, portrait likeness and caricature, materials and light, Blender scripts in `art/`, packing, and the steps to add a hero. Use when creating or changing a hero, a kart, an item, a podium, anything in `art/`, `src/models/`, `src/draw/` or `src/heroes.js`.
---

# Heroes and models

Paths are relative to `packages/game`.

| Path | Contents |
|---|---|
| `src/heroes.js` | Heroes and bots, including stable English IDs, ratings, and colors |
| `src/models/` | The finished models, pictures and places of the scenery, written by `art/pack.mjs`. Never edit them by hand |
| `src/draw/` | The engine, the views and what things are made of: `screen.js`, `models.js`, `materials.js`, and `rehearsal.js`, which draws everything once behind the loading screen (see the `heroes-and-models` skill) |

## Visual identity

**Each hero may come from a different universe. What makes them one cast is how they are made.** The Adventurer is all blocks, the Dinoboy wears a costume, and Arthur and Chester have detailed faces. These differences are wanted, so never flatten them to make everyone alike.

What every hero and kart shares:

- **Toy proportions.** The head is about half of a standing hero's height, and the hero sits high enough for the face to show over the wheel.
- **Chunky parts.** Shapes are thick, with rounded edges (soft-edged cubes for the Adventurer). Nothing is paper-thin, and every part touches what holds it up.
- **Clean, vivid colors.** Three or four main colors per hero. Skin and clothes stay plain, and patterns go on the kart. The hero stands out from the kart behind them.
- **The same finish.** Same materials, same light and a similar amount of detail. A detail too small to see from the race camera is left out.
- **Living eyes.** Eyes have a highlight, and the expression reads from a distance.

What makes each one unique:

- **The theme covers the whole kart**: bumper, hood, sides, wheels, exhausts and back. The base may change shape too, like the sleigh.
- **The back matters most**, because it is what players see during a race. Each hero must be recognizable from behind.
- **The flag color belongs to one hero.** It also marks the hero's items and lights, so compare a new color with all the others.
- Two heroes of the same kind, such as the reptiles, need different silhouettes and different kart details.

Limits:

- **Every kart collides the same way.** `collisions.js` uses one size for all, so a kart stays close to the shared outline (3.3 m wide) and its wheels keep the shared radius and width. Only light parts such as wings, tails and flags reach beyond it.
- **The flag pole bends like a fishing rod**: firm at the foot, soft at the tip. It leans back and stands behind the spoiler (`SOCKET` in `src/kart/flag.js`), so keep that spot free on every kart.
- A kart has about 50,000 triangles and one material, and only what moves is a separate piece. See [the decisions about performance](../../../docs/decisions/performance.md).
- Tracks follow the same rules: chunky shapes, vivid colors, a road whose color contrasts with the karts, a continuous barrier, and landmarks spread along the lap so that no stretch looks empty.

To check a change, compare all the heroes side by side from the front, the side and the race camera, and look at them on more than one track.

## Sculpting a recognizable face

Use this for a portrait, a caricature or a more realistic face. Read the [face workflow](../../../docs/decisions/character-faces.md) and the hero's decision file. [Arthur](../../../docs/decisions/heroes/arthur.md) is the worked example.

**Check recognition before Blender.** Approval belongs to one face and one drawing. Reuse a front the user has already chosen. Otherwise, for an iterative portrait, do steps 1 and 2 and wait for the user's response before sculpting.

1. Compare the supplied photos, stylized references and current driver separately. Identify three to five cues that carry the likeness, what to exaggerate and which existing features to keep. Keep personal references out of version control.
2. Show one upright frontal caricature as a visible image with a working link. Label it as a drawing. Ask whether the person is recognizable at first glance. Revise the drawing until the direction is accepted. A missing preview is an unresolved review. If a feature is rejected, return to the [reference comparison](../../../docs/decisions/character-faces.md#review-the-likeness-before-sculpting) for that feature and preserve the rest of the chosen face.
3. Keep the chosen front and its landmarks fixed. Use the supplied side view for depth. If a side view is missing, flag the inferred profile. A temporary color projection can help check alignment. Turn the head to see what disappears in profile.
4. Sculpt the nose, cheeks, sockets, lids, mouth and chin in Blender. Show the same face in plain clay and in color from the front, three quarters and 90 degrees. Correct missing volume in clay before refining the finish.
5. Compare with the cast at selection size. Preserve the expression while simplifying eyes, teeth and hair. Check the collar at full steering and during a celebration. Keep a single neck on the torso with its top inside the moving jaw.
6. Keep the source, vertex paint and packed game mesh reproducible. Show the final GLB in game at menu size, in profile, from the chase camera and on two tracks with different lighting. Record which features survived each check and why alternatives were dropped.

From the repository root, run the [face study](scripts/face_study.py) on a hero with `materials()` and an upright `head()`. Pass optional builders such as `waves` for hair that should appear only in the painted pass. The script writes two close-ups with the same camera and lighting. Use a fresh output folder outside the repository.

```sh
study="$(mktemp -d)"
blender -b --python-exit-code 1 -P .agents/skills/heroes-and-models/scripts/face_study.py -- arthur "$study" waves
```

## The look

**Everything is a handmade toy under one warm light.** It is never realistic, and never more realistic in one place than in another.

- **Similar finishes in every model**: glossy plastic for karts, soft vinyl for heroes, and rubber, metal, cloth and others. `finish` in `art/toolbox.py` makes them. Compare a new one with the heroes that already exist.
- **The light comes from the sun of the track, or from its moon at night.** Shadows fall away from what the player sees in the sky. The light may come from higher up in the same direction, because a sun near the horizon would throw shadows across the whole road. `src/world/suns.json` holds both, and the Blender scripts and the game read it.
- **Karts reflect the sky of their track.**
- What the game draws by itself, such as sparks, power effects and lights, takes its material from `src/draw/materials.js`.
- Wind streaks in `src/draw/wind.js` stay at the sides and top of the racing view. Each player has one instanced mesh on their own layer, with no shadows or depth writes. Keep the mirror clear and rehearse the material behind the loading screen.

## Models

`art/` has one script for each hero and, for each track, one for its scenery, one for its lap and one for its sky. The first lines of each script say how to run it. The scripts write to a folder outside the repository, which also keeps the `.blend` files.

- **A hero**: `art/<hero>.py` makes the detailed model, `art/lighten.py` makes the light copy that the game draws, and `art/pack.mjs` writes it to `src/models/`.
- **A track**: `art/layout.mjs` writes the road that the game works out, and the lap script builds the ground on it, with the light already worked out and the places of the scenery. `art/lighten_scenery.py` makes a near and a far version of the scenery. The scenery usually shares one baked picture. The town of mushrooms carries its paint on the vertices instead, which suits plain colors.
- **The shadows of a track** are in `<track>-shade`, a picture that `art/shade.py` makes with the lap. `put` and `caster` give a clear shadow, and `shade` only a soft one, for what moves. Pass `top=True` for ground seen from above and `paint=True` for lines on the road, or they get only soft light. The picture must stay under 4096 pixels on each side.
- **The podiums** come from `art/podium.py`, and the items of the powers and the trophy from `art/items.py`.
- Changing a layout, a grass width or a sun in the game means running the scripts of that track again.
- Run one Blender at a time, because it takes the whole computer.
- `pack.mjs` needs `ktx`, from KTX-Software, and `cwebp`.
- Look at every new model up close and from the race camera, inside the game, before calling it done.

## Adding a hero

Give the hero a stable English camelCase `id` in `src/heroes.js`. Add its name under that ID in the `heroes` section of each dictionary in `src/i18n/`, even when the name is the same in all three languages. Model it as in the `heroes-and-models` skill and give it a line in `art/pack.mjs`. Its voice goes in `src/sound/voices/`, and a hero without one stays quiet. Keep the same roster order for online play.
