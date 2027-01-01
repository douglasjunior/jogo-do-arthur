# Arthur

A judo fighter in a white uniform, in a kart dressed like him. He stands for a real boy, so his family should recognize him at a glance.

## Reproducing the face

Follow the [face workflow](../character-faces.md). Run commands from the root, one Blender process at a time. The setup used Blender 5.3.1 with its bundled NumPy, Node 24 and KTX-Software. The door lettering in the existing kart script uses the macOS Hiragino font. The game reads the packaged GLB alone.

### How the likeness was chosen

The first 3D attempts missed the expression. A single frontal caricature settled the likeness before the next sculpt. The chosen drawing fixed the eye spacing, lifted cheeks, uneven smile and curl over the forehead.

The painted front looked convincing even on a shallow head. Turning it sideways exposed the missing nose projection. The side reference guided the bridge, tip and wings. A plain white render made it possible to judge the lids, cheeks, mouth and chin independently of the paint. The final comparison with the cast kept the preferred face from option B and gave its features the rounded relief of option D.

### Design and relief

A portrait with painted eyes and individual teeth looked convincing from the front. Beside the other drivers, the change in finish drew more attention than the expression. Keep the spacing of the eyes, the nose in profile, the slightly uneven smile and the hook in the fringe. Use the rounded shapes and highlights of the rest of the cast.

1. In `art/arthur.py`, `FACE` sets the head width and the front and back depths. Drawing rows increase toward the chin. Each unit is 0.00156 game meters. Positive game Z points forward. `nose_profile()` interpolates the sections of `NOSE` from the bridge to the tip and wings. Check where each wing joins the cheek in side light.
2. `face_shell()` shapes the cheeks, sockets, chin and nose. Keep a copy of its surface before cutting the mouth. `cut_smile()` follows that curve and rounds the opening with a voxel remesh. `smile()` uses the same curve to seat a continuous strip of teeth behind the upper lip. The tongue should show only below the teeth.
3. The whites sit in the sockets. The iris, pupil and two highlights follow the curvature of each eye. `upper_lid()` finds where the white meets the face along each ray, so the rim touches both. In profile check how far the pupil projects. Use vertex color for the cheek tint and mouth shading. The head needs no portrait texture or external color grid.
4. `waves()` shapes the cap, broad locks and loose curl. The rear silhouette matters in the race. The menu looks down on the driver, so `driving_head()` raises the chin 5.8 degrees about (0, 2.22, −0.30). The animation pivot stays at (0, 2.05, −0.30).
5. Two overlapping neck pieces produced a step above the collar when one rotated with the head. `neck()` now belongs to the torso. A straight neck still looked like a pipe under a ball, so it curves out into the jaw and into the shoulders. Keep it close to round about the pivot, or the joint changes shape while steering. The collar is one band around the nape, because two loose ends behind the head left points and a gap in plain view of the race camera. Inspect the joint from every side, at full steering and with the arm raised.

### Inspecting the sculpt

```sh
out="$(mktemp -d)"
blender -b --python-exit-code 1 -P .agents/skills/heroes-and-models/scripts/face_study.py -- arthur "$out" waves
```

Compare `arthur-clay.png` and `arthur-painted.png`. The clay pass hides the hair and replaces the materials with one matte finish. Look for the projecting nose, curved lids and the smile turning into the cheek at 90 degrees. Compare the colored head at selection size with Chester, Dinoboy, Night Monkey and Santa Claus.

### Packing and checking

Give the face a larger share of geometry with `fine = 4.35`. Use `texture_scale = 1.5` for the face, 1.65 for the whites and highlights and 1.85 for the irises and pupils. This reserves pixels for small features during UV projection. Check the door lettering, hair and collar for lost detail.

```sh
out="$(mktemp -d)"
blender -b --python-exit-code 1 -P art/arthur.py -- "$out"
blender -b --python-exit-code 1 -P art/lighten.py -- "$out" arthur 70000 0.01
node art/pack.mjs "$out" arthur
```

The last command updates `packages/game/src/models/arthur.glb`. The budget of 70,000 applies before hidden faces are removed. The 0.01 m reach keeps nearby surfaces from baking over the nostrils. The approved build had 9,724 head triangles, 41,549 with the kart and four wheels, and 1,868,584 bytes. The body color map stayed at 2048 × 2048. Treat these as comparison values, since mesh simplification and packing can vary.

Compare the packed result on `clouds` and `candy`. First use the regular selection and race cameras. Check the profile with a temporary close camera, then return to the normal camera. Review changes to the actual asset independently of development-only camera positions. Neither the pose nor the vertex paint needs a change in game logic.

## The kart

- It wears the uniform: the crossed jacket and the tied belt on the back, which players see during the race, and a belt around the bumper.
- The exhausts are bamboo, and the sides say judo in Japanese.
