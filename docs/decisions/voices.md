# Voices of the heroes

- **In a race, a hero speaks in two moments only: when they hit someone and when they get hit.** These are also the moments when the driver raises an arm or tumbles, so the sound explains what the player sees.
- **The hero also cheers when the player confirms them in the menu**, as if happy to be chosen.
- **The family approved all the voices**, two cheers and two cries for each of the 11 heroes.
- **There are no words.** The game has three languages, and a cheer or a cry works in all of them.
- **Each moment has two sounds, which take turns.** A single one tires quickly in a race with many powers.
- **The voices are audio files, the only ones of the game.** Voices drawn by code sounded like a machine.
- **They download with the hero, but the hero does not wait for them.** A race can start without a voice, but not without a kart.
- **The files have the same loudness, except the growls, and the game has one volume for all.** Loudness is measured above 350 Hz, because the speaker of a tablet plays little below that. `art/voices.py` does it for any new voice.
- **The growls of the dinosaurs are 2.5 to 5 dB above the others.** With the same measure as a scream they sounded weaker, because the ear hears low sounds less, and the music and the engine cover them.
- **In a race, a voice is 6 to 7 dB above the music and the engine.** At 4 dB the music covered it on the busiest parts. The rocket and the green light stay as loud as a voice.
- **The bang comes first, then who got hit, then who hit them.** Together they were one confused noise.
- **One mouth per kart.** A comet can hit four karts in a second, and four cheers over each other sound like a fault. Getting hit cuts a cheer short.
- **The rules send one event for every hit, `struck`.** Before it, each power told its hits in its own way, and the boomerang and the giant never said who was hit. It also reaches the other devices of a room.
- **Nutella barks.** She is a dog, and a first version that meowed came from not reading her file.
- **The dinosaurs have a call each**: hoarse barks and throat clicks for Velocicar, a mocking croak for Kartodactyl, and a hollow honk with wet clicks for Spinokart. A generic roar made all of them sound like a lion or a bear.
- **The voice of Arthur is invented for now.** The family will record the real one later, and it takes the place of these files.
- **Astrocar speaks over his helmet radio**, with a short burst of static at both ends and a beep that rises when he hits someone and falls when he gets hit. His face is hidden, so the radio says who he is. The beep stands apart from the voice and above it, because it disappeared when it touched the last vowel.
- **When the sounds of a person do not match, make them all in one recording.** Made one by one, the sounds of Astrocar seemed to be four different men.
