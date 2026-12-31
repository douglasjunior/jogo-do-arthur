# Arthur

A judo fighter in a white uniform, in a kart dressed like him. He stands for a real boy, so his family should recognize him at a glance.

## Reproducing the face

Follow the [face workflow](../character-faces.md). Run commands from the root, one Blender process at a time. The setup used Blender 5.3.1 with its bundled NumPy, Node 24 and KTX-Software. The door lettering in the existing kart script uses the macOS Hiragino font. The game reads the packaged GLB alone.

### Design and relief

1. The front design fixed the round upper lids, lower lids raised by the cheeks, fine brows, slightly uneven smile with small teeth, ears and the loose hook in the fringe. The supplied side view set the nose and lip projection. An additional generated side study helped check the transition at the cheek.
2. In `art/arthur.py`, `FACE` records the width and front and back depths of the head. Each drawing unit is 0.00156 game meters. Y in the drawing increases downward. The chin is near row 1070. Positive game Z faces forward. The bridge and tip in `NOSE` use positive distances toward the viewer.
3. The first painted front hid a shallow bridge. The nose now uses 17 horizontal sections with samples at 0, 21, 39, 54, 68, 79 and 89 units from the center on each side. `nose_profile()` rounds the sections. `sculpt()` varies the blend width around the wings at row 778 and recesses the nostrils near row 801. A fixed-width blend left a sharp vertical edge. Changing depth preserved the approved front registration.
4. A regular row of separate teeth made the smile look rigid. Here the lids, lips, cheek lift, mouth recess and dimples are geometry on one continuous surface. The irises, catchlights and visible teeth are painted. This supports a fixed expression while the head turns. It does not provide a moving jaw or independent gaze.
5. `waves()` builds a cap, crown, tapered locks and the loose curl. The rear silhouette matters in the race. The menu looks down on the driver, so `driving_head()` raises the chin 5.8 degrees about the posing center at (0, 2.22, −0.30). The exported animation pivot remains at (0, 2.05, −0.30).

### Paint and inspection

The checked-in paint is enough to rebuild the model. `art/arthur-paint.npz` has 516 height rings, 752 angles in radians and an array of 516 × 752 × 3 sRGB bytes. The front is sampled more densely. Keep the angles, heights and colors in matching order. Editing the depths with the same front rings preserves registration.

To reproduce the original sampling, use the approved 1254 × 1254 illustrated front outside the repository. The optional [sampler](../../../.agents/skills/heroes-and-models/scripts/arthur_paint.py) aligns the design at (630, 620) with a roll of about 2.8 degrees, blends the temples and jaw into the base skin and restores the smile and eye highlights for the overhead light. It writes a fresh candidate without overwriting existing work. A different design needs its own registration, masks, palette and landmarks. The example invokes the normal study on the existing model. Compare the candidate before deliberately replacing its paint.

```sh
tools=.agents/skills/heroes-and-models/scripts
out="$(mktemp -d)"
blender -b --python-exit-code 1 -P "$tools/face_study.py" -- arthur "$out" waves
# Optional, only when sampling the original illustration again.
blender -b --python-exit-code 1 -P "$tools/arthur_paint.py" -- "$FRONT_PNG" "$out/candidate.npz"
```

Compare `arthur-clay.png` and `arthur-painted.png`. The clay pass hides the hair and replaces color with a single matte material. Look for the rounded tip, recessed nostril, curved eyelid rims, upper lip ahead of the lower lip, and the smile turning into the cheek at 90 degrees. Preserve the approved front while fixing the side.

### Packing and checking

`fine = 6.5` gives the face a larger share of geometry. The first compact bake blurred the eyes and teeth. `texture_scale = 2.7` enlarges the face only for UV projection. `lighten.py` restores the positions before baking. The other pieces share the remaining area. Check the lettering on the kart, the hair and the seam at the neck as well as the face.

```sh
out="$(mktemp -d)"
blender -b --python-exit-code 1 -P art/arthur.py -- "$out"
blender -b --python-exit-code 1 -P art/lighten.py -- "$out" arthur 70000 0.01
node art/pack.mjs "$out" arthur
```

The last command updates `packages/game/src/models/arthur.glb`. The budget of 70,000 applies before hidden faces are removed. The 0.01 m reach keeps nearby surfaces from baking over the nostrils. The approved build had 12,360 head triangles, 42,465 with the kart and four wheels, and 1,935,664 bytes. The body color map stayed at 2048 × 2048. Treat these as comparison values, since mesh simplification and packing can vary.

Compare the packed result on `clouds` and `candy`. First use the regular selection and race cameras. Check the profile with a temporary close camera, then return to the normal camera. Review changes to the actual asset independently of development-only camera positions. Neither the pose nor the vertex paint needs a change in game logic.

## The kart

- It wears the uniform: the crossed jacket and the tied belt on the back, which players see during the race, and a belt around the bumper.
- The exhausts are bamboo, and the sides say judo in Japanese.
