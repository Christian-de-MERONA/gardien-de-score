export const TARGET_SCORE = 100;

export const PLAYER_COLORS = [
    '#6c5ce7',
    '#00a8a8',
    '#ff6b6b',
    '#f4a261',
    '#2878b5',
    '#9c6ade',
    '#2a9d8f',
    '#e76f51'
];

export function getPlayerColor(index) {
    return PLAYER_COLORS[index % PLAYER_COLORS.length];
}
