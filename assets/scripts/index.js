import { TARGET_SCORE, getPlayerColor } from './constants.js';
import { ScoreChart } from './chart.js';
import { GameStorage } from './storage.js';

function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, character => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#039;'
    })[character]);
}

function element(id) {
    return document.getElementById(id);
}

export class SkyjoApp {
    constructor() {
        this.storage = new GameStorage();
        this.game = this.storage.load();
        this.elements = {
            newGame: element('new-game'),
            playerForm: element('player-form'),
            playerName: element('player-name'),
            playerList: element('player-list'),
            setupError: element('setup-error'),
            setupHint: element('setup-hint'),
            gameSection: element('game-section'),
            roundNumber: element('round-number'),
            roundTitle: element('round-title'),
            gameStatus: element('game-status'),
            roundForm: element('round-form'),
            scoreFields: element('score-fields'),
            roundError: element('round-error'),
            gameOverMessage: element('game-over-message'),
            showScoreboard: element('show-scoreboard'),
            historySection: element('history-section'),
            totalsGrid: element('totals-grid'),
            historyList: element('history-list'),
            chartSection: element('chart-section'),
            scoreChart: element('score-chart'),
            chartLegend: element('chart-legend'),
            scoreboard: element('scoreboard'),
            scoreboardSubtitle: element('scoreboard-subtitle'),
            scoreboardList: element('scoreboard-list'),
            scoreboardClose: element('scoreboard-close'),
            scoreboardRestart: element('scoreboard-restart'),
            toast: element('toast')
        };
        this.chart = new ScoreChart(this.elements.scoreChart, this.elements.chartLegend);
        this.toastTimeout = null;
        this.bindEvents();
        this.render();
        this.persist();
    }

    bindEvents() {
        this.elements.playerForm.addEventListener('submit', event => {
            event.preventDefault();
            this.addPlayer();
        });
        this.elements.playerName.addEventListener('input', () => this.clearSetupError());
        this.elements.playerList.addEventListener('click', event => this.removePlayer(event));
        this.elements.roundForm.addEventListener('submit', event => {
            event.preventDefault();
            this.validateRound();
        });
        this.elements.scoreFields.addEventListener('input', event => this.updateDraft(event));
        this.elements.scoreFields.addEventListener('change', event => this.updateDraft(event));
        this.elements.newGame.addEventListener('click', () => this.requestNewGame());
        this.elements.showScoreboard.addEventListener('click', () => this.showScoreboard(true));
        this.elements.scoreboardClose.addEventListener('click', () => this.hideScoreboard());
        this.elements.scoreboardRestart.addEventListener('click', () => this.requestNewGame());
        document.addEventListener('keydown', event => {
            if (event.key === 'Escape' && !this.elements.scoreboard.hidden) {
                this.hideScoreboard();
            }
        });
        window.addEventListener('beforeunload', event => this.confirmRefresh(event));
    }

    addPlayer() {
        try {
            this.game.addPlayer(this.elements.playerName.value);
            this.elements.playerName.value = '';
            this.clearSetupError();
            this.persist();
            this.render();
            this.elements.playerName.focus();
        } catch (error) {
            this.showSetupError(error.message);
        }
    }

    removePlayer(event) {
        const button = event.target.closest('[data-remove-player]');
        if (!button) {
            return;
        }

        try {
            this.game.removePlayer(button.dataset.removePlayer);
            this.persist();
            this.render();
        } catch (error) {
            this.showToast(error.message, true);
        }
    }

    updateDraft(event) {
        const scoreInput = event.target.closest('[data-score-player]');
        const finishInput = event.target.closest('[data-first-finisher]');
        try {
            if (scoreInput) {
                this.game.setDraftScore(scoreInput.dataset.scorePlayer, scoreInput.value);
            } else if (finishInput) {
                this.game.setDraftFirstToFinish(finishInput.value);
            } else {
                return;
            }
            this.clearRoundError();
            this.persist();
        } catch (error) {
            this.showRoundError(error.message);
        }
    }

