/**
 * extractCar.js
 *
 * Uses OpenAI (GPT-4o with vision) to obtain polygon coordinates
 * of the car outline, renders those as an SVG mask via Sharp,
 * then applies the mask to produce a transparent PNG cutout.
 *
 * Strategy:
 *   1. Send car image to GPT-4o → get polygon points (normalized 0–1)
 *   2. Render polygon as white-on-black SVG → convert to PNG mask via Sharp
 *   3. Apply mask as alpha channel on original image
 *
 * Environment variables:
 *   OPENAI_API_KEY   – your OpenAI API key
 *   OPENAI_MODEL     – model name (default: gpt-4o)
 */

import OpenAI from 'openai';
import sharp from 'sharp';

// ─────────────────────── OpenAI client ─────────────────────────────

function getClient() {
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) {
        throw new Error('Missing OPENAI_API_KEY. Set it in your .env file.');
    }
    return new OpenAI({ apiKey });
}

// ────────────────────────── Prompts ────────────────────────────────

const SYSTEM_PROMPT = `You are a precise image segmentation assistant. Given a photo containing a car, you must return the outline of the car as polygon coordinates.

Return a JSON object with this exact structure:
{
  "polygons": [
    [[x1, y1], [x2, y2], [x3, y3], ...]
  ]
}

Rules:
1. Coordinates must be NORMALIZED (0.0 to 1.0) relative to the image dimensions. (0,0) is top-left, (1,1) is bottom-right.
2. Identify the PRIMARY car (the most central and/or largest).
3. Trace the car outline precisely, including mirrors, wheels, bumpers, spoilers, and roof.
4. EXCLUDE shadows, reflections on the ground, and background.
5. Use enough points for a smooth outline — aim for 40-80 points per polygon.
6. If the car has separate visible parts (e.g., visible through windows), use multiple polygons in the array.
7. If NO car is detected, return: {"error": "No car detected in the image"}
8. Return ONLY the JSON — no markdown, no explanation, no other text.`;

const USER_PROMPT = `Trace the precise outline of the primary car in this image. Return normalized polygon coordinates as specified.`;

// ────────────────── Extract car from image buffer ─────────────────────

/**
 * Sends the car image to OpenAI to get car outline polygon coordinates,
 * renders a mask from those coordinates, then applies the mask to
 * create a transparent PNG cutout.
 *
 * @param {Buffer} carBuffer - The raw car image buffer
 * @returns {Promise<{cutoutBuffer: Buffer, maskBuffer?: Buffer}>}
 */
export async function extractCarMask(carBuffer) {
    const client = getClient();
    const model = process.env.OPENAI_MODEL || 'gpt-4o';

    // Get image metadata
    const metadata = await sharp(carBuffer).metadata();
    const mimeType = metadata.format === 'png' ? 'image/png' : 'image/jpeg';
    const { width, height } = metadata;

    console.log(`[extractCar] Input image: ${width}x${height}, format=${metadata.format}`);

    // Convert car image to base64 for the API call
    const carBase64 = carBuffer.toString('base64');

    // ── Call OpenAI ──
    console.log(`[extractCar] Calling OpenAI (${model}) for car outline...`);

    const response = await client.chat.completions.create({
        model,
        messages: [
            { role: 'system', content: SYSTEM_PROMPT },
            {
                role: 'user',
                content: [
                    { type: 'text', text: USER_PROMPT },
                    {
                        type: 'image_url',
                        image_url: {
                            url: `data:${mimeType};base64,${carBase64}`,
                            detail: 'high',
                        },
                    },
                ],
            },
        ],
        max_tokens: 16384,
        temperature: 0,
    });

    const content = response.choices?.[0]?.message?.content?.trim();
    if (!content) {
        throw new Error('OpenAI returned an empty response.');
    }

    console.log(`[extractCar] Received response (${content.length} chars)`);

    // ── Parse the polygon response ──
    let parsed;
    try {
        const jsonMatch = content.match(/\{[\s\S]*\}/);
        if (!jsonMatch) {
            throw new Error('No JSON found in response');
        }
        parsed = JSON.parse(jsonMatch[0]);
    } catch (parseErr) {
        console.error('[extractCar] Failed to parse response:', content.substring(0, 500));
        throw new Error(
            `Failed to parse OpenAI response. Preview: "${content.substring(0, 300)}"`
        );
    }

    if (parsed.error) {
        throw new Error(`Car extraction failed: ${parsed.error}`);
    }

    if (!parsed.polygons || !Array.isArray(parsed.polygons) || parsed.polygons.length === 0) {
        throw new Error('OpenAI response did not contain valid polygon data.');
    }

    console.log(`[extractCar] Got ${parsed.polygons.length} polygon(s), total points: ${parsed.polygons.reduce((s, p) => s + p.length, 0)}`);

    // ── Render polygon mask as SVG → PNG ──
    const maskBuffer = await renderPolygonMask(parsed.polygons, width, height);
    console.log(`[extractCar] Rendered mask: ${maskBuffer.length} bytes`);

    // ── Apply mask to create transparent cutout ──
    const cutoutBuffer = await applyMaskToImage(carBuffer, maskBuffer, width, height);

    return { cutoutBuffer, maskBuffer };
}

