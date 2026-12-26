import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  DEFAULT_PALETTE,
  EXPERIMENTS,
  PALETTES,
  type PaletteOption,
} from './data/experiments';
import { GalleryStage } from './components/GalleryStage';
import { DetailOverlay } from './components/DetailOverlay';
import { VzxLogo } from './components/VzxLogo';
import { sfx } from './utils/sfx';

export default function App() {
  const [isGrid, setIsGrid] = useState(false);
  const [centerIndex, setCenterIndex] = useState(0);
  const [titleText, setTitleText] = useState(EXPERIMENTS[0].label);
  const [activePalette, setActivePalette] = useState<PaletteOption>(DEFAULT_PALETTE);
  const [sfxEnabled, setSfxEnabled] = useState(false);
  const [selectedExpIndex, setSelectedExpIndex] = useState<number | null>(null);
  const [overlayNonce, setOverlayNonce] = useState(0);
  const [crossJumpSignal, setCrossJumpSignal] = useState(0);
  const [texturesLoaded, setTexturesLoaded] = useState(0);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const toastTimerRef = useRef<number | null>(null);
  const selectedExperiment =
    selectedExpIndex !== null ? EXPERIMENTS[selectedExpIndex] : null;

  const showToast = useCallback((message: string) => {
    setToastMsg(message);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMsg(null);
      toastTimerRef.current = null;
    }, 1800);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const handleCenterChange = useCallback((nextIndex: number) => {
    setCenterIndex(nextIndex);
    sfx.blip(1400, 0.032, 0.024);
  }, []);

  const handleTitleUpdate = useCallback((text: string) => {
    setTitleText(text);
  }, []);

  const handleOpenExperiment = useCallback((expIndex: number) => {
    sfx.blip(440, 0.055, 0.036);
    setOverlayNonce((n) => n + 1);
    setSelectedExpIndex(expIndex);
  }, []);

  const handleCloseOverlay = useCallback(() => {
    setSelectedExpIndex(null);
  }, []);

  const handleToggleSfx = useCallback(() => {
    setSfxEnabled((prev) => {
      const next = !prev;
      sfx.setEnabled(next);
      return next;
    });
  }, []);

  const handleCrossClick = useCallback(() => {
    sfx.blip(220, 0.065, 0.035);
    setCrossJumpSignal((n) => n + 1);
  }, []);

  const handleToggleGrid = useCallback(() => {
    setIsGrid((prev) => !prev);
  }, []);

  const handlePaletteSelect = useCallback((option: PaletteOption) => {
    setActivePalette(option);
  }, []);

  const tickPercent = (centerIndex / (EXPERIMENTS.length - 1)) * 100;

  return (
    <main
      className="vektor-app"
      data-mode={isGrid ? 'grid' : 'list'}
      data-active-index={centerIndex}
      data-active-label={EXPERIMENTS[centerIndex].label}
      data-palette={activePalette.id}
      data-sfx={sfxEnabled ? 'on' : 'off'}
      data-overlay-open={selectedExperiment ? 'true' : 'false'}
      data-textures-loaded={texturesLoaded}
    >
      <GalleryStage
        isGrid={isGrid}
        paletteRgb={activePalette.rgb}
        isOverlayOpen={selectedExperiment !== null}
        crossJumpSignal={crossJumpSignal}
        onCenterChange={handleCenterChange}
        onTitleUpdate={handleTitleUpdate}
        onOpenExperiment={handleOpenExperiment}
        onTexturesLoadedChange={setTexturesLoaded}
        onCrossClick={handleCrossClick}
      />

      {/* Top Navigation */}
      <nav className="top-nav" aria-label="Primary navigation">
        <button
          type="button"
          className="ui-link nav-lab"
          onClick={() => showToast('LAB.EXP — 10 EXPERIMENTS')}
        >
          LAB.EXP
        </button>

        <button
          type="button"
          className={`ui-link nav-list-grid ${isGrid ? 'is-active' : ''}`}
          onClick={handleToggleGrid}
          aria-pressed={isGrid}
        >
          LIST/GRID
        </button>

        <div className="nav-logo-wrap">
          <VzxLogo />
        </div>

        <button
          type="button"
          className="ui-link nav-about"
          onClick={() => showToast('VEKTOR LAB · CREATIVE CODE STUDIO')}
        >
          ABOUT
        </button>

        <button
          type="button"
          className="ui-link nav-talk"
          onClick={() => showToast('HELLO@VEKTOR.LAB')}
        >
          LET&apos;S TALK
        </button>
      </nav>

      {/* Center giant scrambling title */}
      <h1
        className={`hero-title ${isGrid ? 'is-hidden' : ''}`}
        aria-live="off"
        data-testid="hero-title"
      >
        {titleText}
      </h1>

      {/* Progress rule with 1x7 sliding tick */}
      <div
        className={`progress-rule ${isGrid ? 'is-hidden' : ''}`}
        aria-hidden="true"
      >
        <span
          className="progress-tick"
          style={{ left: `${tickPercent}%` }}
          data-testid="progress-tick"
        />
      </div>

      {/* Footer */}
      <footer className="site-footer">
        <button
          type="button"
          className={`ui-link foot-sfx ${sfxEnabled ? 'is-active' : ''}`}
          onClick={handleToggleSfx}
          aria-pressed={sfxEnabled}
          aria-label={sfxEnabled ? 'Disable sound effects' : 'Enable sound effects'}
        >
          <svg
            className="sfx-icon"
            viewBox="0 0 16 16"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
          >
            <path
              d="M2.5 6H5.2L8.5 3.3V12.7L5.2 10H2.5V6Z"
              stroke="currentColor"
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
            {sfxEnabled && (
              <>
                <path
                  d="M11 6C11.7 6.6 12 7.3 12 8C12 8.7 11.7 9.4 11 10"
                  stroke="currentColor"
                  strokeWidth="1.2"
                  strokeLinecap="round"
                />
                <path
                  d="M13 4.2C14.1 5.2 14.7 6.5 14.7 8C14.7 9.5 14.1 10.8 13 11.8"
                  stroke="currentColor"
                  strokeWidth="1.2"
                  strokeLinecap="round"
                />
              </>
            )}
          </svg>
          <span>SFX</span>
        </button>

        <span className="ui-text foot-hub">EXPERIMENTS HUB</span>
        <span className="ui-text foot-brand">VEKTOR</span>
        <span className="ui-text foot-copy">©2026</span>

        <div className="palette-list" role="group" aria-label="Background palette">
          {PALETTES.map((option) => {
            const active = option.id === activePalette.id;
            return (
              <button
                key={option.id}
                type="button"
                className={`palette-btn ${active ? 'is-active' : ''}`}
                onClick={() => handlePaletteSelect(option)}
                aria-pressed={active}
              >
                {active ? `▪ ${option.label}` : option.label}
              </button>
            );
          })}
        </div>
      </footer>

      {/* Detail Overlay */}
      <DetailOverlay
        experiment={selectedExperiment}
        openNonce={overlayNonce}
        onClose={handleCloseOverlay}
      />

      {/* Centered Toast */}
      <div
        className={`vektor-toast ${toastMsg ? 'is-visible' : ''}`}
        role="status"
        aria-live="polite"
        data-testid="vektor-toast"
      >
        {toastMsg ?? ''}
      </div>
    </main>
  );
}
