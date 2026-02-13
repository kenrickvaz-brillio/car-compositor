import { useState, useCallback, useRef } from 'react';
import './App.css';

const API_URL = 'http://localhost:3001';

// ──────────────────────── Dropzone Component ──────────────────────────

function Dropzone({ label, icon, file, onFile, onRemove, accept, id }) {
  const [isDragging, setIsDragging] = useState(false);
  const inputRef = useRef(null);
  const previewUrl = file ? URL.createObjectURL(file) : null;

  const handleDrag = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
  }, []);

  const handleDragIn = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  }, []);

  const handleDragOut = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  }, []);

  const handleDrop = useCallback(
    (e) => {
      e.preventDefault();
      e.stopPropagation();
      setIsDragging(false);
      const droppedFile = e.dataTransfer.files?.[0];
      if (droppedFile && droppedFile.type.startsWith('image/')) {
        onFile(droppedFile);
      }
    },
    [onFile]
  );

  const handleChange = (e) => {
    const selected = e.target.files?.[0];
    if (selected) onFile(selected);
  };

  const className = [
    'dropzone',
    isDragging && 'dropzone--active',
    file && 'dropzone--has-file',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div
      id={id}
      className={className}
      onDragEnter={handleDragIn}
      onDragLeave={handleDragOut}
      onDragOver={handleDrag}
      onDrop={handleDrop}
      onClick={() => !file && inputRef.current?.click()}
    >
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        onChange={handleChange}
        style={{ display: 'none' }}
      />

      {file ? (
        <div className="dropzone__preview">
          <img src={previewUrl} alt={label} />
          <span className="dropzone__filename">{file.name}</span>
          <button
            className="dropzone__remove"
            onClick={(e) => {
              e.stopPropagation();
              onRemove();
            }}
            title="Remove"
          >
            ✕
          </button>
        </div>
      ) : (
        <>
          <span className="dropzone__icon">{icon}</span>
          <span className="dropzone__label">{label}</span>
          <span className="dropzone__hint">
            Drag & drop or click to browse
          </span>
          <span className="dropzone__hint" style={{ marginTop: 2 }}>
            PNG, JPEG, WebP · Max 8 MB
          </span>
        </>
      )}
    </div>
  );
}

// ──────────────────────── Main App ────────────────────────────────────

function App() {
  const [carImage, setCarImage] = useState(null);
  const [bgImage, setBgImage] = useState(null);
  const [carScale, setCarScale] = useState(0.55);
  const [outputFormat, setOutputFormat] = useState('png');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null);

  const canGenerate = carImage && bgImage && !loading;

  const handleGenerate = async () => {
    if (!canGenerate) return;
    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const formData = new FormData();
      formData.append('carImage', carImage);
      formData.append('backgroundImage', bgImage);
      formData.append('carScale', carScale.toString());
      formData.append('outputFormat', outputFormat);

      const response = await fetch(`${API_URL}/api/compose`, {
        method: 'POST',
        body: formData,
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || `Server error (${response.status})`);
      }

      setResult(data);
    } catch (err) {
      setError(err.message || 'An unexpected error occurred.');
    } finally {
      setLoading(false);
    }
  };

  const handleDownload = () => {
    if (!result) return;
    const ext = result.mimeType === 'image/jpeg' ? 'jpg' : 'png';
    const link = document.createElement('a');
    link.href = `data:${result.mimeType};base64,${result.imageBase64}`;
    link.download = `car-composite.${ext}`;
    link.click();
  };

  return (
    <div className="app">
      {/* ── Header ── */}
      <header className="header">
        <span className="header__icon">🚗</span>
        <h1 className="header__title">Car Compositor</h1>
        <p className="header__subtitle">
          Upload a car photo and a background — the car is overlaid
          perfectly on your scene.
        </p>
      </header>

      {/* ── Upload Areas ── */}
      <section className="upload-section">
        <Dropzone
          id="dropzone-car"
          label="Car Image"
          icon="🏎️"
          file={carImage}
          onFile={setCarImage}
          onRemove={() => {
            setCarImage(null);
            setResult(null);
          }}
          accept="image/png,image/jpeg,image/webp"
        />
        <Dropzone
          id="dropzone-bg"
          label="Background Image"
          icon="🌄"
          file={bgImage}
          onFile={setBgImage}
          onRemove={() => {
            setBgImage(null);
            setResult(null);
          }}
          accept="image/png,image/jpeg,image/webp"
        />
      </section>

      {/* ── Controls ── */}
      <section className="controls">
        <div className="control-group">
          <label htmlFor="car-scale">Car Scale</label>
          <div className="slider-row">
            <input
              id="car-scale"
              type="range"
              min="0.1"
              max="0.9"
              step="0.05"
              value={carScale}
              onChange={(e) => setCarScale(parseFloat(e.target.value))}
            />
            <span className="slider-value">{Math.round(carScale * 100)}%</span>
          </div>
        </div>

        <div className="control-group">
          <label htmlFor="output-format">Format</label>
          <select
            id="output-format"
            value={outputFormat}
            onChange={(e) => setOutputFormat(e.target.value)}
          >
            <option value="png">PNG</option>
            <option value="jpg">JPG</option>
          </select>
        </div>

        <button
          id="generate-btn"
          className={`generate-btn ${loading ? 'generate-btn--loading' : ''}`}
          disabled={!canGenerate}
          onClick={handleGenerate}
        >
          {loading ? (
            <>
              <div className="generate-btn__spinner" />
              Processing…
            </>
          ) : (
            <>✨ Generate</>
          )}
        </button>
      </section>

      {/* ── Error ── */}
      {error && (
        <div className="error-alert" role="alert">
          <span className="error-alert__icon">⚠️</span>
          <span>{error}</span>
          <button
            className="error-alert__close"
            onClick={() => setError(null)}
            aria-label="Dismiss error"
          >
            ✕
          </button>
        </div>
      )}

      {/* ── Loading ── */}
      {loading && (
        <div className="loading-overlay">
          <div className="loading-overlay__spinner" />
          <p className="loading-overlay__text">
            Compositing images…
          </p>
          <p className="loading-overlay__subtext">
            This should only take a moment
          </p>
        </div>
      )}

      {/* ── Result ── */}
      {result && (
        <section className="result animate-slide-up">
          <div className="result__card">
            <div className="result__header">
              <h2 className="result__title">
                <span>🎨</span> Composite Result
              </h2>
              <button
                id="download-btn"
                className="result__download"
                onClick={handleDownload}
              >
                ⬇ Download
              </button>
            </div>
            <div className="result__image-container">
              <img
                className="result__image"
                src={`data:${result.mimeType};base64,${result.imageBase64}`}
                alt="Composited car on background"
              />
            </div>
          </div>
        </section>
      )}

      {/* ── Footer ── */}
      <footer className="footer">
        Powered by Sharp · Built with React + Vite
      </footer>
    </div>
  );
}

export default App;
