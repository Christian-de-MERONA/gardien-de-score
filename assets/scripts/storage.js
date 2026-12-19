import { SkyjoGame } from './skyjoGame.js';

const STORAGE_KEY = 'skyjo-score-tracker:v1';
const LEGACY_STORAGE_KEY = 'skyjo';

function getLatestLegacyGame(data) {
    if (data?.game2025) {
        return data.game2025;
    }

    const skyjo = data?.skyjoGame;
    if (skyjo?.latestGame && skyjo.games?.[skyjo.latestGame]) {
        return skyjo.games[skyjo.latestGame];
    }

    return null;
}

function migrateLegacyGame(data) {
    const legacyGame = getLatestLegacyGame(data);
    if (!legacyGame || !Array.isArray(legacyGame.players)) {
        return null;
    }

    const players = legacyGame.players.map((name, index) => ({
        id: `legacy-player-${index + 1}`,
        name: String(name)
    }));
    const playerIds = new Map(players.map(player => [player.name, player.id]));
    const legacyRounds = Array.isArray(legacyGame.rounds)
        ? legacyGame.rounds
        : Object.values(legacyGame.rounds ?? {});

    const rounds = legacyRounds.map((round, index) => {
        const scores = {};
        let firstToFinishId = null;

        for (const player of players) {
            const legacyScore = round.scores?.[player.name] ?? round[player.name];
            if (legacyScore === undefined) {
                return null;
            }
            const score = typeof legacyScore === 'object' ? legacyScore.score : legacyScore;
            if (!Number.isInteger(Number(score)) || Number(score) < 0) {
                return null;
            }
            scores[player.id] = Number(score);
            if (typeof legacyScore === 'object' && legacyScore.firstToFinish) {
                firstToFinishId = player.id;
            }
        }

        if (typeof round.firstToFinish === 'string') {
            firstToFinishId = playerIds.get(round.firstToFinish) ?? null;
        }
        if (!firstToFinishId) {
            return null;
        }

        return { number: index + 1, scores, firstToFinishId };
    }).filter(Boolean);

    return new SkyjoGame({ players, rounds });
}

export class GameStorage {
    constructor(storage = globalThis.localStorage) {
        this.storage = storage;
    }

    load() {
        if (!this.storage) {
            return SkyjoGame.create();
        }

        const savedGame = this.storage.getItem(STORAGE_KEY);
        if (savedGame) {
            try {
                return SkyjoGame.fromJSON(JSON.parse(savedGame));
            } catch {
                return SkyjoGame.create();
            }
        }

        const legacyGame = this.storage.getItem(LEGACY_STORAGE_KEY);
        if (legacyGame) {
            try {
                return migrateLegacyGame(JSON.parse(legacyGame)) ?? SkyjoGame.create();
            } catch {
                return SkyjoGame.create();
            }
        }

        return SkyjoGame.create();
    }

    save(game) {
        if (!this.storage) {
            return;
        }
        this.storage.setItem(STORAGE_KEY, JSON.stringify(game.toJSON()));
    }
}
