import { useState } from 'react';
import { ChevronLeft, ChevronRight, ZoomIn, ZoomOut, X, ShieldAlert } from 'lucide-react';

export function BookPreviewModal({ bookTitle, previews = [], onClose }) {
  const [index, setIndex] = useState(0);
  const [zoom, setZoom] = useState(1);

  if (!previews.length) {
    return (
      <div className="preview-overlay" role="dialog" aria-modal="true" style={overlayStyle}>
        <div className="card panel" style={{ maxWidth: 460, width: '92%', textAlign: 'center' }}>
          <ShieldAlert size={36} color="var(--warning)" style={{ margin: '0 auto 10px' }} />
          <h3 style={{ margin: '0 0 8px' }}>No Approved Preview Pages</h3>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.92rem' }}>
            Only publisher- or administrator-approved preview pages are shown to protect copyright.
          </p>
          <button type="button" className="btn btn-primary" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    );
  }

  const current = previews[index];

  return (
    <div role="dialog" aria-modal="true" aria-label={`Preview ${bookTitle}`} style={overlayStyle}>
      <div
        className="card"
        style={{
          width: '94%',
          maxWidth: 900,
          height: '88vh',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            padding: '12px 18px',
            borderBottom: '1px solid var(--border-color)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
          }}
        >
          <div>
            <strong style={{ fontSize: '1rem' }}>{bookTitle}</strong>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
              Approved Preview · {current.pageType?.toUpperCase()} (Page {index + 1} of {previews.length})
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => setZoom((z) => Math.max(0.7, +(z - 0.15).toFixed(2)))}
              aria-label="Zoom out"
            >
              <ZoomOut size={15} />
            </button>
            <span style={{ fontSize: '0.84rem', minWidth: 44, textAlign: 'center' }}>{Math.round(zoom * 100)}%</span>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => setZoom((z) => Math.min(2.2, +(z + 0.15).toFixed(2)))}
              aria-label="Zoom in"
            >
              <ZoomIn size={15} />
            </button>
            <button type="button" className="btn btn-outline btn-sm" onClick={onClose} aria-label="Close preview">
              <X size={16} />
            </button>
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            gap: 8,
            padding: '8px 18px',
            background: 'var(--bg-subtle)',
            borderBottom: '1px solid var(--border-color)',
            overflowX: 'auto',
          }}
        >
          {previews.map((p, i) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setIndex(i)}
              className={`btn btn-sm ${i === index ? 'btn-primary' : 'btn-outline'}`}
            >
              {p.pageType === 'cover' ? 'Cover' : p.pageType === 'toc' ? 'Index / TOC' : `Sample ${i + 1}`}
            </button>
          ))}
        </div>

        <div
          style={{
            flex: 1,
            overflow: 'auto',
            background: '#2c2f38',
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'flex-start',
            padding: 24,
          }}
        >
          {current.mimeType === 'application/pdf' ? (
            <iframe
              title={`Preview page ${index + 1}`}
              src={`/api/v1/books/previews/${current.id}/file#toolbar=0`}
              style={{
                width: `${Math.min(100, zoom * 85)}%`,
                height: '100%',
                border: 'none',
                background: '#fff',
                borderRadius: 6,
              }}
            />
          ) : (
            <img
              src={`/api/v1/books/previews/${current.id}/file`}
              alt={`Preview ${current.pageType} ${index + 1}`}
              style={{
                transform: `scale(${zoom})`,
                transformOrigin: 'top center',
                maxWidth: '100%',
                background: '#fff',
                borderRadius: 6,
                boxShadow: 'var(--shadow-lg)',
              }}
            />
          )}
        </div>

        <div
          style={{
            padding: '10px 18px',
            borderTop: '1px solid var(--border-color)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <button
            type="button"
            className="btn btn-outline btn-sm"
            disabled={index === 0}
            onClick={() => setIndex((i) => Math.max(0, i - 1))}
          >
            <ChevronLeft size={16} />
            Previous
          </button>
          <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
            Sample excerpt only — purchase full edition to read the complete book.
          </span>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            disabled={index === previews.length - 1}
            onClick={() => setIndex((i) => Math.min(previews.length - 1, i + 1))}
          >
            Next
            <ChevronRight size={16} />
          </button>
        </div>
      </div>
    </div>
  );
}

const overlayStyle = {
  position: 'fixed',
  inset: 0,
  zIndex: 1000,
  background: 'rgba(15, 17, 25, 0.72)',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
};
