import { TARGET_SCORE, getPlayerColor } from './constants.js';

function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, character => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#039;'
    })[character]);
}

export class ScoreChart {
    constructor(container, legendContainer) {
        this.container = container;
        this.legendContainer = legendContainer;
    }

    render(players, cumulativeRounds) {
        if (cumulativeRounds.length === 0) {
            this.container.innerHTML = '<p class="chart-empty">Validez votre première manche pour démarrer le graphique.</p>';
            this.legendContainer.innerHTML = '';
            return;
        }

        const width = 800;
        const height = 360;
        const margin = { top: 24, right: 24, bottom: 48, left: 58 };
        const plotWidth = width - margin.left - margin.right;
        const plotHeight = height - margin.top - margin.bottom;
        const scores = cumulativeRounds.flatMap(round => Object.values(round.scores));
        const lowestScore = Math.min(0, ...scores);
        const highestScore = Math.max(TARGET_SCORE, ...scores);
        const yMin = lowestScore < 0 ? Math.floor(lowestScore / 20) * 20 - 20 : 0;
        const yMax = Math.max(TARGET_SCORE + 20, Math.ceil(highestScore / 20) * 20 + 20);
        const x = index => cumulativeRounds.length === 1
            ? margin.left + plotWidth / 2
            : margin.left + (index / (cumulativeRounds.length - 1)) * plotWidth;
        const y = value => margin.top + ((yMax - value) / (yMax - yMin)) * plotHeight;
        const labelStep = Math.max(1, Math.ceil(cumulativeRounds.length / 8));
        const elements = [
            `<svg viewBox="0 0 ${width} ${height}" role="img" aria-labelledby="score-chart-title">`,
            '<title id="score-chart-title">Scores cumulés par manche</title>'
        ];

        for (let tick = 0; tick <= 5; tick += 1) {
            const value = Math.round(yMin + ((yMax - yMin) / 5) * tick);
            const tickY = y(value);
            elements.push(
                `<line class="chart-grid" x1="${margin.left}" y1="${tickY}" x2="${width - margin.right}" y2="${tickY}"></line>`,
                `<text class="chart-axis-label" x="${margin.left - 12}" y="${tickY + 4}" text-anchor="end">${value}</text>`
            );
        }

        const targetY = y(TARGET_SCORE);
        elements.push(
            `<line class="chart-target" x1="${margin.left}" y1="${targetY}" x2="${width - margin.right}" y2="${targetY}"></line>`,
            `<text class="chart-target-label" x="${width - margin.right}" y="${targetY - 8}" text-anchor="end">Objectif de ${TARGET_SCORE} points</text>`
        );

        cumulativeRounds.forEach((round, index) => {
            if (index % labelStep !== 0 && index !== cumulativeRounds.length - 1) {
                return;
            }
            elements.push(`<text class="chart-axis-label" x="${x(index)}" y="${height - 16}" text-anchor="middle">Manche ${round.number}</text>`);
        });

        players.forEach((player, playerIndex) => {
            const color = getPlayerColor(playerIndex);
            const points = cumulativeRounds.map((round, index) => ({
                x: x(index),
                y: y(round.scores[player.id] ?? 0),
                value: round.scores[player.id] ?? 0
            }));
            elements.push(
                `<polyline class="chart-line" points="${points.map(point => `${point.x},${point.y}`).join(' ')}" stroke="${color}"></polyline>`
            );
            points.forEach(point => {
                elements.push(
                    `<circle class="chart-point" cx="${point.x}" cy="${point.y}" r="5" fill="${color}"><title>${escapeHtml(player.name)} : ${point.value} points</title></circle>`
                );
            });
        });

        elements.push('</svg>');
        this.container.innerHTML = elements.join('');
        this.legendContainer.innerHTML = players.map((player, index) =>
            `<span class="legend-item"><span class="legend-dot" style="background:${getPlayerColor(index)}"></span>${escapeHtml(player.name)}</span>`
        ).join('');
    }
}
