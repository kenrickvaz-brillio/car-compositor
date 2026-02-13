# 🚗 Car Compositor

AI-powered car image compositor — extract a car from any photo and composite it onto a custom background, powered by **Azure OpenAI** for segmentation and **Sharp** for image processing.

![Architecture](https://img.shields.io/badge/Azure_OpenAI-GPT--4o-blue) ![Node.js](https://img.shields.io/badge/Node.js-20+-green) ![React](https://img.shields.io/badge/React-Vite-purple)

---

## ✨ Features

- **AI Car Extraction** – Uses Azure OpenAI (GPT-4o with vision) to generate a segmentation mask of the primary car
- **Transparent Cutout** – Applies the mask to produce a clean transparent PNG with Sharp
- **Smart Compositing** – Centers the car on your background, scaled to fit (configurable 10%–90%)
- **Multiple Formats** – Output as PNG (with transparency preserved) or JPG
- **Drag & Drop UI** – Clean, modern React frontend with image previews
- **In-Memory Processing** – No files written to disk; everything stays in buffers

---

## 📁 Project Structure

```
car-compositor/
├── client/              # Vite + React frontend
│   ├── src/
│   │   ├── App.jsx      # Main application component
│   │   ├── App.css      # Component styles
│   │   ├── index.css    # Design system & globals
│   │   └── main.jsx     # Entry point
│   └── index.html
├── server/              # Express backend
│   ├── src/
│   │   ├── index.js     # Express server & routes
│   │   ├── compose.js   # Composition pipeline
│   │   ├── extractCar.js # Azure OpenAI integration
│   │   └── layout.js    # Layout computation (testable)
│   └── tests/
│       └── layout.test.js
├── .env.example         # Environment variable template
├── package.json         # Root scripts (concurrently)
└── README.md
```

---

## 🚀 Quick Start

### Prerequisites

- **Node.js** 18+ (20+ recommended)
- **Azure OpenAI** deployment with a **GPT-4o** (or GPT-4 Turbo with Vision) model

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

Edit `server/.env` with your Azure OpenAI credentials:

```env
AZURE_OPENAI_ENDPOINT=https://your-resource.openai.azure.com
AZURE_OPENAI_API_KEY=your-api-key-here
AZURE_OPENAI_DEPLOYMENT=gpt-4o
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
cd server && npm run dev

# Terminal 2 – Client
cd client && npm run dev
```

- **Frontend**: http://localhost:5173
- **Backend**: http://localhost:3001
- **Health check**: http://localhost:3001/health

---

## 🔌 API Contract

### `POST /api/compose`

**Content-Type**: `multipart/form-data`

| Field | Type | Required | Description |
|---|---|---|---|
| `carImage` | File | ✅ | Car photo (PNG, JPEG, WebP; max 8 MB) |
| `backgroundImage` | File | ✅ | Background image (PNG, JPEG, WebP; max 8 MB) |
| `outputFormat` | String | ❌ | `"png"` (default) or `"jpg"` |
| `carScale` | Number | ❌ | 0.1–0.9, default 0.55 |

**Response** (200):

```json
{
  "imageBase64": "<base64 encoded image>",
  "mimeType": "image/png",
  "debug": {
    "bgDimensions": { "width": 1920, "height": 1080 },
    "carOrigDimensions": { "width": 800, "height": 400 },
    "layout": {
      "scaledWidth": 1056,
      "scaledHeight": 528,
      "x": 432,
      "y": 276,
      "effectiveScale": 0.55
    },
    "maskPreview": "<base64 mask>"
  }
}
```

> Debug fields are only included when `NODE_ENV=development`.

### `GET /health`

Returns `{ "status": "ok", "timestamp": "..." }`

---

## 🤖 Azure OpenAI Model Requirements

### Recommended

- **GPT-4o** – Best results for image understanding and mask generation
- **GPT-4 Turbo with Vision** – Also works well

### Deployment Setup

1. Go to [Azure OpenAI Studio](https://oai.azure.com/)
2. Create a deployment of **GPT-4o** (or gpt-4-turbo)
3. Note down:
   - **Endpoint**: Your resource endpoint (e.g., `https://myresource.openai.azure.com`)
   - **API Key**: Found under Keys & Endpoint
   - **Deployment Name**: The name you gave the deployment

### How Extraction Works

1. The car image is sent to Azure OpenAI with a prompt requesting a **binary segmentation mask**
2. The model analyzes the image and returns a base64-encoded PNG mask (white = car, black = background)
3. Sharp applies this mask as an alpha channel to the original car image
4. The result is a transparent PNG cutout of just the car

### Limitations

- GPT-4o excels at understanding image content but may produce approximate masks
- For production-grade segmentation, consider supplementing with a dedicated segmentation model (e.g., SAM, U-Net)
- The mask quality depends on image clarity, car visibility, and contrast with background

---

## 🧪 Tests

```bash
# Run layout computation unit tests
npm test

# Or directly
cd server && npm test
```

---

## ⚙️ Composition Algorithm

1. **Scale**: Car width = `carScale × bgWidth` (preserving aspect ratio)
2. **Height Constraint**: If scaled height > 80% of bgHeight, reduce to fit
3. **Center**: Place car at `((bgWidth - carWidth) / 2, (bgHeight - carHeight) / 2)`

---

## 📝 Notes

- **No paid APIs**: Only Azure OpenAI is used for AI processing; no remove.bg or similar services
- **In-memory processing**: Uploads are never written to disk
- **File limits**: 8 MB per image; only PNG, JPEG, and WebP accepted
- **CORS**: Enabled for local development
