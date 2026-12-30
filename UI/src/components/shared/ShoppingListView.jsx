import React from 'react';
import { groupShoppingList, clientAmount, HOME_TITLE, PANTRY_NOTE } from '../../utils/shopping';

/** Client-facing shopping list, view only: combined purchase quantities by section, then Check at Home. */
export default function ShoppingListView({ list = [] }) {
  const { groups, pantry } = groupShoppingList(list);
  const sections = pantry.length ? [...groups, { group: HOME_TITLE, note: PANTRY_NOTE, items: pantry }] : groups;
  const noteOf = (i) => [i.substitution && `Or: ${i.substitution}`, i.notes].filter(Boolean).join('. ');
  const hasNotes = list.some(noteOf);
  const columns = hasNotes ? 3 : 2;

  return (
    <table className="shopping-table">
      <thead>
        <tr>
          <th scope="col">Ingredient</th>
          <th scope="col">Amount</th>
          {hasNotes && <th scope="col">Notes</th>}
        </tr>
      </thead>
      {sections.map((s) => (
        <tbody key={s.group}>
          <tr className="shopping-table-section">
            <th colSpan={columns} scope="rowgroup">
              {s.group}
              {s.note && <span>{s.note}</span>}
            </th>
          </tr>
          {s.items.map((item, i) => (
            <tr key={`${item.name}-${item.unit}-${i}`}>
              <td>{item.name}</td>
              <td className="shopping-table-amount">{clientAmount(item)}</td>
              {hasNotes && <td className="shopping-table-note">{noteOf(item)}</td>}
            </tr>
          ))}
        </tbody>
      ))}
    </table>
  );
}