/**
 * Renders polygon coordinates as a white-on-black PNG mask using SVG + Sharp.
 *
 * @param {number[][][]} polygons - Array of polygons, each polygon is array of [x, y] (normalized 0–1)
 * @param {number} width          - Image width in pixels
 * @param {number} height         - Image height in pixels
 * @returns {Promise<Buffer>}     - PNG mask buffer
 */
async function renderPolygonMask(polygons, width, height) {
    // Convert normalized coords to pixel coords and build SVG polygon strings
    const svgPolygons = polygons.map((polygon) => {
        const points = polygon
            .map(([x, y]) => {
                // Clamp to valid range
                const px = Math.round(Math.max(0, Math.min(1, x)) * width);
                const py = Math.round(Math.max(0, Math.min(1, y)) * height);
                return `${px},${py}`;
            })
            .join(' ');
        return `<polygon points="${points}" fill="white"/>`;
    }).join('\n    ');

    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
    <rect width="${width}" height="${height}" fill="black"/>
    ${svgPolygons}
  </svg>`;

    // Convert SVG to PNG mask
    const maskBuffer = await sharp(Buffer.from(svg))
        .grayscale()
        .png()
        .toBuffer();

    return maskBuffer;
}

/**
 * Applies a binary mask to the source image to produce a transparent PNG.
 * White pixels in the mask = keep, Black = transparent.
 *
 * @param {Buffer} imageBuffer - Original car image
 * @param {Buffer} maskBuffer  - Binary mask (white=car, black=bg)
 * @param {number} width       - Target width
 * @param {number} height      - Target height
 * @returns {Promise<Buffer>}  - Transparent PNG buffer
 */
async function applyMaskToImage(imageBuffer, maskBuffer, width, height) {
    // Ensure the source image is in RGBA format at the correct dimensions
    const rgbaImage = await sharp(imageBuffer)
        .resize(width, height, { fit: 'fill' })
        .ensureAlpha()
        .raw()
        .toBuffer();

    // Resize mask to match image dimensions and convert to single-channel grayscale
    const maskGray = await sharp(maskBuffer)
        .resize(width, height, { fit: 'fill' })
        .grayscale()
        .raw()
        .toBuffer();

    // Apply mask: set alpha channel based on mask brightness
    const pixelCount = width * height;
    for (let i = 0; i < pixelCount; i++) {
        const alphaIndex = i * 4 + 3; // RGBA, alpha is 4th byte
        const maskValue = maskGray[i];  // 0-255
        rgbaImage[alphaIndex] = maskValue;
    }

    // Convert raw RGBA back to PNG
    const cutoutPng = await sharp(rgbaImage, {
        raw: { width, height, channels: 4 },
    })
        .png()
        .toBuffer();

    console.log(`[extractCar] Created transparent cutout: ${cutoutPng.length} bytes`);
    return cutoutPng;
}
