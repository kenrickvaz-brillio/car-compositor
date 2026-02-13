/**
 * Car Compositor Server
 * Express server that composites a car image onto a background image.
 * Car image can be provided via file upload OR URL.
 */

import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import multer from 'multer';
import { composeImages } from './compose.js';

const app = express();
const PORT = process.env.PORT || 3001;

// ───────────────────────────── Middleware ─────────────────────────────

app.use(cors());
app.use(express.json());

// Multer: store uploads in memory (no disk writes)
// Both car and background accept any common image format
const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 8 * 1024 * 1024 }, // 8 MB per file
    fileFilter: (_req, file, cb) => {
        const allowed = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'image/avif'];
        if (allowed.includes(file.mimetype)) {
            cb(null, true);
        } else {
            cb(new Error(`Unsupported file type: ${file.mimetype}. Allowed: PNG, JPEG, WebP, AVIF`));
        }
    },
});

// ───────────────────── Fetch image from URL ───────────────────────────

async function fetchImageFromUrl(url) {
    console.log(`[fetch] Downloading image from URL: ${url}`);
    const response = await fetch(url);
    if (!response.ok) {
        throw new Error(`Failed to fetch image from URL (${response.status}): ${url}`);
    }
    const contentType = response.headers.get('content-type') || '';
    if (!contentType.startsWith('image/')) {
        throw new Error(`URL did not return an image. Content-Type: ${contentType}`);
    }
    const arrayBuffer = await response.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    console.log(`[fetch] Downloaded ${buffer.length} bytes (${contentType})`);
    return buffer;
}

// ───────────────────────────── Routes ─────────────────────────────────

/** Health check */
app.get('/health', (_req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

/**
 * POST /api/compose
 * Accepts multipart/form-data with:
 *   - carImage (file upload) OR carImageUrl (URL string)
 *   - backgroundImage (file upload, required)
 *   - outputFormat? ("png" | "jpg")
 *   - carScale? (0.1 – 1.0)
 *   - fitToBackground? ("true" | "false")
 */
app.post(
    '/api/compose',
    upload.fields([
        { name: 'carImage', maxCount: 1 },
        { name: 'backgroundImage', maxCount: 1 },
    ]),
    async (req, res) => {
        try {
            // ── Get car image (from file or URL) ──
            const carFile = req.files?.carImage?.[0];
            const carImageUrl = req.body.carImageUrl;
            let carBuffer;

            if (carFile) {
                carBuffer = carFile.buffer;
                console.log(`[compose] Car from file upload (${carFile.size} B)`);
            } else if (carImageUrl) {
                carBuffer = await fetchImageFromUrl(carImageUrl);
            } else {
                return res.status(400).json({
                    error: 'Provide either a carImage file or a carImageUrl.',
                });
            }

            // ── Get background image ──
            const bgFile = req.files?.backgroundImage?.[0];
            if (!bgFile) {
                return res.status(400).json({
                    error: 'backgroundImage file is required.',
                });
            }

            const outputFormat = req.body.outputFormat === 'jpg' ? 'jpg' : 'png';
            const fitToBackground = req.body.fitToBackground === 'true';
            const carPosition = req.body.carPosition || 'center';
            let carScale = parseFloat(req.body.carScale);
            if (isNaN(carScale) || carScale < 0.1 || carScale > 1.0) {
                carScale = 0.55;
            }

            console.log(`[compose] BG (${bgFile.size} B), scale=${carScale}, pos=${carPosition}, fitToBg=${fitToBackground}, format=${outputFormat}`);

            const result = await composeImages({
                carBuffer,
                bgBuffer: bgFile.buffer,
                carScale,
                carPosition,
                fitToBackground,
                outputFormat,
            });

            return res.json(result);
        } catch (err) {
            console.error('[compose] Error:', err);
            return res.status(500).json({
                error: err.message || 'Internal server error during composition.',
            });
        }
    }
);

// ───────────────────────── Error handling ──────────────────────────────

app.use((err, _req, res, _next) => {
    if (err instanceof multer.MulterError) {
        return res.status(400).json({ error: `Upload error: ${err.message}` });
    }
    if (err) {
        return res.status(400).json({ error: err.message });
    }
});

// ─────────────────────────── Start server ─────────────────────────────

const server = app.listen(PORT, () => {
    console.log(`🚗 Car Compositor server running on http://localhost:${PORT}`);
});

server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
        console.error(`❌ Port ${PORT} is already in use. Kill the existing process or use a different port.`);
    } else {
        console.error('❌ Server error:', err);
    }
    process.exit(1);
});
