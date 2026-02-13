import { useState, useCallback, useRef } from 'react';
import './App.css';

const API_URL = 'http://localhost:3001';

// ──────────────────────── Dropzone Component ──────────────────────────

function Dropzone({ label, icon, file, onFile, onRemove, accept, formatHint, id }) {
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
            {formatHint || 'Max 8 MB'}
          </span>
        </>
      )}
    </div>
  );
}

// ──────────────────────── Main App ────────────────────────────────────

function App() {
  // Car source: 'upload' or 'url'
  const [carSource, setCarSource] = useState('upload');
  const [carImage, setCarImage] = useState(null);
  const [carImageUrl, setCarImageUrl] = useState('');
  const [bgImage, setBgImage] = useState(null);
  const [carScale, setCarScale] = useState(0.55);
  const [carPosition, setCarPosition] = useState('center');
  const [fitToBackground, setFitToBackground] = useState(false);
  const [outputFormat, setOutputFormat] = useState('png');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null);

  const hasCarImage = carSource === 'upload' ? !!carImage : carImageUrl.trim().length > 0;
  const canGenerate = hasCarImage && bgImage && !loading;

  const handleGenerate = async () => {
    if (!canGenerate) return;
    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const formData = new FormData();

      // Car image: file or URL
      if (carSource === 'upload' && carImage) {
        formData.append('carImage', carImage);
      } else if (carSource === 'url' && carImageUrl.trim()) {
        formData.append('carImageUrl', carImageUrl.trim());
      }

      formData.append('backgroundImage', bgImage);
      formData.append('carScale', carScale.toString());
      formData.append('carPosition', carPosition);
      formData.append('fitToBackground', fitToBackground.toString());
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
          Upload or paste a car image URL and a background — the car is overlaid
          perfectly on your scene.
        </p>
      </header>

      {/* ── Upload Areas ── */}
      <section className="upload-section">
        <div className="car-input-panel">
          {/* Tab switcher */}
          <div className="car-input-tabs">
            <button
              className={`car-input-tab ${carSource === 'upload' ? 'car-input-tab--active' : ''}`}
              onClick={() => setCarSource('upload')}
            >
              📁 Upload
            </button>
            <button
              className={`car-input-tab ${carSource === 'url' ? 'car-input-tab--active' : ''}`}
              onClick={() => setCarSource('url')}
            >
              🔗 URL
            </button>
          </div>

          {carSource === 'upload' ? (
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
              accept="image/png,image/jpeg,image/webp,image/avif,.avif"
              formatHint="PNG, JPEG, WebP, AVIF · Max 8 MB"
            />
          ) : (
            <div className="url-input-panel">
              <span className="dropzone__icon">🔗</span>
              <span className="dropzone__label">Car Image URL</span>
              <input
                id="car-url-input"
                type="url"
                className="url-input"
                placeholder="https://example.com/car.png"
                value={carImageUrl}
                onChange={(e) => setCarImageUrl(e.target.value)}
              />
              {carImageUrl.trim() && (
                <div className="url-preview">
                  <img
                    src={carImageUrl.trim()}
                    alt="Car preview"
                    onError={(e) => { e.target.style.display = 'none'; }}
                    onLoad={(e) => { e.target.style.display = 'block'; }}
                  />
                  <button
                    className="dropzone__remove"
                    onClick={() => { setCarImageUrl(''); setResult(null); }}
                    title="Clear URL"
                    style={{ position: 'static', marginTop: 8 }}
                  >
                    ✕
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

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
          accept="image/png,image/jpeg,image/webp,image/avif"
          formatHint="PNG, JPEG, WebP, AVIF · Max 8 MB"
        />
      </section>

      {/* ── Controls ── */}
      <section className="controls">
        <div className="control-group">
          <label htmlFor="fit-to-bg">Scale to Background</label>
          <label className="toggle-row">
            <input
              id="fit-to-bg"
              type="checkbox"
              checked={fitToBackground}
              onChange={(e) => setFitToBackground(e.target.checked)}
            />
            <span className="toggle-label">{fitToBackground ? 'On' : 'Off'}</span>
          </label>
        </div>

        {!fitToBackground && (
          <div className="control-group">
            <label htmlFor="car-scale">Car Scale</label>
            <div className="slider-row">
              <input
                id="car-scale"
                type="range"
                min="0.1"
                max="1.0"
                step="0.05"
                value={carScale}
                onChange={(e) => setCarScale(parseFloat(e.target.value))}
              />
              <span className="slider-value">{Math.round(carScale * 100)}%</span>
            </div>
          </div>
        )}

        {!fitToBackground && (
          <div className="control-group">
            <label>Position</label>
            <div className="position-grid">
              {[
                ['top-left', '↖'], ['top-center', '↑'], ['top-right', '↗'],
                ['center-left', '←'], ['center', '•'], ['center-right', '→'],
                ['bottom-left', '↙'], ['bottom-center', '↓'], ['bottom-right', '↘'],
              ].map(([pos, icon]) => (
                <button
                  key={pos}
                  className={`position-btn ${carPosition === pos ? 'position-btn--active' : ''}`}
                  onClick={() => setCarPosition(pos)}
                  title={pos}
                >
                  {icon}
                </button>
              ))}
            </div>
          </div>
        )}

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
