# Wizard's Gamble

A two-player dice duel by GrayRose Creations Games. Roll to charge your power, play cards to bend the odds, and set before you overcharge.

The rules, bots and pixel art are here. The screens are not built yet, so there is no site to deploy.

Needs Node.js 22.12 or newer.

| Command | What it does |
| --- | --- |
| `npm install` | Installs the project |
| `npm test` | Checks the rules, cards and bots |
| `npm run simulate` | Plays bots against each other, then tests how strong each card is |

The rules come from "Wizard's Gamble - Consolidated Game Design Document" in Google Drive.

- `src/data/cards.ts`: the 14 cards
- `src/rules/match.ts`: the rules
- `src/rules/bots.ts` and `src/rules/odds.ts`: the four bot levels
- `public/`: two-frame pixel art for the wizards, dice and beams
