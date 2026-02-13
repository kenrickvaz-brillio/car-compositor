/**
 * layout.js
 *
 * Pure computation for car placement on the background.
 * Separated for easy unit testing.
 */

/**
 * Computes the scaled dimensions and centered position for placing
 * the car cutout onto the background image.
 *
 * Rules:
 * 1. Scale the car so its width = carScale * bgWidth (preserving aspect ratio).
 * 2. If the scaled car height exceeds 80% of bgHeight, reduce scale to fit.
 * 3. Center the car both horizontally and vertically on the background.
 *
 * @param {Object} opts
 * @param {number} opts.bgWidth    - Background width in pixels
 * @param {number} opts.bgHeight   - Background height in pixels
 * @param {number} opts.carWidth   - Original car cutout width in pixels
 * @param {number} opts.carHeight  - Original car cutout height in pixels
 * @param {number} opts.carScale   - Desired car width as fraction of bg width (0.1–0.9)
 * @returns {{ scaledWidth: number, scaledHeight: number, x: number, y: number, effectiveScale: number }}
 */
export function computeLayout({ bgWidth, bgHeight, carWidth, carHeight, carScale }) {
    const carAspect = carWidth / carHeight;
    const maxHeightFraction = 0.8;

    // Step 1: Initial scale based on width
    let scaledWidth = Math.round(bgWidth * carScale);
    let scaledHeight = Math.round(scaledWidth / carAspect);

    // Step 2: Constrain by max height (80% of background)
    const maxHeight = Math.round(bgHeight * maxHeightFraction);
    if (scaledHeight > maxHeight) {
        scaledHeight = maxHeight;
        scaledWidth = Math.round(scaledHeight * carAspect);
    }

    // Ensure at least 1px dimensions
    scaledWidth = Math.max(1, scaledWidth);
    scaledHeight = Math.max(1, scaledHeight);

    // Step 3: Center placement
    const x = Math.round((bgWidth - scaledWidth) / 2);
    const y = Math.round((bgHeight - scaledHeight) / 2);

    // Effective scale for debug info
    const effectiveScale = scaledWidth / bgWidth;

    return { scaledWidth, scaledHeight, x, y, effectiveScale };
}
