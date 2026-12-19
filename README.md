# Skyjo Score

A dependency-free score tracker for Skyjo game nights. Add players, validate each round, record the first player to finish, and follow cumulative scores on a chart. The game ends when a player reaches 100 cumulative points, with a fullscreen final ranking.

## Run locally

The app uses JavaScript modules, so serve the repository with a static HTTP server rather than opening `index.html` directly:

```bash
python3 -m http.server 8000
```

Then open [http://localhost:8000](http://localhost:8000).

The current game and unvalidated round entries are saved in browser local storage. Refreshing during a game asks for confirmation before leaving the page.
