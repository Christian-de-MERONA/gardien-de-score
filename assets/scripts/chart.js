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

const LATEST_LABEL_WIDTH = 180;
const LATEST_LABEL_HEIGHT = 48;
const LATEST_LABEL_GAP = 6;

function clamp(value, minimum, maximum) {
    return Math.min(Math.max(value, minimum), maximum);
}

function overlaps(first, second) {
    return first.x < second.x + LATEST_LABEL_WIDTH
        && first.x + LATEST_LABEL_WIDTH > second.x
        && first.y < second.y + LATEST_LABEL_HEIGHT
        && first.y + LATEST_LABEL_HEIGHT > second.y;
}

function formatLatestName(name) {
    const value = String(name);
    return value.length > 20 ? `${value.slice(0, 19)}…` : value;
}

function getLatestLabels(players, cumulativeRounds, x, y, width, height, margin) {
    const latestIndex = cumulativeRounds.length - 1;
    const latestRound = cumulativeRounds[latestIndex];
    const maxY = height - margin.bottom - LATEST_LABEL_HEIGHT;
    const labels = players.map((player, index) => {
        const pointX = x(latestIndex);
        const pointY = y(latestRound.scores[player.id] ?? 0);
        const preferLeft = pointX > width * 0.6;
        const rawX = preferLeft ? pointX - LATEST_LABEL_WIDTH - 12 : pointX + 12;
        const rawY = pointY - LATEST_LABEL_HEIGHT - 12 < margin.top
            ? pointY + 12
            : pointY - LATEST_LABEL_HEIGHT - 12;
        return {
            player,
            color: getPlayerColor(index),
            value: latestRound.scores[player.id] ?? 0,
            pointX,
            pointY,
            preferLeft,
            x: clamp(rawX, margin.left, width - margin.right - LATEST_LABEL_WIDTH),
            y: clamp(rawY, margin.top, maxY)
        };
    });
    const placed = [];

    labels.sort((first, second) => first.y - second.y || first.x - second.x).forEach(label => {
        const alternateX = label.preferLeft
            ? label.pointX + 12
            : label.pointX - LATEST_LABEL_WIDTH - 12;
        const xOptions = [...new Set([
            label.x,
            clamp(alternateX, margin.left, width - margin.right - LATEST_LABEL_WIDTH)
        ])];
        let placedLabel = null;

        for (const candidateX of xOptions) {
            const positions = [];
            for (
                let candidateY = margin.top;
                candidateY <= maxY;
                candidateY += LATEST_LABEL_HEIGHT + LATEST_LABEL_GAP
            ) {
                positions.push(candidateY);
            }
            if (positions[positions.length - 1] !== maxY) {
                positions.push(maxY);
            }
            positions.sort((first, second) => Math.abs(first - label.y) - Math.abs(second - label.y));
            const candidateY = positions.find(candidate => !placed.some(other =>
                overlaps({ ...label, x: candidateX, y: candidate }, other)
            ));
            if (candidateY !== undefined) {
                placedLabel = { ...label, x: candidateX, y: candidateY };
                break;
            }
        }
        placed.push(placedLabel ?? label);
    });

    return placed;
}

export class ScoreChart {
    constructor(container, legendContainer) {
        this.container = container;
        this.legendContainer = legendContainer;
    }

    render(players, cumulativeRounds) {
        if (cumulativeRounds.length === 0) {
            this.container.innerHTML =
                '<p class="chart-empty">Validez votre première manche pour démarrer le graphique.</p>';
            this.legendContainer.innerHTML = '';
            return;
        }

        const width = 600;
        const height = 600;
        const margin = { top: 30, right: 20, bottom: 60, left: 70 };
        const plotWidth = width - margin.left - margin.right;
        const plotHeight = height - margin.top - margin.bottom;
        const scores = cumulativeRounds.flatMap(round => Object.values(round.scores));
        const lowestScore = Math.min(0, ...scores);
        const highestScore = Math.max(0, ...scores);
        const range = Math.max(highestScore - lowestScore, 20);
        const padding = Math.max(5, range * 0.1);
        const yMin = lowestScore < 0 ? lowestScore - padding : 0;
        const yMax = highestScore + padding;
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

        if (TARGET_SCORE >= yMin && TARGET_SCORE <= yMax) {
            const targetY = y(TARGET_SCORE);
            elements.push(
                `<line class="chart-target" x1="${margin.left}" y1="${targetY}" x2="${width - margin.right}" y2="${targetY}"></line>`,
                `<text class="chart-target-label" x="${width - margin.right}" y="${targetY - 8}" text-anchor="end">Objectif de ${TARGET_SCORE} points</text>`
            );
        }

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
            points.forEach((point, index) => {
                const isLatest = index === cumulativeRounds.length - 1;
                elements.push(
                    `<circle class="chart-point${isLatest ? ' chart-latest-point' : ''}" cx="${point.x}" cy="${point.y}" r="${isLatest ? 9 : 7}" fill="${color}"><title>${escapeHtml(player.name)} : ${point.value} points</title></circle>`
                );
            });
        });

        const latestLabels = getLatestLabels(players, cumulativeRounds, x, y, width, height, margin);
        latestLabels.forEach(label => {
            const connectorX = label.x < label.pointX ? label.x + LATEST_LABEL_WIDTH : label.x;
            elements.push(
                `<line class="chart-latest-connector" x1="${connectorX}" y1="${label.y + LATEST_LABEL_HEIGHT / 2}" x2="${label.pointX}" y2="${label.pointY}" stroke="${label.color}"></line>`
            );
        });
        latestLabels.forEach(label => {
            elements.push(
                `<g class="chart-latest-label" transform="translate(${label.x} ${label.y})">
                    <title>${escapeHtml(label.player.name)} : ${label.value} points</title>
                    <rect width="${LATEST_LABEL_WIDTH}" height="${LATEST_LABEL_HEIGHT}" rx="10" stroke="${label.color}"></rect>
                    <text class="chart-latest-name" x="10" y="19">${escapeHtml(formatLatestName(label.player.name))}</text>
                    <text class="chart-latest-score" x="10" y="41">${label.value} pts</text>
                </g>`
            );
        });

        elements.push('</svg>');
        this.container.innerHTML = elements.join('');
        this.legendContainer.innerHTML = players.map((player, index) =>
            `<span class="legend-item"><span class="legend-dot" style="background:${getPlayerColor(index)}"></span>${escapeHtml(player.name)}</span>`
        ).join('');
    }
}
