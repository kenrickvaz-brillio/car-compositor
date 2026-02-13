/**
 * compose.js
 *
 * Simple image composition pipeline:
 * 1. Load car PNG (already has transparency) and background image
 * 2. Scale car to fit nicely on the background
 * 3. Center-composite the car onto the background
 * 4. Return the final image as base64
 */

import sharp from 'sharp';
import { computeLayout } from './layout.js';

/**
 * Main composition function.
 *
 * @param {Object} opts
 * @param {Buffer} opts.carBuffer      - Car PNG buffer (with transparency)
 * @param {Buffer} opts.bgBuffer       - Background image buffer
 * @param {number} opts.carScale       - Car width as fraction of bg width (0.1–0.9)
 * @param {string} opts.outputFormat   - "png" or "jpg"
 * @returns {Promise<Object>}          - { imageBase64, mimeType }
 */
export async function composeImages({ carBuffer, bgBuffer, carScale, outputFormat }) {
    // ── Step 1: Get background dimensions ──
    const bgMeta = await sharp(bgBuffer).metadata();
    const bgWidth = bgMeta.width;
    const bgHeight = bgMeta.height;
    console.log(`[compose] Background: ${bgWidth}x${bgHeight}`);

    // ── Step 2: Get car dimensions ──
    const carMeta = await sharp(carBuffer).metadata();
    const carOrigW = carMeta.width;
    const carOrigH = carMeta.height;
    console.log(`[compose] Car: ${carOrigW}x${carOrigH} (channels: ${carMeta.channels}, format: ${carMeta.format})`);

    // ── Step 3: Compute layout (scale + center position) ──
    const layout = computeLayout({
        bgWidth,
        bgHeight,
        carWidth: carOrigW,
        carHeight: carOrigH,
        carScale,
    });

    console.log(`[compose] Layout: ${layout.scaledWidth}x${layout.scaledHeight} at (${layout.x}, ${layout.y})`);

    // ── Step 4: Resize car, preserving alpha ──
    const resizedCar = await sharp(carBuffer)
        .resize(layout.scaledWidth, layout.scaledHeight, { fit: 'fill' })
        .ensureAlpha()
        .png()
        .toBuffer();

    // ── Step 5: Composite car onto background ──
    let pipeline = sharp(bgBuffer)
        .resize(bgWidth, bgHeight)
        .composite([
            {
                input: resizedCar,
                left: layout.x,
                top: layout.y,
                blend: 'over',
            },
        ]);

    // Output format
    let mimeType;
    if (outputFormat === 'jpg') {
        pipeline = pipeline.jpeg({ quality: 92 });
        mimeType = 'image/jpeg';
    } else {
        pipeline = pipeline.png();
        mimeType = 'image/png';
    }

    const finalBuffer = await pipeline.toBuffer();
    const imageBase64 = finalBuffer.toString('base64');

    console.log(`[compose] Done! Final: ${finalBuffer.length} bytes (${outputFormat})`);

    return { imageBase64, mimeType };
}
