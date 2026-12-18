# Remnant: Ten Minutes to Doomsday

A single-player 2D strategy game in plain HTML/JS (no build step). Open `index.html` in a browser.

You govern a primitive people (tents, fire, hunting). In exactly ten minutes an apocalypse arrives, chosen at random each game: plague, cataclysm (supervolcano), impact (comet), or alien invasion. Get at least 10% of the population through it.

- `data.js`: 116 technologies across Civilization, Science & Space, Faith, Fortify, Medicine, and Military, plus clue texts and omens.
- `game.js`: simulation (research, meters, events, setbacks, council decisions, edicts, clue puzzles, survival scoring) and UI.
- `render.js`: canvas scene of the evolving settlement, sky omens, and doomsday endings.

## Routes
- **Exodus**: Ark Launch (needs Biocontainment Labs vs plague and Orbital Defense vs invasion).
- **Faith**: The Remnant Covenant; only works if faith is 60+ at the end, and scales with obedience in Covenant tests.
- **Fortify**: underground cities, biodomes, deep vaults. A broad hedge.
- **Medicine**: Universal Vaccine and friends. Strong vs plague only.
- **Military**: orbital defense and directed-energy weapons. Strong vs invasion.
- **Deflection**: Kinetic Impactor + Nuclear Arsenal vs an impact.

Clues come from Star Lore, Seers, Germ Theory, Seismograph, Radio Telescope, Asteroid Tracking, Prophets, Watchmen, and Signals Intelligence. Decode them yourself (cipher, anagram, number lock; research slows to 30% while you do) or assign scholars (costs research).
