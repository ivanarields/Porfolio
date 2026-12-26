import React from 'react';

export const VzxLogo: React.FC = () => {
  return (
    <div className="vzx-logo" aria-label="VEKTOR LAB VZX">
      <svg
        className="vzx-glyph"
        viewBox="0 0 40 46"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        {/* Vertical stem */}
        <line x1="20" y1="2" x2="20" y2="34" stroke="#e7e4ee" strokeWidth="1.6" strokeLinecap="square" />
        {/* Upper cross bar */}
        <line x1="9" y1="11" x2="31" y2="11" stroke="#e7e4ee" strokeWidth="1.6" strokeLinecap="square" />
        {/* Side ticks */}
        <line x1="5" y1="21" x2="10.5" y2="21" stroke="#e7e4ee" strokeWidth="1.6" strokeLinecap="square" />
        <line x1="29.5" y1="21" x2="35" y2="21" stroke="#e7e4ee" strokeWidth="1.6" strokeLinecap="square" />
        {/* Center circle r=7 and inner dot r=2.4 */}
        <circle cx="20" cy="21" r="7" fill="var(--base)" stroke="#e7e4ee" strokeWidth="1.6" />
        <circle cx="20" cy="21" r="2.4" fill="#e7e4ee" />
        {/* Lower bar / two little legs */}
        <line x1="12" y1="34" x2="28" y2="34" stroke="#e7e4ee" strokeWidth="1.6" strokeLinecap="square" />
        <line x1="13.5" y1="34" x2="10.5" y2="44" stroke="#e7e4ee" strokeWidth="1.6" strokeLinecap="square" />
        <line x1="26.5" y1="34" x2="29.5" y2="44" stroke="#e7e4ee" strokeWidth="1.6" strokeLinecap="square" />
      </svg>
      <span className="vzx-wordmark">VZX</span>
    </div>
  );
};
