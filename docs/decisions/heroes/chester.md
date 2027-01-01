# Chester

A rocker in a kart made of stage gear. He stands for a real singer, so whoever knows the singer should recognize him at a glance.

## The face

The [portrait review](../character-faces.md) started with photos, stylized portraits and the existing driver. The approved front keeps the wide jaw tapering to the original chin, the black frames under angled brows, large ears with black plugs and a centered stud below the mouth. The blond mohawk identifies Chester from behind. Broad, swept locks bring the crest down while keeping its silhouette visible from the chase camera.

**The mouth rests closed.** One raised corner made the smile look crooked. Leveling the corners still left a strained expression, even with sculpted lips. In the smiling reference the cheeks rise and the eyes narrow too. The rest of the chosen face is relaxed, so the mouth was redrawn from the relaxed references alone. A thin upper lip, a fuller center on the lower lip and short, level corners keep that expression at menu size. The crease and both lips are part of the face mesh.

In profile the bridge leads to a rounded tip with a nearly level underside. The upper lip projects slightly and the jaw slopes up toward the ear. Check these shapes in clay without the glasses. The driving pose tilts the whole head together. One neck stays on the torso with its rim inside the jaw when steering or celebrating.

## Reproducing the face

Run from the repository root with Blender 5.3.1, its bundled NumPy, Node 24 and KTX-Software. The first command after creating the folder renders the upright face in clay and in color. The last command replaces the packed Chester model in the game.

```sh
out="$(mktemp -d)"
blender -b --python-exit-code 1 -P .agents/skills/heroes-and-models/scripts/face_study.py -- chester "$out" glasses mohawk
blender -b --python-exit-code 1 -P art/chester.py -- "$out"
blender -b --python-exit-code 1 -P art/lighten.py -- "$out" chester 70000 0.01
node art/pack.mjs "$out" chester
```

The 70,000 triangle budget applies before hidden faces are removed. Use a bake reach of 0.01 m because the usual 0.03 m starts inside the nose. The packed head has 13,514 triangles. The whole model with four wheels has 43,095 triangles and uses the same two materials and texture sizes as before.

## The kart

- **No guitar.** The first kart had one across the bumper, but he is a singer.
- **The bumper has the mesh of a microphone** and keeps the shape of a bumper. A whole microphone lying there was rejected as tacky.
- The studs on the spoiler are the only ones. More decoration would be too much.