    validateRound() {
        try {
            const round = this.game.validateRound();
            this.persist();
            this.render();
            if (this.game.isGameOver()) {
                this.showScoreboard(true);
            } else {
                this.showToast(`Round ${round.number} validated. Let’s play the next one!`);
            }
        } catch (error) {
            this.showRoundError(error.message);
        }
    }

    requestNewGame() {
        if (this.game.hasProgress() && !window.confirm('Start a new game? This will erase the current players and scores.')) {
            return;
        }

        this.game.reset();
        this.persist();
        this.hideScoreboard();
        this.render();
        this.showToast('A fresh game is ready.');
    }

    confirmRefresh(event) {
        if (!this.game.hasProgress()) {
            return;
        }
        event.preventDefault();
        event.returnValue = '';
    }

    render() {
        const players = this.game.players;
        const rounds = this.game.rounds;
        const totals = this.game.getTotals();
        const gameOver = this.game.isGameOver();

        this.renderPlayers(players, rounds.length === 0);
        this.renderGame(players, rounds, totals, gameOver);
        this.renderHistory(players, rounds, totals);
        this.renderChart(players, rounds);

        if (gameOver && this.elements.scoreboard.hidden) {
            this.showScoreboard();
        }
    }

    renderPlayers(players, canEdit) {
        this.elements.playerForm.hidden = !canEdit;
        this.elements.setupHint.textContent = canEdit
            ? 'Add at least one player to get started. You can add as many as you like.'
            : 'Players are locked after the first round is validated.';
        this.elements.playerList.innerHTML = players.length === 0
            ? '<li class="muted">No players yet — add your first player above.</li>'
            : players.map((player, index) => `
                <li class="player-chip">
                    <span class="player-dot" style="background:${getPlayerColor(index)}"></span>
                    <span>${escapeHtml(player.name)}</span>
                    ${canEdit ? `<button class="remove-player" type="button" data-remove-player="${escapeHtml(player.id)}" aria-label="Remove ${escapeHtml(player.name)}">×</button>` : ''}
                </li>
            `).join('');
    }

    renderGame(players, rounds, totals, gameOver) {
        this.elements.gameSection.hidden = players.length === 0;
        if (players.length === 0) {
            return;
        }

        const highestTotal = Math.max(0, ...Object.values(totals));
        const displayedRound = gameOver ? rounds.length : rounds.length + 1;
        this.elements.roundNumber.textContent = String(displayedRound).padStart(2, '0');
        this.elements.roundTitle.textContent = gameOver ? 'Final scores are in' : `Round ${rounds.length + 1}`;
        this.elements.gameStatus.textContent = `Highest total: ${highestTotal} / ${TARGET_SCORE}`;
        this.elements.roundForm.hidden = gameOver;
        this.elements.gameOverMessage.hidden = !gameOver;

        if (!gameOver) {
            this.renderScoreFields(players);
        }
    }

    renderScoreFields(players) {
        const draft = this.game.draft;
        this.elements.scoreFields.innerHTML = players.map((player, index) => {
            const color = getPlayerColor(index);
            const inputId = `score-${player.id}`;
            const score = draft.scores[player.id] ?? '';
            const isFirst = draft.firstToFinishId === player.id;
            return `
                <div class="score-field">
                    <div class="player-identity">
                        <span class="player-dot" style="background:${color}"></span>
                        <label for="${escapeHtml(inputId)}">${escapeHtml(player.name)}</label>
                    </div>
                    <input id="${escapeHtml(inputId)}" data-score-player="${escapeHtml(player.id)}" type="number" min="0" step="1" inputmode="numeric" placeholder="0" value="${escapeHtml(score)}" required>
                    <label class="finish-option">
                        <input type="radio" name="first-to-finish" value="${escapeHtml(player.id)}" data-first-finisher ${isFirst ? 'checked' : ''} required>
                        First to finish
                    </label>
                </div>
            `;
        }).join('');
    }

