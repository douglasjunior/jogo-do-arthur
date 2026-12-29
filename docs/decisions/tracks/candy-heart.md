# Candy Heart: why it is the way it is

## Two versions of each sweet

The first Blender version merged the whole scenery into one shape with very few triangles, so that it would run at 60 frames per second on a tablet. It did, but the gumdrops had flat sides and black stains, the lollipops had corners, and the stripes of the start gate were jagged. Packing the files was not the cause: the picture was the same before and after it.

What passes close to the player has to look good, and what is far away can be simple. A merged shape cannot do that, so each sweet became a shape of its own, with a detailed version near the player and a simple one beyond. The graphics chip keeps each shape once and repeats it, so the files also became smaller.

- **The versions change at 100 m.** At 60 m the player could see a sweet change on the way to it. The longer distance and the rounder hills cost about 6% more triangles.
- **The gumdrop hills are equally round in both versions.** They are so large that their outline shows from any distance.
- **The start gate gets the detailed version too.** It is the piece that stands out the most. Each stripe is a shape of its own, because stripes painted on the triangles or kept in a picture were jagged up close.
- **The sweets take their light while the game draws them.** The light worked out in Blender depended on where each one stands, which would need a copy of each. The ground never moves or repeats, so it keeps the light from Blender.
- **The sweets are a little darker than their colors.** Under the sun of this track, white ones lost their shape.

## Light

- **The light comes from the lollipop sun.** It used to come from almost the opposite side, to keep the faces on the podium bright, and the shadows fell toward the sun. The faces are still bright enough with the light of the sky.
- **The sun is 12 degrees above the horizon and its light comes from 42.** At 12 degrees, the shadow of a kart would be almost five times its height.
- **The face of the sun has a lamp of its own in the picture of the sky.** The light comes from behind it, so it would be dark.

## How many sweets

- **The original game is the reference for the amount.** Spreading them 17 m apart left 176 and the track looked poor. With the original places, only those that grew into each other are left out: 251 of 294 remain.
- **The candies of the wall have a gap between them, as in the original.** Touching each other, they were twice as many and made the scenery look crowded.

## Slower devices

A browser does not say how fast a device is. If one needs help, the distance of the detailed version can shrink according to the frame rate measured during the race, so that no sweet disappears. It is not done, because no device tested so far needed it.
