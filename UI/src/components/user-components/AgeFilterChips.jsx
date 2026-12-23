import React from 'react';
import { AGE_GROUPS } from '../../utils/ageGroups';

/**
 * Kids age filter: All Ages, 1–2, 3–5, 6+ years. Several groups can be chosen;
 * none chosen means All Ages.
 */
export default function AgeFilterChips({ value = [], onChange }) {
  const chip = (active) => ({
    padding: '5px 11px',
    borderRadius: '999px',
    border: active ? '1px solid #059669' : '1px solid #d1e7dd',
    backgroundColor: active ? '#ecfdf5' : '#ffffff',
    color: active ? '#065f46' : '#3f6b57',
    fontSize: '0.74rem',
    fontWeight: active ? 700 : 500,
    cursor: 'pointer',
    whiteSpace: 'nowrap',
  });

  const toggle = (group) => {
    const next = value.includes(group) ? value.filter((g) => g !== group) : [...value, group];
    onChange(AGE_GROUPS.map((g) => g.value).filter((g) => next.includes(g)));
  };

  return (
    <div role="group" aria-label="Filter Kids dishes by age" style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' }}>
      <button type="button" aria-pressed={value.length === 0} onClick={() => onChange([])} style={chip(value.length === 0)}>
        All Ages
      </button>
      {AGE_GROUPS.map((g) => (
        <button key={g.value} type="button" aria-pressed={value.includes(g.value)} onClick={() => toggle(g.value)} style={chip(value.includes(g.value))}>
          {g.label}
        </button>
      ))}
    </div>
  );
}