    renderHistory(players, rounds, totals) {
        this.elements.historySection.hidden = rounds.length === 0;
        if (rounds.length === 0) {
            this.elements.totalsGrid.innerHTML = '';
            this.elements.historyList.innerHTML = '';
            return;
        }

        this.elements.totalsGrid.innerHTML = players.map((player, index) => `
            <article class="total-card" style="--player-color:${getPlayerColor(index)}">
                <div class="total-card-header">
                    <span class="player-dot" style="background:${getPlayerColor(index)}"></span>
                    <span>${escapeHtml(player.name)}</span>
                </div>
                <strong>${totals[player.id]}</strong>
                <small>cumulative points</small>
            </article>
        `).join('');

        this.elements.historyList.innerHTML = [...rounds].reverse().map(round => {
            const firstPlayer = players.find(player => player.id === round.firstToFinishId);
            return `
                <article class="history-round">
                    <div class="history-round-header">
                        <strong>Round ${round.number}</strong>
                        <span class="first-finisher">🏁 ${escapeHtml(firstPlayer?.name ?? 'Unknown player')} finished first</span>
                    </div>
                    <ul class="history-scores">
                        ${players.map(player => `<li>${escapeHtml(player.name)} <strong>${round.scores[player.id] ?? 0}</strong></li>`).join('')}
                    </ul>
                </article>
            `;
        }).join('');
    }

    renderChart(players, rounds) {
        this.elements.chartSection.hidden = rounds.length === 0;
        if (rounds.length > 0) {
            this.chart.render(players, this.game.getCumulativeRounds());
        }
    }

    showScoreboard(requestFullscreen = false) {
        if (!this.game.isGameOver()) {
            return;
        }

        const rankings = this.game.getRankings();
        this.elements.scoreboardSubtitle.textContent = `The ${TARGET_SCORE}-point target has been reached. Lowest cumulative score wins the game.`;
        this.elements.scoreboardList.innerHTML = rankings.map(player => `
            <li class="scoreboard-row">
                <div class="scoreboard-player">
                    <span class="player-dot" style="background:${getPlayerColor(this.game.players.findIndex(item => item.id === player.id))}"></span>
                    <span>
                        ${escapeHtml(player.name)}
                        <small>${player.firstToFinishCount} first-place finish${player.firstToFinishCount === 1 ? '' : 'es'}</small>
                    </span>
                </div>
                <span class="scoreboard-score">${player.total}<small> pts</small></span>
            </li>
        `).join('');
        this.elements.scoreboard.hidden = false;
        document.body.classList.add('scoreboard-open');
        this.elements.scoreboardClose.focus();

        if (requestFullscreen) {
            this.requestFullscreen();
        }
    }

    async requestFullscreen() {
        if (!this.elements.scoreboard.requestFullscreen) {
            return;
        }
        try {
            await this.elements.scoreboard.requestFullscreen();
        } catch {
            return;
        }
    }

    hideScoreboard() {
        this.elements.scoreboard.hidden = true;
        document.body.classList.remove('scoreboard-open');
        if (document.fullscreenElement && document.exitFullscreen) {
            const exitPromise = document.exitFullscreen();
            exitPromise?.catch(() => {});
        }
        this.elements.newGame.focus();
    }

    showSetupError(message) {
        this.elements.setupError.textContent = message;
        this.elements.setupError.hidden = false;
    }

    clearSetupError() {
        this.elements.setupError.hidden = true;
    }

    showRoundError(message) {
        this.elements.roundError.textContent = message;
        this.elements.roundError.hidden = false;
    }

    clearRoundError() {
        this.elements.roundError.hidden = true;
    }

    showToast(message, isError = false) {
        window.clearTimeout(this.toastTimeout);
        this.elements.toast.textContent = message;
        this.elements.toast.classList.toggle('toast-error', isError);
        this.elements.toast.hidden = false;
        this.toastTimeout = window.setTimeout(() => {
            this.elements.toast.hidden = true;
        }, 3500);
    }

    persist() {
        try {
            this.storage.save(this.game);
        } catch {
            this.showToast('This browser could not save the game. Keep this tab open.', true);
        }
    }
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => new SkyjoApp());
} else {
    new SkyjoApp();
}
