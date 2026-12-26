import React, { useEffect, useMemo, useState } from 'react';
import type { ExperimentItem } from '../data/experiments';
import { hash2 } from '../utils/galleryMath';

interface DetailOverlayProps {
  experiment: ExperimentItem | null;
  openNonce: number;
  onClose: () => void;
}

const TOTAL_BLOCKS = 5 * 7;

export const DetailOverlay: React.FC<DetailOverlayProps> = ({
  experiment,
  openNonce,
  onClose,
}) => {
  const [blocksRevealed, setBlocksRevealed] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);
  const isOpen = experiment !== null;

  useEffect(() => {
    setImgFailed(false);
    setBlocksRevealed(false);
    if (!experiment) return;

    const raf = window.requestAnimationFrame(() => {
      setBlocksRevealed(true);
    });
    return () => window.cancelAnimationFrame(raf);
  }, [experiment, openNonce]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const blockDelays = useMemo(() => {
    const seed = (experiment?.index ?? 0) * 17 + openNonce * 7;
    return Array.from({ length: TOTAL_BLOCKS }, (_, i) => {
      const r = hash2(i % 5 + seed, Math.floor(i / 5) + seed * 0.37);
      return Math.round(300 + r * 700);
    });
  }, [experiment?.index, openNonce]);

  return (
    <div
      className={`detail-overlay ${isOpen ? 'is-open' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-hidden={!isOpen}
      aria-label={experiment ? `Experiment ${experiment.codeNumber} ${experiment.label}` : 'Experiment detail'}
      data-testid="detail-overlay"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <button
        type="button"
        className="ui-link overlay-close"
        onClick={onClose}
        tabIndex={isOpen ? 0 : -1}
      >
        CLOSE
      </button>

      {experiment && (
        <div className="overlay-grid">
          <div className="overlay-media-col">
            <div
              className="overlay-frame"
              style={{ background: experiment.fallbackGradient }}
            >
              {!imgFailed ? (
                <img
                  key={`${experiment.id}-${openNonce}`}
                  src={experiment.detailUrl}
                  alt={`${experiment.label} — ${experiment.description}`}
                  className="overlay-image"
                  referrerPolicy="no-referrer"
                  crossOrigin="anonymous"
                  onError={() => setImgFailed(true)}
                />
              ) : (
                <div className="overlay-fallback">
                  <span className="overlay-fallback-code">{experiment.label}</span>
                </div>
              )}

              <div className="overlay-block-grid" aria-hidden="true">
                {blockDelays.map((delayMs, idx) => (
                  <span
                    key={`${openNonce}-${idx}`}
                    className={`overlay-block ${blocksRevealed ? 'is-gone' : ''}`}
                    style={{ transitionDelay: `${delayMs}ms` }}
                  />
                ))}
              </div>
            </div>
          </div>

          <div className="overlay-info-col">
            <p className="overlay-kicker">EXPERIMENT {experiment.codeNumber}</p>
            <h2 className="overlay-title">{experiment.label}</h2>
            <p className="overlay-desc">{experiment.description}</p>
          </div>
        </div>
      )}
    </div>
  );
};
