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
export async function composeImages({ carBuffer, bgBuffer, carScale, carPosition, fitToBackground, outputFormat }) {
    // ── Step 1: Detect car format, convert to PNG if needed ──
    const carMeta = await sharp(carBuffer).metadata();
    let carPng;
    if (carMeta.format === 'heif') {
        // AVIF files are detected as 'heif' by sharp
        console.log('[compose] Converting car AVIF → PNG...');
        carPng = await sharp(carBuffer).ensureAlpha().png().toBuffer();
    } else {
        console.log(`[compose] Car is ${carMeta.format}, using directly`);
        carPng = await sharp(carBuffer).ensureAlpha().png().toBuffer();
    }

    // ── Step 2: Get background dimensions ──
    const bgMeta = await sharp(bgBuffer).metadata();
    const bgWidth = bgMeta.width;
    const bgHeight = bgMeta.height;
    console.log(`[compose] Background: ${bgWidth}x${bgHeight} (format: ${bgMeta.format})`);

    // ── Step 3: Get car dimensions ──
    const carPngMeta = await sharp(carPng).metadata();
    const carOrigW = carPngMeta.width;
    const carOrigH = carPngMeta.height;
    console.log(`[compose] Car: ${carOrigW}x${carOrigH} (channels: ${carPngMeta.channels})`);

    let resizedCar, left, top;

    if (fitToBackground) {
        // ── Fit to Background: stretch car to exactly match background dimensions ──
        console.log('[compose] Fit to background mode');
        resizedCar = await sharp(carPng)
            .resize(bgWidth, bgHeight, { fit: 'fill' })
            .ensureAlpha()
            .png()
            .toBuffer();
        left = 0;
        top = 0;
    } else {
        // ── Scale mode: use carScale + layout ──
        const layout = computeLayout({
            bgWidth,
            bgHeight,
            carWidth: carOrigW,
            carHeight: carOrigH,
            carScale,
            carPosition,
        });
        console.log(`[compose] Layout: ${layout.scaledWidth}x${layout.scaledHeight} at (${layout.x}, ${layout.y})`);

        resizedCar = await sharp(carPng)
            .resize(layout.scaledWidth, layout.scaledHeight, { fit: 'fill' })
            .ensureAlpha()
            .png()
            .toBuffer();
        left = layout.x;
        top = layout.y;
    }

    // ── Composite car onto background ──
    let pipeline = sharp(bgBuffer)
        .resize(bgWidth, bgHeight)
        .composite([
            {
                input: resizedCar,
                left,
                top,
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
