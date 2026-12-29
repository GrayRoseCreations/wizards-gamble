# Wizard's Gamble

A two-player dice duel by GrayRose Creations Games. Roll to charge your power, play cards to bend the odds, and set before you overcharge.

Needs Node.js 22.12 or newer.

| Command | What it does |
| --- | --- |
| `npm install` | Installs the project |
| `npm run dev` | Runs the game and prints addresses for this computer and for phones on the same Wi-Fi |
| `npm test` | Checks the rules, cards, bots and online play |
| `npm run simulate` | Plays bots against each other, then tests how strong each card is |
| `npm run build` | Makes the finished site in `dist/` |
| `python3 tools/draw_art.py` | Redraws all pixel art in `public/`. Needs Pillow |

The rules come from "Wizard's Gamble - Consolidated Game Design Document" in Google Drive.

All sounds and music are made in code, in `src/audio/`.

Online play uses the Firebase project shared by all Game Hub games. Its settings and database rules live in the `killer-escape` repo. The host's device runs the match.

Every push to `main` deploys the site to GitHub Pages. This needs Settings > Pages > Source set to "GitHub Actions".
