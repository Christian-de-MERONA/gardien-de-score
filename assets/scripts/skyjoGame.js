import { TARGET_SCORE } from './constants.js';

function createId() {
    if (globalThis.crypto?.randomUUID) {
        return globalThis.crypto.randomUUID();
    }

    return `player-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export class SkyjoGame {
    constructor(state = {}) {
        const rounds = Array.isArray(state.rounds) ? state.rounds : [];
        this.state = {
            players: Array.isArray(state.players) ? state.players : [],
            rounds,
            started: Boolean(state.started) || rounds.length > 0,
            draft: state.draft ?? { scores: {}, firstToFinishId: null }
        };
        this.normaliseDraft();
    }

    static create() {
        return new SkyjoGame();
    }

    static fromJSON(value) {
        return new SkyjoGame(value);
    }

    toJSON() {
        return this.state;
    }

    get players() {
        return this.state.players;
    }

    get rounds() {
        return this.state.rounds;
    }

    get draft() {
        return this.state.draft;
    }

    get started() {
        return this.state.started;
    }

    startGame() {
        if (this.state.players.length === 0) {
            throw new Error('Ajoutez au moins un joueur avant de lancer la partie.');
        }
        this.state.started = true;
    }

    addPlayer(name) {
        if (this.state.started || this.state.rounds.length > 0) {
            throw new Error('Les joueurs ne peuvent plus être modifiés après le début de la partie.');
        }

        const trimmedName = String(name ?? '').trim();
        if (!trimmedName) {
            throw new Error('Saisissez un nom de joueur.');
        }
        if (trimmedName.length > 40) {
            throw new Error('Les noms de joueurs doivent contenir 40 caractères maximum.');
        }
        if (this.state.players.some(player => player.name.toLowerCase() === trimmedName.toLowerCase())) {
            throw new Error('Chaque joueur doit avoir un nom différent.');
        }

        const player = { id: createId(), name: trimmedName };
        this.state.players.push(player);
        this.state.draft.scores[player.id] = '';
        return player;
    }

    removePlayer(playerId) {
        if (this.state.started || this.state.rounds.length > 0) {
            throw new Error('Les joueurs ne peuvent plus être modifiés après le début de la partie.');
        }

        this.state.players = this.state.players.filter(player => player.id !== playerId);
        delete this.state.draft.scores[playerId];
        if (this.state.draft.firstToFinishId === playerId) {
            this.state.draft.firstToFinishId = null;
        }
    }

    setDraftScore(playerId, value) {
        this.assertPlayer(playerId);
        this.state.draft.scores[playerId] = value;
    }

    setDraftFirstToFinish(playerId) {
        this.assertPlayer(playerId);
        this.state.draft.firstToFinishId = playerId;
    }

    validateRound() {
        if (!this.state.started) {
            throw new Error('Lancez la partie avant de valider une manche.');
        }
        if (this.isGameOver()) {
            throw new Error('Cette partie est déjà terminée.');
        }
        if (this.state.players.length === 0) {
            throw new Error('Ajoutez au moins un joueur avant de valider une manche.');
        }

        const scores = {};
        for (const player of this.state.players) {
            const rawScore = this.state.draft.scores[player.id];
            const score = Number(rawScore);
            if (String(rawScore ?? '').trim() === '' || !Number.isInteger(score)) {
                throw new Error(`Saisissez un nombre entier pour ${player.name}.`);
            }
            scores[player.id] = score;
        }

        if (!this.state.players.some(player => player.id === this.state.draft.firstToFinishId)) {
            throw new Error('Sélectionnez le joueur arrivé en premier.');
        }

        const round = {
            number: this.state.rounds.length + 1,
            scores,
            firstToFinishId: this.state.draft.firstToFinishId
        };
        this.state.rounds.push(round);
        this.state.draft = this.createDraft();
        return round;
    }

    shouldDoubleRoundScore(round, playerId) {
        if (round.firstToFinishId !== playerId) {
            return false;
        }

        const score = round.scores[playerId] ?? 0;
        return Object.entries(round.scores).some(([otherPlayerId, otherScore]) =>
            otherPlayerId !== playerId && otherScore <= score
        );
    }

    getRoundScore(round, playerId) {
        const score = round.scores[playerId] ?? 0;
        if (!this.shouldDoubleRoundScore(round, playerId)) {
            return score;
        }
        return Math.max(0, score * 2);
    }

    getTotals() {
        const totals = Object.fromEntries(this.state.players.map(player => [player.id, 0]));
        for (const round of this.state.rounds) {
            for (const player of this.state.players) {
                totals[player.id] += this.getRoundScore(round, player.id);
            }
        }
        return totals;
    }

    getCumulativeRounds() {
        const runningTotals = Object.fromEntries(this.state.players.map(player => [player.id, 0]));
        return this.state.rounds.map(round => {
            for (const player of this.state.players) {
                runningTotals[player.id] += this.getRoundScore(round, player.id);
            }
            return {
                number: round.number,
                scores: { ...runningTotals }
            };
        });
    }

    getRankings() {
        const totals = this.getTotals();
        return this.state.players
            .map(player => ({
                ...player,
                total: totals[player.id],
                firstToFinishCount: this.state.rounds.filter(round => round.firstToFinishId === player.id).length
            }))
            .sort((first, second) =>
                first.total - second.total
                || second.firstToFinishCount - first.firstToFinishCount
                || first.name.localeCompare(second.name)
            );
    }

    isGameOver() {
        return Object.values(this.getTotals()).some(total => total >= TARGET_SCORE);
    }

    hasProgress() {
        return this.state.started || this.state.players.length > 0 || this.state.rounds.length > 0;
    }

    restart() {
        this.state.rounds = [];
        if (this.state.players.length === 0) {
            this.state.started = false;
        }
        this.state.draft = {
            scores: Object.fromEntries(this.state.players.map(player => [player.id, 0])),
            firstToFinishId: null
        };
    }

    reset() {
        this.state = {
            players: [],
            rounds: [],
            started: false,
            draft: { scores: {}, firstToFinishId: null }
        };
    }

    createDraft() {
        return {
            scores: Object.fromEntries(this.state.players.map(player => [player.id, ''])),
            firstToFinishId: null
        };
    }

    normaliseDraft() {
        const draft = this.state.draft;
        const scores = {};
        for (const player of this.state.players) {
            scores[player.id] = draft.scores?.[player.id] ?? '';
        }
        this.state.draft = {
            scores,
            firstToFinishId: this.state.players.some(player => player.id === draft.firstToFinishId)
                ? draft.firstToFinishId
                : null
        };
    }

    assertPlayer(playerId) {
        if (!this.state.players.some(player => player.id === playerId)) {
            throw new Error('Joueur inconnu.');
        }
    }
}
