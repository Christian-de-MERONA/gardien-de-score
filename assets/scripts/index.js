import { TARGET_SCORE, getPlayerColor } from './constants.js';
import { ScoreChart } from './chart.js';
import { NumericKeypad } from './keypad.js';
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
        this.screen = this.game.started ? 'game' : this.game.hasProgress() ? 'setup' : 'welcome';
        this.activeTab = 'round';
        this.elements = {
            appHeader: element('app-header'),
            welcomeScreen: element('welcome-screen'),
            welcomeResume: element('welcome-resume'),
            welcomeNewGame: element('welcome-new-game'),
            setupScreen: element('setup-screen'),
            setupHome: element('setup-home'),
            startGame: element('start-game'),
            gameScreen: element('game-screen'),
            homeButton: element('home-button'),
            newGame: element('new-game'),
            tabs: [...document.querySelectorAll('[data-tab]')],
            roundTab: element('round-tab'),
            chartTab: element('chart-tab'),
            playerForm: element('player-form'),
            playerName: element('player-name'),
            playerList: element('player-list'),
            setupError: element('setup-error'),
            setupHint: element('setup-hint'),
            roundNumber: element('round-number'),
            roundTitle: element('round-title'),
            gameStatus: element('game-status'),
            roundForm: element('round-form'),
            roundEntry: element('round-entry'),
            scoreFields: element('score-fields'),
            numericKeypad: element('numeric-keypad'),
            keypadDisplay: element('keypad-display'),
            keypadPlayer: element('keypad-player'),
            roundError: element('round-error'),
            gameOverMessage: element('game-over-message'),
            showScoreboard: element('show-scoreboard'),
            historyList: element('history-list'),
            scoreChart: element('score-chart'),
            chartLegend: element('chart-legend'),
            scoreboard: element('scoreboard'),
            scoreboardSubtitle: element('scoreboard-subtitle'),
            scoreboardList: element('scoreboard-list'),
            scoreboardClose: element('scoreboard-close'),
            scoreboardRestart: element('scoreboard-restart'),
            newGameChoice: element('new-game-choice'),
            restartWithPlayers: element('restart-with-players'),
            startFromScratch: element('start-from-scratch'),
            cancelNewGame: element('cancel-new-game'),
            toast: element('toast')
        };
        this.chart = new ScoreChart(this.elements.scoreChart, this.elements.chartLegend);
        this.keypad = new NumericKeypad(
            this.elements.numericKeypad,
            this.elements.keypadDisplay,
            this.elements.keypadPlayer
        );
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
        this.elements.setupHome.addEventListener('click', () => this.goHome());
        this.elements.startGame.addEventListener('click', () => this.startGame());
        this.elements.roundForm.addEventListener('submit', event => {
            event.preventDefault();
            this.validateRound();
        });
        this.elements.scoreFields.addEventListener('input', event => this.updateDraft(event));
        this.elements.scoreFields.addEventListener('change', event => this.updateDraft(event));
        this.elements.scoreFields.addEventListener('focusin', event => this.showKeypad(event));
        this.elements.scoreFields.addEventListener('click', event => this.showKeypad(event));
        this.elements.scoreFields.addEventListener('focusout', () => this.handleScoreFocusOut());
        this.elements.tabs.forEach((tab, index) => {
            tab.addEventListener('click', () => this.switchTab(tab.dataset.tab));
            tab.addEventListener('keydown', event => this.handleTabKeydown(event, index));
        });
        this.elements.homeButton.addEventListener('click', () => this.goHome());
        this.elements.newGame.addEventListener('click', () => this.requestNewGame());
        this.elements.welcomeResume.addEventListener('click', () => this.resumeGame());
        this.elements.welcomeNewGame.addEventListener('click', () => this.requestNewGame());
        this.elements.showScoreboard.addEventListener('click', () => this.showScoreboard());
        this.elements.scoreboardClose.addEventListener('click', () => this.hideScoreboard());
        this.elements.scoreboardRestart.addEventListener('click', () => this.requestNewGame());
        this.elements.restartWithPlayers.addEventListener('click', () => this.restartWithPlayers());
        this.elements.startFromScratch.addEventListener('click', () => this.startFromScratch());
        this.elements.cancelNewGame.addEventListener('click', () => this.hideNewGameChoice());
        document.addEventListener('keydown', event => {
            if (event.key === 'Escape' && !this.elements.newGameChoice.hidden) {
                this.hideNewGameChoice();
            } else if (event.key === 'Escape' && !this.elements.scoreboard.hidden) {
                this.hideScoreboard();
            }
        });
        window.addEventListener('beforeunload', event => this.confirmRefresh(event));
    }

    handleTabKeydown(event, index) {
        if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) {
            return;
        }
        event.preventDefault();
        const direction = event.key === 'ArrowRight' ? 1 : -1;
        const nextIndex = (index + direction + this.elements.tabs.length) % this.elements.tabs.length;
        const nextTab = this.elements.tabs[nextIndex];
        this.switchTab(nextTab.dataset.tab);
        nextTab.focus();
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

    startGame() {
        try {
            this.game.startGame();
            this.screen = 'game';
            this.activeTab = 'round';
            this.clearSetupError();
            this.persist();
            this.render();
        } catch (error) {
            this.showSetupError(error.message);
        }
    }

    showKeypad(event) {
        const input = event.target.closest('[data-score-player]');
        if (!input) {
            return;
        }
        const player = this.game.players.find(item => item.id === input.dataset.scorePlayer);
        this.keypad.attach(input, player?.name ?? '');
    }

    handleScoreFocusOut() {
        window.setTimeout(() => {
            const activeElement = document.activeElement;
            if (activeElement && (this.elements.numericKeypad.contains(activeElement)
                || activeElement.matches('[data-score-player]'))) {
                return;
            }
            this.keypad.hide();
        }, 0);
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
                this.showScoreboard();
            } else {
                this.showToast(`Manche ${round.number} validée. À la prochaine !`);
            }
        } catch (error) {
            this.showRoundError(error.message);
        }
    }

    goHome() {
        this.screen = 'welcome';
        this.hideScoreboard();
        this.render();
    }

    resumeGame() {
        this.screen = this.game.started ? 'game' : 'setup';
        this.activeTab = 'round';
        this.render();
    }

    requestNewGame() {
        if (!this.game.hasProgress()) {
            this.startFromScratch();
            return;
        }

        this.keypad.hide(true);
        this.elements.newGameChoice.hidden = false;
        document.body.classList.add('choice-open');
        this.elements.restartWithPlayers.focus();
    }

    restartWithPlayers() {
        this.hideNewGameChoice();
        this.game.restart();
        this.screen = this.game.started ? 'game' : 'setup';
        this.activeTab = 'round';
        this.persist();
        this.hideScoreboard();
        this.render();
        this.showToast('Nouvelle partie avec les mêmes joueurs.');
    }

    startFromScratch() {
        this.hideNewGameChoice();
        this.game.reset();
        this.screen = 'setup';
        this.activeTab = 'round';
        this.persist();
        this.hideScoreboard();
        this.render();
        this.showToast('Ajoutez vos joueurs pour commencer une nouvelle partie.');
    }

    hideNewGameChoice() {
        this.elements.newGameChoice.hidden = true;
        document.body.classList.remove('choice-open');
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
        const gameOver = this.game.isGameOver();

        this.elements.welcomeScreen.hidden = this.screen !== 'welcome';
        this.elements.setupScreen.hidden = this.screen !== 'setup';
        this.elements.gameScreen.hidden = this.screen !== 'game';
        this.elements.appHeader.hidden = this.screen !== 'game';
        this.elements.welcomeResume.hidden = !this.game.hasProgress();

        if (this.screen === 'setup') {
            this.renderPlayers(players);
        }
        if (this.screen !== 'game') {
            this.keypad.hide(true);
            return;
        }

        this.renderGame(rounds, gameOver);
        this.renderHistory(players, rounds);
        this.renderChart(players);
        this.switchTab(this.activeTab);

        if (gameOver && this.elements.scoreboard.hidden) {
            this.showScoreboard();
        }
    }

    renderPlayers(players) {
        this.elements.startGame.disabled = players.length === 0;
        this.elements.setupHint.textContent = players.length === 0
            ? 'Ajoutez vos joueurs, puis lancez la partie.'
            : 'Tout le monde est prêt ? Lancez la partie.';
        this.elements.playerList.innerHTML = players.length === 0
            ? '<li class="muted">Aucun joueur pour le moment — ajoutez votre premier joueur ci-dessus.</li>'
            : players.map((player, index) => `
                <li class="player-chip">
                    <span class="player-dot" style="background:${getPlayerColor(index)}"></span>
                    <span>${escapeHtml(player.name)}</span>
                    <button class="remove-player" type="button" data-remove-player="${escapeHtml(player.id)}" aria-label="Supprimer ${escapeHtml(player.name)}">×</button>
                </li>
            `).join('');
    }

    renderGame(rounds, gameOver) {
        const totals = this.game.getTotals();
        const highestTotal = Math.max(0, ...Object.values(totals));
        const displayedRound = gameOver ? rounds.length : rounds.length + 1;
        this.elements.roundNumber.textContent = String(displayedRound).padStart(2, '0');
        this.elements.roundTitle.textContent = gameOver
            ? 'Les scores finaux sont disponibles'
            : `Manche ${rounds.length + 1}`;
        this.elements.gameStatus.textContent = `Maximum : ${highestTotal} / ${TARGET_SCORE}`;
        this.elements.roundEntry.hidden = gameOver;
        this.elements.gameOverMessage.hidden = !gameOver;

        if (!gameOver) {
            this.renderScoreFields();
        }
    }

    renderScoreFields() {
        this.keypad.hide(true);
        const draft = this.game.draft;
        const rankings = this.game.getRankings();
        this.elements.scoreFields.innerHTML = rankings.map((player, index) => {
            const colorIndex = this.game.players.findIndex(item => item.id === player.id);
            const color = getPlayerColor(colorIndex);
            const inputId = `score-${player.id}`;
            const score = draft.scores[player.id] ?? '';
            const isFirst = draft.firstToFinishId === player.id;
            return `
                <div class="score-field">
                    <span class="score-rank">${index + 1}</span>
                    <div class="player-identity">
                        <span class="player-dot" style="background:${color}"></span>
                        <div class="player-name-block">
                            <label for="${escapeHtml(inputId)}">${escapeHtml(player.name)}</label>
                            <small class="player-total">Total <strong>${player.total}</strong></small>
                        </div>
                    </div>
                    <input id="${escapeHtml(inputId)}" class="score-input" data-score-player="${escapeHtml(player.id)}" type="text" inputmode="none" autocomplete="off" readonly placeholder="0" value="${escapeHtml(score)}" aria-label="Score de la manche pour ${escapeHtml(player.name)}" required>
                    <label class="finish-option">
                        <input type="radio" name="first-to-finish" value="${escapeHtml(player.id)}" data-first-finisher aria-label="Arrivé en premier pour ${escapeHtml(player.name)}" ${isFirst ? 'checked' : ''} required>
                        1er
                    </label>
                </div>
            `;
        }).join('');
    }

    renderHistory(players, rounds) {
        if (rounds.length === 0) {
            this.elements.historyList.innerHTML =
                '<p class="muted empty-history">Aucune manche validée pour le moment.</p>';
            return;
        }

        this.elements.historyList.innerHTML = [...rounds].reverse().map(round => {
            const firstPlayer = players.find(player => player.id === round.firstToFinishId);
            const scores = players.map(player => {
                const rawScore = round.scores[player.id] ?? 0;
                const adjustedScore = this.game.getRoundScore(round, player.id);
                const doubled = adjustedScore !== rawScore;
                const displayedScore = doubled ? `${rawScore} × 2 = ${adjustedScore}` : adjustedScore;
                return `<li>${escapeHtml(player.name)} <strong class="${doubled ? 'doubled-score' : ''}">${displayedScore}</strong></li>`;
            }).join('');
            return `
                <article class="history-round">
                    <div class="history-round-header">
                        <strong>Manche ${round.number}</strong>
                        <span class="first-finisher">🏁 ${escapeHtml(firstPlayer?.name ?? 'Joueur inconnu')} a terminé 1er</span>
                    </div>
                    <ul class="history-scores">
                        ${scores}
                    </ul>
                </article>
            `;
        }).join('');
    }

    renderChart(players) {
        this.chart.render(players, this.game.getCumulativeRounds());
    }

    switchTab(tabName) {
        const panels = {
            round: this.elements.roundTab,
            chart: this.elements.chartTab
        };
        if (!panels[tabName]) {
            return;
        }

        if (this.activeTab !== tabName) {
            this.keypad.hide(true);
        }
        this.activeTab = tabName;
        for (const [name, panel] of Object.entries(panels)) {
            panel.hidden = name !== tabName;
        }
        this.elements.tabs.forEach(tab => {
            const selected = tab.dataset.tab === tabName;
            tab.setAttribute('aria-selected', String(selected));
            tab.tabIndex = selected ? 0 : -1;
        });
    }

    showScoreboard() {
        if (!this.game.isGameOver()) {
            return;
        }

        this.keypad.hide(true);
        const rankings = this.game.getRankings();
        this.elements.scoreboardSubtitle.textContent =
            `Le seuil de ${TARGET_SCORE} points a été atteint. Le score cumulé le plus bas remporte la partie.`;
        this.elements.scoreboardList.innerHTML = rankings.map(player => {
            const colorIndex = this.game.players.findIndex(item => item.id === player.id);
            return `
                <li class="scoreboard-row">
                    <div class="scoreboard-player">
                        <span class="player-dot" style="background:${getPlayerColor(colorIndex)}"></span>
                        <span>
                            ${escapeHtml(player.name)}
                            <small>${player.firstToFinishCount} fois en première place</small>
                        </span>
                    </div>
                    <span class="scoreboard-score">${player.total}<small> pts</small></span>
                </li>
            `;
        }).join('');
        this.elements.scoreboard.hidden = false;
        document.body.classList.add('scoreboard-open');
        this.elements.scoreboardClose.focus();
    }

    hideScoreboard() {
        this.elements.scoreboard.hidden = true;
        document.body.classList.remove('scoreboard-open');
        if (!this.elements.appHeader.hidden) {
            this.elements.newGame.focus();
        }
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
            this.showToast(
                'Ce navigateur n’a pas pu enregistrer la partie. Gardez cet onglet ouvert.',
                true
            );
        }
    }
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => new SkyjoApp());
} else {
    new SkyjoApp();
}
