import React, { useState } from 'react';
import { MIN_SERVINGS, MAX_SERVINGS } from '../../utils/shopping';

/**
 * − n + control for servings (2-6). Pressing + at the maximum shows the "contact Chef Missy" hint
 * instead of going higher. A dish sold as a batch (isBatch) just says "1 batch".
 */
export default function ServingsStepper({ value, onChange, size = 'sm', label = 'servings', showHint = true, disabled = false, isBatch = false }) {
  const [hint, setHint] = useState(false);
  const current = Number(value) || MIN_SERVINGS;
  const dim = size === 'lg' ? 34 : 26;
  const font = size === 'lg' ? '0.86rem' : '0.74rem';

  if (isBatch) return <span style={{ fontSize: font, fontWeight: 700, color: '#1a1814', whiteSpace: 'nowrap' }}>1 batch</span>;

  const change = (delta) => {
    const next = current + delta;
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
      <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }} role="group" aria-label={`Number of ${label}`}>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            change(-1);
          }}
          disabled={disabled || current <= MIN_SERVINGS}
          style={btn(current > MIN_SERVINGS)}
          aria-label={`Fewer ${label}`}
        >
          −
        </button>
        <span style={{ minWidth: size === 'lg' ? '64px' : '20px', textAlign: 'center', fontSize: font, fontWeight: 700, color: '#1a1814' }} aria-live="polite">
          {current}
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
          aria-label={`More ${label}`}
        >
          +
        </button>
      </div>
      {showHint && hint && (
        <span style={{ fontSize: '0.66rem', color: '#92400e', lineHeight: 1.3 }}>
          For more than {MAX_SERVINGS} servings, please contact Chef Missy.
        </span>
      )}
    </div>
  );
}
