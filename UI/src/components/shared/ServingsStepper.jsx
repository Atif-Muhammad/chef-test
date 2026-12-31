import React, { useState } from 'react';
import { BATCH, batchLabel, MIN_SERVINGS, MAX_SERVINGS } from '../../utils/shopping';

/**
 * − n + control for servings (2-6). Pressing + at the maximum shows the "contact Chef Missy" hint
 * instead of going higher. With isBatch it counts batches, 1 to 3 (saved as 2, 4 or 6).
 */
export default function ServingsStepper({ value, onChange, size = 'sm', label = 'servings', showHint = true, disabled = false, isBatch = false }) {
  const [hint, setHint] = useState(false);
  const current = Number(value) || MIN_SERVINGS;
  const step = isBatch ? BATCH : 1;
  const unit = isBatch ? 'batches' : label;
  const dim = size === 'lg' ? 34 : 26;
  const font = size === 'lg' ? '0.86rem' : '0.74rem';

  const change = (delta) => {
    const next = current + delta * step;
    if (next > MAX_SERVINGS) {
      setHint(true);
      return;
    }
    setHint(false);
    if (next < MIN_SERVINGS) return;
    onChange(next);
  };

  const btn = (enabled) => ({
    width: `${dim}px`,
    height: `${dim}px`,
    borderRadius: '4px',
    border: '1px solid var(--color-border, #dcd5ca)',
    backgroundColor: enabled ? '#ffffff' : '#f5f2ec',
    color: enabled ? 'var(--color-primary, #2e3b12)' : '#b3ada2',
    cursor: enabled && !disabled ? 'pointer' : 'not-allowed',
    fontSize: font,
    fontWeight: 700,
    lineHeight: 1,
    padding: 0,
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
  });

  return (
    <div style={{ display: 'inline-flex', flexDirection: 'column', alignItems: 'flex-start', gap: '4px' }}>
      <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }} role="group" aria-label={`Number of ${unit}`}>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            change(-1);
          }}
          disabled={disabled || current <= MIN_SERVINGS}
          style={btn(current > MIN_SERVINGS)}
          aria-label={`Fewer ${unit}`}
        >
          −
        </button>
        <span style={{ minWidth: size === 'lg' ? '64px' : '20px', whiteSpace: 'nowrap', textAlign: 'center', fontSize: font, fontWeight: 700, color: '#1a1814' }} aria-live="polite">
          {isBatch ? batchLabel(current) : current}
          {size === 'lg' ? ` ${label}` : ''}
        </span>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            change(1);
          }}
          disabled={disabled}
          style={btn(current < MAX_SERVINGS)}
          aria-label={`More ${unit}`}
        >
          +
        </button>
      </div>
      {showHint && hint && (
        <span style={{ fontSize: '0.66rem', color: '#92400e', lineHeight: 1.3 }}>
          {isBatch ? 'Up to 3 batches per dish.' : `For more than ${MAX_SERVINGS} servings, please contact Chef Missy.`}
        </span>
      )}
    </div>
  );
}
