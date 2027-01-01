# Making a recognizable face for the kart

Use this with the [heroes and models skill](../../.agents/skills/heroes-and-models/SKILL.md). The goal is for a player to recognize the character at selection size and in motion. [Arthur](heroes/arthur.md) gives a concrete example, including his sculpted features, profile and build settings.

## Establish the likeness

Choose the expression first. Compare a neutral front view with the smiling one. Record a few differences that carry the likeness, such as the amount of upper iris covered by the lid, which mouth corner rises, the gap between the lips and the shape of the hairline. Choose which features to exaggerate. For a more realistic face keep the measured proportions and preserve asymmetry. For a caricature exaggerate one or two cues and keep the rest consistent.

A useful set of views has the full head, the camera at eye level and similar distances. Level the line through the pupils. Mark the brow, base of the nose, lip opening, chin and ears at one scale on all views. Allow for changes in expression and perspective between references. Keep original photos and personal information out of the repository and the exported scene. Choose skin and hair colors alongside the other drivers.

A sketch or a generated image can settle the direction before the sculpt. The built-in image tool produced the two design studies for Arthur. Here are prompts to adapt for another character. Replace the bracketed descriptions with observable features.

> Design a single front view of an original animated kart character based on the supplied references. Preserve [eye shape and spacing], [particular smile, cheeks and dimples], [nose and chin], [ears] and [hair silhouette]. Emphasize [one or two traits] gently. Use simplified sculpted forms, a little asymmetry, soft vinyl and a diffuse neutral light. Show the full upright head at eye level with an almost orthographic camera, on a plain background. Keep the expression natural. No lettering, heavy lip outline or repeated row of identical teeth.

> Turn this approved design to a strict 90-degree side view. Keep the same expression, age, proportions and haircut. Use the supplied side view for the forehead, bridge, tip, visible nostril, lips and chin. Show one eye. Keep the same scale, soft light and level camera.

Save the accepted direction outside the repository. If the front is already right, compare the next edit against it. A newly generated side view can invent features. Resolve those differences against the supplied profile.

## Build the volume before judging the finish

Use the game's coordinates, with X to the right, Y up and positive Z toward the nose. Work upright. Give the head its driving pose after the likeness is settled.

1. Lay out horizontal sections from crown to chin. The front view gives each half width. The profile gives the front and back depths. Connect the rings, close both ends and check outward normals. Keep the ears, jaw and back of the skull visible in a side view.
2. Recess the sockets. Bring the rounded eye forward inside each socket and wrap the upper and lower lids over it. Sculpt the upper fold and the small rise below the eye caused by a smile.
3. Trace the bridge, rounded tip, underside and short groove above the upper lip. Sample depth from the centerline across each wing into the cheek. Blend the wing into the side wall and recess the nostrils. Check that the cheek leaves room to see the wing in profile.
4. Shape the cheek, dimple, upper lip, opening and lower lip together. Turn the corners back around the face. In profile check the offset between the two lips, the indentation below the mouth and the chin. For a fixed expression a shallow recess can carry a small painted glimpse of teeth. An opening mouth or moving gaze needs separate geometry or animation controls.
5. Block the hair with a cap. Shape the part, bangs, temple locks and nape in three dimensions. Use tapered sections along curves. Reserve fine strand color and grooves for the bake. Check the back under the flag and above the seat.

Compare the result with the other drivers early. If a portrait looks too lifelike next to them, keep its landmark spacing and silhouette. Build the eyelids, curved eyes, catchlights and brows as rounded parts. Recess a single band of teeth behind the lip. Use broad locks and a few color transitions in the hair. Bake these pieces into the existing animated head.

## Inspect without paint

Run the skill's [study script](../../.agents/skills/heroes-and-models/scripts/face_study.py) from the repository root. The first argument is an art module name. Further names after the output folder are optional builders for the painted pass. The default close framing fits Arthur. Adjust camera height, view spacing and orthographic scale together for a different head size.

```sh
study="$(mktemp -d)"
blender -b --python-exit-code 1 -P .agents/skills/heroes-and-models/scripts/face_study.py -- arthur "$study" waves
```

The two PNGs share a mesh, an orthographic camera, soft lights and angles of 0°, about 61° and 90°. The clay pass removes material colors and the optional hair pieces. View the two renders at the same size. A successful clay pass shows the eye sockets, planes of the nose, mouth recess and chin without any drawn edges. Also check the whole head from behind.

| Symptom | First change to test |
|---|---|
| Front matches, profile looks flat | Preserve front spacing. Change depth at the bridge, tip, cheeks, lips and chin. |
| Straight line down the side of the nose | Vary the blend width with height. Round the wing into the cheek. |
| Teeth dominate or look pasted on | Reduce the visible strip, recess it, lift the cheek and compare the corners. |
| Eyes look like decals at an angle | Check the curved eye surface, the lid rims and overlap in the socket with paint off. |
| Face looks sharp in Blender and soft in the game | Inspect the packed color map. Try a larger UV share for the face and inspect the rest of the kart for lost detail. |
| A step appears at the collar as the head turns | Build one neck with the torso. Make sure the upper rim stays inside the jaw under steering and celebration poses. |
| Expression changes in the menu | Check the camera height, chin angle and shadows with the actual kart. Keep the neck pivot in place. |

## Transfer the design and check the game

For a sculpted face, use materials for the separate parts and apply vertex colors to the cheeks, nose and mouth cavity. Check the glints in the packed model at selection size.

For a painted portrait, register the approved illustration to the mesh with the eye line, nose base and smile corners. Sample its color on the curved front, taper the influence before the temples, hairline and jaw, and blend into the base material. Keep the lighting soft in the source so a painted shadow will not fight the track light. Check gaze and teeth at menu size. The optional [portrait sampler](../../.agents/skills/heroes-and-models/scripts/arthur_paint.py) writes a grid of angles, heights and RGB samples for the painted study. Its landmarks are specific to that illustration. The sculpted Arthur uses procedural color. Adapt the grid, masks, colors and highlights before using it for a different head.

Use `fine` to reserve triangles where the shape needs them and `texture_scale` to reserve pixels during UV projection. These affect different stages. Larger UV islands leave less space for the other pieces. Start with the shared defaults and change only what an actual comparison warrants. Bake with `art/lighten.py`, then pack with `art/pack.mjs`. Keep editable scenes and private input art outside the tracked files. Commit the source, necessary paint data and finished model together when publishing is requested.

Compare the **packed** model with the sculpt. Inspect the front, three-quarter view, profile, rear silhouette, kart selection and race camera. Try both warm and cool tracks. Check the animation pivots, material count, texture dimensions, bytes and triangle total including all four wheels. Run the project checks in [AGENTS.md](../../AGENTS.md). Record device and renderer if reporting frame rate. Triangle counts and a browser capture alone cannot establish mobile performance.
