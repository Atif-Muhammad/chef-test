import React from 'react';
import { groupShoppingList, formatShoppingAmount, PANTRY_NOTE } from '../../utils/shopping';

const Line = ({ item, first }) => (
  <div
    style={{
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'baseline',
      gap: '12px',
      padding: '8px 14px',
      borderTop: first ? 'none' : '1px solid #f2ede4',
      fontSize: '0.84rem',
    }}
  >
    <span style={{ color: '#1a1814', minWidth: 0, overflowWrap: 'anywhere' }}>
      {item.name}
      {item.substitution && <span style={{ display: 'block', fontSize: '0.72rem', color: '#716c62' }}>Or: {item.substitution}</span>}
      {item.notes && <span style={{ display: 'block', fontSize: '0.72rem', color: '#716c62' }}>{item.notes}</span>}
    </span>
    <span style={{ color: '#2e3b12', fontWeight: 600, whiteSpace: 'nowrap' }}>{formatShoppingAmount(item)}</span>
  </div>
);

const Box = ({ title, note, items }) => (
  <div style={{ marginBottom: '12px' }}>
    <h4 style={{ margin: '0 0 6px', fontSize: '0.8rem', fontWeight: 700, color: '#4a463e' }}>{title}</h4>
    {note && <p style={{ margin: '0 0 6px', fontSize: '0.74rem', color: '#716c62' }}>{note}</p>}
    <div style={{ border: '1px solid #ece7de', borderRadius: '10px', overflow: 'hidden', backgroundColor: '#ffffff' }}>
      {items.map((item, i) => (
        <Line key={`${item.name}-${item.unit}-${i}`} item={item} first={i === 0} />
      ))}
    </div>
  </div>
);

/** Client-facing shopping list: combined purchase quantities by section, then Pantry Essentials. */
export default function ShoppingListView({ list = [] }) {
  const { groups, pantry } = groupShoppingList(list);
  return (
    <div>
      {groups.map((g) => (
        <Box key={g.group} title={g.group} items={g.items} />
      ))}
      {pantry.length > 0 && (
        <div style={{ marginTop: '16px', padding: '12px', borderRadius: '10px', backgroundColor: '#fbf9f5', border: '1px dashed #dcd5ca' }}>
          <Box title="Pantry Essentials" note={PANTRY_NOTE} items={pantry} />
        </div>
      )}
    </div>
  );
}
