# 🚗 Car Compositor

Composite car images onto custom backgrounds with ease. Upload a car image (or paste a URL) and a background — the app overlays the car onto your scene with configurable scale, position, and format options. Powered by **Sharp** for high-quality image processing.

![Node.js](https://img.shields.io/badge/Node.js-18+-green) ![React](https://img.shields.io/badge/React_19-Vite_7-purple) ![Sharp](https://img.shields.io/badge/Sharp-Image_Processing-orange)

---

## ✨ Features

- **Direct Image Overlay** – Composites a car image (with transparency) onto any background
- **Upload or URL** – Provide the car image via file upload or by pasting an image URL
- **Format Flexibility** – Accepts PNG, JPEG, WebP, and AVIF for both car and background images
- **AVIF Auto-Conversion** – AVIF images are automatically converted to PNG (preserving alpha/transparency) before compositing
- **Scale Control** – Adjust the car size from 10% to 100% of the background width
- **Scale to Background** – Toggle to stretch the car to fill the entire background
- **9-Point Position Picker** – Place the car at any of 9 anchor positions (top-left → bottom-right)
- **Multiple Output Formats** – Export the composite as PNG or JPG
- **Drag & Drop UI** – Modern, dark-themed React frontend with image previews
- **In-Memory Processing** – No files written to disk; everything stays in buffers

---

## 📁 Project Structure

```
car-compositor/
├── client/                  # Vite + React frontend
│   ├── src/
│   │   ├── App.jsx          # Main application component
│   │   ├── App.css          # Component styles
│   │   ├── index.css        # Design system & CSS variables
│   │   └── main.jsx         # Entry point
│   └── index.html
├── server/                  # Express backend
│   ├── src/
│   │   ├── index.js         # Express server, routes, multer config
│   │   ├── compose.js       # Image composition pipeline (Sharp)
│   │   └── layout.js        # Layout computation (scale + position)
│   └── tests/
│       └── layout.test.js   # Unit tests for layout logic
├── .env.example             # Environment variable template
├── package.json             # Root scripts (concurrently)
└── README.md
```

---

## 🚀 Quick Start

### Prerequisites

- **Node.js** 18+ (20+ recommended)

### 1. Clone & Install

```bash
cd car-compositor

# Install both client and server dependencies
npm run install:all
```

### 2. Configure Environment

```bash
# Copy the example env file into the server directory
cp .env.example server/.env
```

Edit `server/.env`:

```env
PORT=3001
NODE_ENV=development
```

### 3. Run

```bash
# Run both client and server concurrently
npm run dev
```

Or run them separately:

```bash
# Terminal 1 – Server
cd server && node src/index.js

# Terminal 2 – Client
cd client && npm run dev
```

- **Frontend**: http://localhost:5173
- **Backend**: http://localhost:3001
- **Health check**: http://localhost:3001/health

---

## 🖥️ UI Controls

| Control | Description |
|---|---|
| **Car Image (Upload tab)** | Drag & drop or click to upload a car image (PNG, JPEG, WebP, AVIF) |
| **Car Image (URL tab)** | Paste an image URL — the server fetches it directly |
| **Background Image** | Drag & drop or upload the background image |
| **Scale to Background** | Toggle to stretch the car to fill the entire background |
| **Car Scale** | Slider from 10% to 100% of the background width (hidden when Scale to Background is on) |
| **Position** | 3×3 grid picker to place the car at any anchor point (hidden when Scale to Background is on) |
| **Format** | Output as PNG (preserves transparency) or JPG |

### Position Grid

```
↖  ↑  ↗     top-left      top-center      top-right
←  •  →     center-left   center          center-right
↙  ↓  ↘     bottom-left   bottom-center   bottom-right
```

---

## 🔌 API Reference

### `POST /api/compose`

**Content-Type**: `multipart/form-data`

| Field | Type | Required | Description |
|---|---|---|---|
| `carImage` | File | ✅* | Car image file (PNG, JPEG, WebP, AVIF; max 8 MB) |
| `carImageUrl` | String | ✅* | URL to a car image (alternative to file upload) |
| `backgroundImage` | File | ✅ | Background image file (PNG, JPEG, WebP, AVIF; max 8 MB) |
| `carScale` | Number | ❌ | `0.1` – `1.0`, default `0.55` |
| `carPosition` | String | ❌ | Anchor position, default `"center"`. Options: `top-left`, `top-center`, `top-right`, `center-left`, `center`, `center-right`, `bottom-left`, `bottom-center`, `bottom-right` |
| `fitToBackground` | String | ❌ | `"true"` to stretch car to fill background; default `"false"` |
| `outputFormat` | String | ❌ | `"png"` (default) or `"jpg"` |

> *\* Either `carImage` (file) or `carImageUrl` (string) is required. Not both.*

**Response** (200):

```json
{
  "imageBase64": "<base64 encoded image>",
  "mimeType": "image/png"
}
```

**Error Response** (400/500):

```json
{
  "error": "Error description"
}
```

### `GET /health`

Returns `{ "status": "ok", "timestamp": "..." }`

---

## ⚙️ Composition Pipeline

1. **Load** – Car image is loaded from file upload or fetched from URL
2. **Format Detection** – Sharp detects the car image format
3. **AVIF Conversion** – If the car image is AVIF, it's converted to PNG (preserving alpha channel)
4. **Scale** – Car is resized based on the selected mode:
   - **Scale mode**: Car width = `carScale × bgWidth` (preserving aspect ratio), constrained to background bounds
   - **Fit to Background**: Car is stretched to exactly match background dimensions
5. **Position** – Car is placed at the selected anchor position on the background
6. **Composite** – Sharp composites the car onto the background using alpha blending
7. **Output** – Final image is encoded as PNG or JPEG and returned as base64

---

## 🧰 Tech Stack

### Server

| Package | Purpose |
|---|---|
| **Express** | HTTP server & routing |
| **Multer** | Multipart file upload handling (in-memory storage) |
| **Sharp** | Image processing — format conversion, resize, composite |
| **dotenv** | Environment variable loading |
| **cors** | Cross-origin resource sharing |

### Client

| Package | Purpose |
|---|---|
| **React 19** | UI framework |
| **Vite 7** | Build tool & dev server |

---

## 🧪 Tests

```bash
# Run layout computation unit tests
npm test

# Or directly
cd server && npm test
```

---

## 📝 Notes

- **No AI needed** – Direct image overlay; car images should already have transparency (alpha channel)
- **In-memory processing** – Uploads are never written to disk
- **File limits** – 8 MB per image
- **Supported formats** – PNG, JPEG, WebP, AVIF (input); PNG, JPG (output)
- **AVIF support** – Requires Sharp with libvips built with AVIF support (included by default in modern Sharp versions)
- **CORS** – Enabled for local development
- **URL fetching** – The server uses Node.js native `fetch` to download images from URLs (Node 18+)
