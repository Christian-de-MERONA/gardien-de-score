# Skyjo Score

A dependency-free, mobile-first score tracker for Skyjo game nights. Start from the welcome banner, add players, and move between the compact round form and chart with tabs. Each round-form row combines the player’s ascending total, round-score input, and First radio button. Home or the setup **Menu** button returns to the banner without losing the saved game. The game ends when a player reaches 100 cumulative points, with a page-filling final ranking overlay.

Selecting a score field opens a bottom numeric keypad with digits, a positive/negative toggle, backspace, and Done. Negative whole-number scores are supported, including on the signed chart.

The first player to finish has their round score doubled when it is equal to or higher than any other player’s score. A strictly lowest first-finisher score is not doubled.

## Run locally

The app uses JavaScript modules, so serve the repository with a static HTTP server rather than opening `index.html` directly:

```bash
python3 -m http.server 8000
```

Then open [http://localhost:8000](http://localhost:8000).

The current game and unvalidated round entries are saved in browser local storage. Refreshing during a game asks for confirmation before leaving the page.
