/**
 * Math Helper Functions
 * Adapted from pokemon-cards-css by simeydotme
 * https://github.com/simeydotme/pokemon-cards-css
 */

/**
 * Round a value to a set precision
 * @param {number} value - The value to round
 * @param {number} precision - The precision (decimal places), default: 3
 * @returns {number}
 */
export const round = (value, precision = 3) => parseFloat(value.toFixed(precision));

/**
 * Clamp a value between min & max
 * @param {number} value - The value to clamp
 * @param {number} min - Minimum value to allow, default: 0
 * @param {number} max - Maximum value to allow, default: 1
 * @returns {number}
 */
export const clamp = (value, min = 0, max = 1) => {
    return Math.min(Math.max(value, min), max);
};

/**
 * Re-map a value from one range to another
 * For example: adjust(10, 0, 100, 100, 0) = 90
 * @param {number} value - The value to re-map
 * @param {number} fromMin - Min value to re-map from
 * @param {number} fromMax - Max value to re-map from
 * @param {number} toMin - Min value to re-map to
 * @param {number} toMax - Max value to re-map to
 * @returns {number}
 */
export const adjust = (value, fromMin, fromMax, toMin, toMax) => {
    return round(toMin + (toMax - toMin) * (value - fromMin) / (fromMax - fromMin));
};

/**
 * Calculate distance from center (0-1 range)
 * @param {number} x - X position (0-1)
 * @param {number} y - Y position (0-1)
 * @returns {number} Distance from center (0-1)
 */
export const distanceFromCenter = (x, y) => {
    const dx = x - 0.5;
    const dy = y - 0.5;
    return clamp(Math.sqrt(dx * dx + dy * dy) * 1.4, 0, 1);
};
