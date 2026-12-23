import React, { useState } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { Plus, Trash2 } from 'lucide-react';
import api from '../../config/shared/api';
import Dialog from '../shared/Dialog';
import Button from '../shared/Button';
import FormInput from '../shared/FormInput';
import CustomSelect from '../shared/CustomSelect';
import AllergenSelector from '../shared/AllergenSelector';
import { UNITS } from '../../pages/admin-pages/ManageIngredients';

const field = {
  width: '100%',
  minWidth: 0,
  height: '32px',
  padding: '0 8px',
  boxSizing: 'border-box',
  borderRadius: '4px',
  border: '1px solid var(--color-border, #ece7de)',
  fontSize: '0.76rem',
  fontFamily: 'inherit',
};

/** Creates a custom dish: hidden from clients' catalogue, reusable on other bookings, convertible later. */
export default function CustomDishDialog({ masterAllergens = [], blockExtraPrep = false, onClose, onCreated }) {
  const categoriesQuery = useQuery({ queryKey: ['/admin/categories'] });
  const categories = categoriesQuery.data?.categories || [];
  const [name, setName] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [isTimeIntensive, setTimeIntensive] = useState(false);
  const [allergens, setAllergens] = useState([]);
  const [rows, setRows] = useState([]);
  const [error, setError] = useState('');

  const createMutation = useMutation({
    mutationFn: (body) => api.post('/admin/dishes', body),
    onSuccess: (res) => onCreated(res.data.dish),
    onError: (err) => setError(err.response?.data?.message || err.message),
  });
  const chosenCategory = categoryId || categories[0]?._id || '';
  const save = () => {
    if (!name.trim() || !chosenCategory) {
      setError('Please give the dish a name and a category.');
      return;
    }
    setError('');
    createMutation.mutate({
      name: name.trim(),
      categoryId: chosenCategory,
      isCustom: true,
      isTimeIntensive,
      allergens,
      ingredients: rows
        .filter((r) => r.name.trim())
        .map((r) => ({ name: r.name.trim(), qtyPer2: Math.max(0, Number(r.qty) || 0), unit: r.unit || 'g' })),
    });
  };
  const patchRow = (i, change) => setRows((prev) => prev.map((r, x) => (x === i ? { ...r, ...change } : r)));

  return (
    <Dialog
      isOpen
      onClose={() => !createMutation.isPending && onClose()}
      title="New Custom Dish"
      maxWidth="560px"
      footer={
        <div className="dialog-footer-actions" style={{ width: '100%', justifyContent: 'flex-end' }}>
          <Button variant="outline" size="sm" onClick={onClose} disabled={createMutation.isPending}>Cancel</Button>
          <Button size="sm" onClick={save} disabled={createMutation.isPending}>{createMutation.isPending ? 'Adding...' : 'Add to menu'}</Button>
        </div>
      }
    >
      <p style={{ margin: '0 0 12px', fontSize: '0.74rem', color: '#716c62', lineHeight: 1.45 }}>
        Clients won’t find this dish in the catalogue. You can reuse it on other menus, or turn it into a catalogue dish later in Manage Dishes.
      </p>
      <FormInput label="Dish Name" required value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Grandma’s chicken pie" autoFocus />
      <CustomSelect label="Category" required value={chosenCategory} onChange={setCategoryId} options={categories.map((c) => ({ value: c._id, label: c.name }))} />
      <label style={{ display: 'flex', gap: '8px', alignItems: 'center', fontSize: '0.76rem', margin: '10px 0' }}>
        <input type="checkbox" checked={isTimeIntensive} disabled={blockExtraPrep} onChange={(e) => setTimeIntensive(e.target.checked)} />
        Extra Prep Time (30+ minutes)
        {blockExtraPrep && <span style={{ color: '#716c62' }}>: this menu already has 2</span>}
      </label>
      <AllergenSelector
        label="Allergens"
        helperText="Tick every allergen: the client sees these on their menu."
        masterAllergens={masterAllergens}
        selectedAllergens={allergens}
        onToggleAllergen={(a) => setAllergens((prev) => (prev.includes(a) ? prev.filter((x) => x !== a) : [...prev, a]))}
      />
      <strong style={{ display: 'block', fontSize: '0.76rem', margin: '10px 0 4px' }}>
        Ingredients for 2 servings <span style={{ fontWeight: 400, color: '#716c62' }}>(optional, used for the shopping list)</span>
      </strong>
      {rows.map((r, i) => (
        <div key={i} style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 70px 80px 28px', gap: '6px', marginBottom: '6px' }}>
          <input style={field} value={r.name} placeholder="Ingredient" aria-label="Ingredient name" onChange={(e) => patchRow(i, { name: e.target.value })} />
          <input style={field} type="number" min="0" step="any" value={r.qty} aria-label="Amount" onChange={(e) => patchRow(i, { qty: e.target.value })} />
          <select style={field} value={r.unit} aria-label="Unit" onChange={(e) => patchRow(i, { unit: e.target.value })}>
            {UNITS.map((u) => <option key={u} value={u}>{u}</option>)}
          </select>
          <button type="button" onClick={() => setRows((prev) => prev.filter((_, x) => x !== i))} aria-label="Delete ingredient" style={{ border: 'none', background: 'none', cursor: 'pointer' }}>
            <Trash2 size={13} color="#b91c1c" />
          </button>
        </div>
      ))}
      <Button variant="outline" size="sm" onClick={() => setRows((prev) => [...prev, { name: '', qty: '', unit: 'g' }])}>
        <Plus size={13} /> Add ingredient
      </Button>
      {error && <p role="alert" style={{ margin: '10px 0 0', fontSize: '0.76rem', color: '#b91c1c' }}>{error}</p>}
    </Dialog>
  );
}
