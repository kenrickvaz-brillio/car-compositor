/**
 * layout.js
 *
 * Pure computation for car placement on the background.
 * Supports 9 anchor positions and proportional scaling.
 */

/**
 * Computes the scaled dimensions and positioned placement for the car
 * on the background image.
 *
 * @param {Object} opts
 * @param {number} opts.bgWidth     - Background width in pixels
 * @param {number} opts.bgHeight    - Background height in pixels
 * @param {number} opts.carWidth    - Original car width in pixels
 * @param {number} opts.carHeight   - Original car height in pixels
 * @param {number} opts.carScale    - Desired car width as fraction of bg width (0.1–1.0)
 * @param {string} opts.carPosition - Anchor position: 'top-left', 'top-center', 'top-right',
 *                                    'center-left', 'center', 'center-right',
 *                                    'bottom-left', 'bottom-center', 'bottom-right'
 * @returns {{ scaledWidth: number, scaledHeight: number, x: number, y: number }}
 */
export function computeLayout({ bgWidth, bgHeight, carWidth, carHeight, carScale, carPosition = 'center' }) {
    const carAspect = carWidth / carHeight;

    // Scale based on width
    let scaledWidth = Math.round(bgWidth * carScale);
    let scaledHeight = Math.round(scaledWidth / carAspect);

    // Constrain to background dimensions if needed
    if (scaledHeight > bgHeight) {
        scaledHeight = bgHeight;
        scaledWidth = Math.round(scaledHeight * carAspect);
    }
    if (scaledWidth > bgWidth) {
        scaledWidth = bgWidth;
        scaledHeight = Math.round(scaledWidth / carAspect);
    }

    // Ensure at least 1px dimensions
    scaledWidth = Math.max(1, scaledWidth);
    scaledHeight = Math.max(1, scaledHeight);

    // Compute x, y based on position anchor
    let x, y;
    const parts = carPosition.split('-');
    const vAlign = parts[0]; // top, center, bottom
    const hAlign = parts.length > 1 ? parts[1] : parts[0]; // left, center, right

    // Horizontal alignment
    switch (hAlign) {
        case 'left':
            x = 0;
            break;
        case 'right':
            x = bgWidth - scaledWidth;
            break;
        default: // 'center'
            x = Math.round((bgWidth - scaledWidth) / 2);
    }

    // Vertical alignment
    switch (vAlign) {
        case 'top':
            y = 0;
            break;
        case 'bottom':
            y = bgHeight - scaledHeight;
            break;
        default: // 'center'
            y = Math.round((bgHeight - scaledHeight) / 2);
    }

    // Clamp to valid range
    x = Math.max(0, x);
    y = Math.max(0, y);

    return { scaledWidth, scaledHeight, x, y };
}
