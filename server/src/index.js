/**
 * Car Compositor Server
 * Express server that composites a transparent car PNG onto a background image.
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
const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 8 * 1024 * 1024 }, // 8 MB per file
    fileFilter: (_req, file, cb) => {
        const allowed = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp'];
        if (allowed.includes(file.mimetype)) {
            cb(null, true);
        } else {
            cb(new Error(`Unsupported file type: ${file.mimetype}. Allowed: PNG, JPEG, WebP`));
        }
    },
});

// ───────────────────────────── Routes ─────────────────────────────────

/** Health check */
app.get('/health', (_req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

/**
 * POST /api/compose
 * Accepts multipart/form-data with:
 *   - carImage (PNG file with transparency)
 *   - backgroundImage (any image file)
 *   - outputFormat? ("png" | "jpg")
 *   - carScale? (0.1 – 0.9)
 */
app.post(
    '/api/compose',
    upload.fields([
        { name: 'carImage', maxCount: 1 },
        { name: 'backgroundImage', maxCount: 1 },
    ]),
    async (req, res) => {
        try {
            const carFile = req.files?.carImage?.[0];
            const bgFile = req.files?.backgroundImage?.[0];

            if (!carFile || !bgFile) {
                return res.status(400).json({
                    error: 'Both carImage and backgroundImage files are required.',
                });
            }

            const outputFormat = req.body.outputFormat === 'jpg' ? 'jpg' : 'png';
            let carScale = parseFloat(req.body.carScale);
            if (isNaN(carScale) || carScale < 0.1 || carScale > 0.9) {
                carScale = 0.55;
            }

            console.log(`[compose] Car (${carFile.size} B) + BG (${bgFile.size} B), scale=${carScale}, format=${outputFormat}`);

            const result = await composeImages({
                carBuffer: carFile.buffer,
                bgBuffer: bgFile.buffer,
                carScale,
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
