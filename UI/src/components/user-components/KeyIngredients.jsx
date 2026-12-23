import React, { useState } from 'react';

const PREVIEW_COUNT = 8;

// Client-facing ingredient list: names only. Quantities, units and the method are private recipe data
// and are never sent to clients by the API.
export default function KeyIngredients({ ingredients = [], compact = false }) {
  const [showAll, setShowAll] = useState(false);
  const names = [...new Set(ingredients.map((ing) => (typeof ing === 'string' ? ing : ing?.name)).filter(Boolean))];
  if (names.length === 0) return null;

  const visible = showAll ? names : names.slice(0, PREVIEW_COUNT);
  const hidden = names.length - visible.length;

  return (
    <section
      style={{
        backgroundColor: '#ffffff',
        border: '1px solid var(--color-border, #ece7de)',
        borderRadius: '10px',
        padding: compact ? '14px' : '18px 20px',
        height: compact ? 'auto' : '100%',
        boxSizing: 'border-box',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: '8px', marginBottom: '12px' }}>
        <h3
          style={{
            margin: 0,
            fontSize: compact ? '0.92rem' : '1rem',
            fontWeight: 700,
            color: '#1a1814',
            fontFamily: 'var(--font-heading)',
          }}
        >
          Key Ingredients
        </h3>
        <span style={{ fontSize: '0.7rem', color: '#8c857b' }}>{names.length} ingredients</span>
      </div>

      <ul
        style={{
          listStyle: 'none',
          margin: 0,
          padding: 0,
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(min(160px, 100%), 1fr))',
          gap: '8px',
        }}
      >
        {visible.map((name) => (
          <li
            key={name}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '9px',
              padding: '8px 11px',
              borderRadius: '8px',
              backgroundColor: '#faf7f1',
              border: '1px solid #f0e9dc',
              fontSize: '0.8rem',
              color: '#3a342b',
              lineHeight: 1.35,
              minWidth: 0,
            }}
          >
            <span
              aria-hidden="true"
              style={{
                width: '7px',
                height: '7px',
                borderRadius: '50%',
                backgroundColor: 'var(--color-primary, #485c24)',
                opacity: 0.75,
                flexShrink: 0,
              }}
            />
            <span style={{ overflowWrap: 'anywhere' }}>{name}</span>
          </li>
        ))}
      </ul>

      {names.length > PREVIEW_COUNT && (
        <button
          type="button"
          onClick={() => setShowAll((v) => !v)}
          style={{
            marginTop: '12px',
            background: 'none',
            border: 'none',
            padding: 0,
            fontSize: '0.76rem',
            fontWeight: 600,
            color: 'var(--color-primary, #485c24)',
            cursor: 'pointer',
            textDecoration: 'underline',
            textUnderlineOffset: '3px',
          }}
        >
          {showAll ? 'Show fewer' : `Show all ingredients (+${hidden})`}
        </button>
      )}
    </section>
  );
}

// One shared message instead of per-dish provisional storage notes (those stay with the chef)
export const STORAGE_MESSAGE =
  'Storage and reheating guidance will be provided for each dish. Feel free to ask Chef Missy anytime.';
