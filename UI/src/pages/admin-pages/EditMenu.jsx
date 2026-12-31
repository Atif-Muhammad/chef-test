import React, { useEffect, useMemo, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, AlertTriangle, ChevronDown, Plus, Trash2, RotateCcw } from 'lucide-react';
import { bookingNo } from '../../utils/bookingNumber';
import api from '../../config/shared/api';
import { askConfirm } from '../../utils/dialogs';
import Button from '../../components/shared/Button';
import Loader from '../../components/shared/Loader';
import ServingsStepper from '../../components/shared/ServingsStepper';
import AllergenSelector from '../../components/shared/AllergenSelector';
import RescheduleDialog from '../../components/admin-components/RescheduleDialog';
import CustomDishDialog from '../../components/admin-components/CustomDishDialog';
import { UNITS } from './ManageIngredients';
import { allergensMatch } from '../../utils/allergens';
import { BATCH, clampServings } from '../../utils/shopping';
import { formatArrivalWindow, formatLocalDate } from '../../utils/formatters';

const MAX_DISHES = 7;
const MAX_EXTRA_PREP = 2;

const box = { backgroundColor: '#ffffff', border: '1px solid var(--color-border, #ece7de)', borderRadius: '6px' };
const input = {
  width: '100%',
  minWidth: 0,
  height: '32px',
  padding: '0 8px',
  boxSizing: 'border-box',
  borderRadius: '4px',
  border: '1px solid var(--color-border, #ece7de)',
  backgroundColor: '#ffffff',
  fontSize: '0.76rem',
  fontFamily: 'inherit',
};
const muted = { fontSize: '0.72rem', color: '#716c62' };
const tag = (bg, color) => ({ fontSize: '0.64rem', fontWeight: 700, padding: '1px 6px', borderRadius: '3px', backgroundColor: bg, color });

const toRow = (ing) => ({
  name: ing.name,
  qty: ing.qty ?? 0,
  unit: ing.unit || '',
  substitution: ing.substitution || '',
  exclusion: Boolean(ing.exclusion),
});
const recipeRows = (dish) => (dish.recipe || []).map(toRow);
const sameRows = (a, b) => JSON.stringify(a.map(toRow)) === JSON.stringify(b.map(toRow));

// Shape used on this page: `rows` are the ingredients for this booking, per 2 servings like the recipe
// (`added` marks lines that aren't in the recipe)
const fromBooking = (d) => {
  const inRecipe = new Set(d.recipe.map((i) => i.name));
  const rows = d.adjustedIngredients.length ? d.adjustedIngredients.map(toRow) : recipeRows(d);
  return { ...d, rows: rows.map((r) => ({ ...r, added: !inRecipe.has(r.name) })) };
};
const fromCatalogue = (d, servings) => {
  const recipe = (d.ingredients || []).map((i) => ({ name: i.name, qty: i.qtyPer2, unit: i.unit }));
  return {
    dishId: d._id,
    name: d.name,
    course: d.type || 'main',
    servings: d.isBatch ? BATCH : servings,
    isBatch: Boolean(d.isBatch),
    batchYield: d.batchYield || '',
    customNotes: '',
    allergens: null,
    isDeleted: false,
    isCustom: Boolean(d.isCustom),
    isTimeIntensive: Boolean(d.isTimeIntensive),
    dishAllergens: d.allergens || [],
    recipe,
    rows: recipe.map(toRow),
  };
};
const toPayload = (dishes) =>
  dishes.map((d) => ({
    dishId: d.dishId,
    servings: d.servings,
    isBatch: d.isBatch,
    customNotes: d.customNotes,
    allergens: d.allergens,
    adjustedIngredients: sameRows(d.rows, recipeRows(d)) ? [] : d.rows.filter((r) => r.name.trim()).map(toRow),
  }));

/**
 * Chef's editor for one client's menu: dishes, servings and ingredients for this booking only.
 * Master recipes are never changed here.
 */
export default function EditMenu() {
  const { id } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  // No focus refetch: a background refresh would overwrite unsaved edits
  const menuQuery = useQuery({ queryKey: [`/admin/visits/${id}/menu`], refetchOnWindowFocus: false, staleTime: 0 });
  const data = menuQuery.data;
  const dishesQuery = useQuery({ queryKey: ['/admin/dishes', { includeCustom: 'true' }], refetchOnWindowFocus: false });
  const allergensQuery = useQuery({ queryKey: ['/admin/allergens'] });
  const masterAllergens = allergensQuery.data?.allergens || [];

  const [dishes, setDishes] = useState([]);
  const [openId, setOpenId] = useState(null);
  const [search, setSearch] = useState('');
  const [customOpen, setCustomOpen] = useState(false);
  const [rescheduleOpen, setRescheduleOpen] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '', toCheck: [] });

  useEffect(() => {
    if (data) setDishes(data.dishes.map(fromBooking));
  }, [data]);

  const savedPayload = useMemo(() => JSON.stringify(data ? toPayload(data.dishes.map(fromBooking)) : []), [data]);
  const dirty = Boolean(data) && JSON.stringify(toPayload(dishes)) !== savedPayload;
  useEffect(() => {
    if (!dirty) return undefined;
    const warn = (e) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const saveMutation = useMutation({
    mutationFn: () => api.put(`/admin/visits/${id}/menu`, { dishes: toPayload(dishes) }),
    onSuccess: async (res) => {
      setMessage({ type: 'ok', text: res.data.message, toCheck: res.data.toCheck || [] });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: [`/admin/visits/${id}/menu`] }),
        queryClient.invalidateQueries({ queryKey: [`/admin/visits/${id}/shopping-list`] }),
        queryClient.invalidateQueries({ queryKey: ['/admin/visits'] }),
      ]);
    },
    onError: (err) => setMessage({ type: 'error', text: err.response?.data?.message || err.message, toCheck: [] }),
  });

  if (menuQuery.isLoading) return <Loader message="Loading menu..." />;
  if (!data) return <div className="admin-page-container">{menuQuery.error?.message || 'Booking not found.'}</div>;

  const editable = data.editable;
  const clientAllergies = data.client?.allergies || [];
  const extraPrep = dishes.filter((d) => d.isTimeIntensive).length;
  const patch = (dishId, change) => {
    setMessage({ type: '', text: '', toCheck: [] });
    setDishes((prev) => prev.map((d) => (d.dishId === dishId ? { ...d, ...(typeof change === 'function' ? change(d) : change) } : d)));
  };
  const patchRow = (dishId, index, change) => patch(dishId, (d) => ({ rows: d.rows.map((r, i) => (i === index ? { ...r, ...change } : r)) }));

  const blockedReason = (dish) => {
    if (dishes.some((d) => d.dishId === dish._id)) return 'On this menu';
    if (dishes.length >= MAX_DISHES) return `${MAX_DISHES} dishes already`;
    if (dish.isTimeIntensive && extraPrep >= MAX_EXTRA_PREP) return `${MAX_EXTRA_PREP} Extra Prep Time already`;
    return '';
  };
  const addDish = (dish) => {
    if (blockedReason(dish)) return;
    setMessage({ type: '', text: '', toCheck: [] });
    setDishes((prev) => [...prev, fromCatalogue(dish, clampServings(data.guests))]);
  };

  const term = search.trim().toLowerCase();
  const results = term ? (dishesQuery.data?.dishes || []).filter((d) => d.name.toLowerCase().includes(term)).slice(0, 12) : [];
  const leave = async (to) => {
    const ok = !dirty || (await askConfirm('Your menu changes haven’t been saved.', { title: 'Leave without saving?', confirmText: 'Leave', cancelText: 'Keep editing', danger: true }));
    if (ok) navigate(to);
  };

  return (
    <div className="admin-page-container">
      <div className="admin-title-row" style={{ display: 'flex', justifyContent: 'flex-start', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
        <button type="button" className="admin-action-btn-outline" onClick={() => leave(`/admin/selections?visitId=${id}`)} title="Back to booking" aria-label="Back to booking">
          <ArrowLeft size={16} />
        </button>
        <h1 className="admin-page-title" style={{ margin: 0 }}>Edit Menu</h1>
      </div>
      <p className="admin-page-subtitle">
        Booking <strong>{bookingNo({ ...data, _id: data.visitId })}</strong> &bull; <strong>{data.client?.name || 'Client'}</strong> &bull; {formatLocalDate(data.visitDate)}
        {data.arrivalWindow && <> &bull; {formatArrivalWindow(data.arrivalWindow)}</>}. Changes apply to this booking only; your master recipes stay as they are.
      </p>
      {editable && (
        <div style={{ margin: '0 0 12px' }}>
          {/* Saving a new date reloads this page's data, so menu edits have to be saved first */}
          <Button variant="outline" size="sm" onClick={() => setRescheduleOpen(true)} disabled={dirty} title={dirty ? 'Save your menu changes first' : undefined}>
            Change date &amp; time
          </Button>
        </div>
      )}

      {(data.specialRequests || clientAllergies.length > 0) && (
        <div style={{ ...box, padding: '10px 14px', marginBottom: '12px', fontSize: '0.76rem', lineHeight: 1.5 }}>
          {clientAllergies.length > 0 && <div><strong style={{ color: '#b91c1c' }}>Allergies:</strong> {data.client.allergies.join(', ')}</div>}
          {data.specialRequests && <div><strong>Special requests:</strong> {data.specialRequests}</div>}
        </div>
      )}

      {!editable && (
        <div style={{ ...box, padding: '10px 14px', marginBottom: '12px', fontSize: '0.76rem', backgroundColor: '#fffbeb', color: '#92400e' }}>
          This booking is {data.status}, so its menu can no longer be edited.
        </div>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
        {dishes.length === 0 && <div style={{ ...box, ...muted, padding: '18px', textAlign: 'center' }}>No dishes on this menu yet. Add one below.</div>}
        {dishes.map((d) => {
          const isOpen = openId === d.dishId;
          const changed = !sameRows(d.rows, recipeRows(d));
          const allergens = d.allergens || d.dishAllergens;
          const conflicts = allergens.filter((a) => clientAllergies.some((c) => allergensMatch(c, a)));
          return (
            <section key={d.dishId} style={conflicts.length ? { ...box, border: '1px solid #fca5a5' } : box}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap', padding: '10px 14px' }}>
                <div style={{ flex: '1 1 200px', minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                    <strong style={{ fontSize: '0.86rem', color: '#1a1814', overflowWrap: 'anywhere' }}>{d.name}</strong>
                    {d.isCustom && <span style={tag('#eff6ff', '#1e40af')}>Custom</span>}
                    {d.isTimeIntensive && <span style={tag('#fef3c7', '#92400e')}>Extra Prep Time</span>}
                    {changed && <span style={tag('#f1f6ec', '#2e3b12')}>Ingredients changed</span>}
                    {d.isDeleted && <span style={tag('#f3f4f6', '#4b5563')}>No longer in the catalogue</span>}
                  </div>
                  <span style={{ ...muted, textTransform: 'capitalize' }}>{d.course}</span>
                  {d.isBatch && d.batchYield && <span style={muted}> · 1 batch makes {d.batchYield}</span>}
                  {conflicts.length > 0 && (
                    <span style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.72rem', color: '#b91c1c', fontWeight: 600 }}>
                      <AlertTriangle size={12} /> Contains {conflicts.join(', ')}, which this client is allergic to
                    </span>
                  )}
                </div>
                <ServingsStepper isBatch={d.isBatch} value={d.servings} onChange={(n) => patch(d.dishId, { servings: n })} disabled={!editable} />
                <Button variant="outline" size="sm" onClick={() => setOpenId(isOpen ? null : d.dishId)} aria-expanded={isOpen}>
                  Ingredients <ChevronDown size={13} style={{ transform: isOpen ? 'rotate(180deg)' : 'none' }} />
                </Button>
                {editable && (
                  <Button variant="outline" size="sm" onClick={() => setDishes((prev) => prev.filter((x) => x.dishId !== d.dishId))} aria-label={`Remove ${d.name}`} title="Remove from this menu">
                    <Trash2 size={13} color="#b91c1c" />
                  </Button>
                )}
              </div>

              {isOpen && (
                <fieldset disabled={!editable} style={{ border: 'none', borderTop: '1px solid #f2ede4', margin: 0, padding: '12px 14px', minWidth: 0 }}>
                  <p style={{ ...muted, margin: '0 0 8px' }}>{d.isBatch ? 'Amounts are for 1 batch and scale with the number of batches.' : 'Amounts are for 2 servings and scale with this dish’s servings.'}</p>
                  <div className="admin-table-scroll">
                    <div style={{ minWidth: '560px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                      <div className="edit-menu-row" style={{ ...muted, fontWeight: 600 }}>
                        <span>Ingredient</span><span>Amount</span><span>Unit</span><span>Swap with</span><span>Leave out</span>
                      </div>
                      {d.rows.map((r, i) => {
                        const isAdded = Boolean(r.added);
                        return (
                          <div key={i} className="edit-menu-row" style={{ opacity: r.exclusion ? 0.55 : 1 }}>
                            {isAdded ? (
                              <input style={input} value={r.name} placeholder="Ingredient name" aria-label="Ingredient name" onChange={(e) => patchRow(d.dishId, i, { name: e.target.value })} />
                            ) : (
                              <span style={{ fontSize: '0.78rem', color: '#1a1814', textDecoration: r.exclusion ? 'line-through' : 'none', overflowWrap: 'anywhere' }}>{r.name}</span>
                            )}
                            <input style={input} type="number" min="0" step="any" value={r.qty} aria-label={`Amount of ${r.name}`} onChange={(e) => patchRow(d.dishId, i, { qty: e.target.value === '' ? '' : Number(e.target.value) })} />
                            <select style={input} value={r.unit} aria-label={`Unit for ${r.name}`} onChange={(e) => patchRow(d.dishId, i, { unit: e.target.value })}>
                              {(UNITS.includes(r.unit) ? UNITS : [r.unit, ...UNITS]).map((u) => <option key={u} value={u}>{u || '-'}</option>)}
                            </select>
                            <input style={input} value={r.substitution} placeholder={isAdded ? '' : 'e.g. coconut milk'} disabled={isAdded} aria-label={`Swap ${r.name} with`} onChange={(e) => patchRow(d.dishId, i, { substitution: e.target.value })} />
                            {isAdded ? (
                              <button type="button" onClick={() => patch(d.dishId, { rows: d.rows.filter((_, x) => x !== i) })} aria-label={`Delete ${r.name || 'ingredient'}`} style={{ border: 'none', background: 'none', cursor: 'pointer' }}>
                                <Trash2 size={13} color="#b91c1c" />
                              </button>
                            ) : (
                              <input type="checkbox" checked={r.exclusion} aria-label={`Leave out ${r.name}`} onChange={(e) => patchRow(d.dishId, i, { exclusion: e.target.checked })} />
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', margin: '10px 0 14px' }}>
                    <Button variant="outline" size="sm" onClick={() => patch(d.dishId, { rows: [...d.rows, { name: '', qty: 0, unit: 'g', substitution: '', exclusion: false, added: true }] })}>
                      <Plus size={13} /> Add ingredient
                    </Button>
                    {changed && !d.isDeleted && (
                      <Button variant="outline" size="sm" onClick={() => patch(d.dishId, { rows: recipeRows(d) })}>
                        <RotateCcw size={13} /> Reset to recipe
                      </Button>
                    )}
                  </div>

                  <strong style={{ fontSize: '0.76rem' }}>Allergens for this booking</strong>
                  <p style={{ ...muted, margin: '2px 0 6px' }}>
                    {d.allergens ? 'Changed for this booking only.' : 'Same as the dish.'}
                    {changed && !d.allergens && ' You changed ingredients: check these still match.'}{' '}
                    {d.allergens && (
                      <button type="button" onClick={() => patch(d.dishId, { allergens: null })} style={{ border: 'none', background: 'none', padding: 0, textDecoration: 'underline', cursor: 'pointer', fontSize: 'inherit', color: '#2e3b12' }}>
                        Use the dish’s own
                      </button>
                    )}
                  </p>
                  <AllergenSelector
                    label=""
                    helperText=""
                    masterAllergens={[...masterAllergens, ...d.dishAllergens]}
                    selectedAllergens={allergens}
                    disabled={!editable}
                    onToggleAllergen={(name) => patch(d.dishId, { allergens: allergens.includes(name) ? allergens.filter((a) => a !== name) : [...allergens, name] })}
                  />

                  <label style={{ display: 'block', fontSize: '0.76rem', fontWeight: 600 }}>
                    Your note <span style={{ ...muted, fontWeight: 400 }}>(only you see this)</span>
                    <input style={{ ...input, marginTop: '4px' }} maxLength={500} value={d.customNotes} onChange={(e) => patch(d.dishId, { customNotes: e.target.value })} />
                  </label>
                </fieldset>
              )}
            </section>
          );
        })}
      </div>

      {editable && (
        <>
          <section style={{ ...box, padding: '14px', marginTop: '14px' }}>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <input
                style={{ ...input, flex: '1 1 220px', width: 'auto', height: '36px' }}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search dishes to add, including past custom dishes..."
                aria-label="Search dishes to add"
              />
              <Button variant="outline" size="sm" onClick={() => setCustomOpen(true)} disabled={dishes.length >= MAX_DISHES}>
                <Plus size={13} /> New custom dish
              </Button>
            </div>
            <p style={{ ...muted, margin: '6px 0 0' }}>
              {dishes.length} of {MAX_DISHES} dishes &bull; {extraPrep} of {MAX_EXTRA_PREP} Extra Prep Time
            </p>
            {term && (
              <div style={{ marginTop: '8px', borderTop: '1px solid #f2ede4' }}>
                {results.length === 0 && <p style={{ ...muted, margin: '10px 0 0' }}>{dishesQuery.isLoading ? 'Loading dishes...' : 'No dishes match.'}</p>}
                {results.map((d) => {
                  const blocked = blockedReason(d);
                  return (
                    <div key={d._id} style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '7px 0', borderBottom: '1px solid #f2ede4' }}>
                      <span style={{ flex: 1, minWidth: 0, fontSize: '0.78rem', overflowWrap: 'anywhere' }}>{d.name}</span>
                      <span style={d.isCustom ? tag('#eff6ff', '#1e40af') : d.isPublished ? tag('#ecfdf5', '#065f46') : tag('#f3f4f6', '#4b5563')}>
                        {d.isCustom ? 'Custom' : d.isPublished ? 'Active' : 'Inactive'}
                      </span>
                      <Button variant="outline" size="sm" disabled={Boolean(blocked)} onClick={() => addDish(d)}>{blocked || 'Add'}</Button>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <div className="edit-menu-savebar">
            <div style={{ flex: '1 1 220px', fontSize: '0.76rem', lineHeight: 1.45, color: message.type === 'error' ? '#b91c1c' : '#2e3b12' }} role="status">
              {message.text || (dirty ? 'You have unsaved changes.' : 'No changes to save.')}
              {message.toCheck.length > 0 && (
                <span style={{ display: 'block', color: '#92400e' }}>
                  You had set these amounts by hand, so check them: {message.toCheck.join(', ')}.
                </span>
              )}
            </div>
            <Link
              to={`/admin/shopping-list/${id}`}
              onClick={(e) => {
                e.preventDefault();
                leave(`/admin/shopping-list/${id}`);
              }}
              style={{ fontSize: '0.76rem', fontWeight: 600, color: '#2e3b12' }}
            >
              Shopping list
            </Link>
            <Button size="sm" onClick={() => saveMutation.mutate()} disabled={!dirty || dishes.length === 0 || saveMutation.isPending}>
              {saveMutation.isPending ? 'Saving...' : 'Save menu'}
            </Button>
          </div>
        </>
      )}

      {rescheduleOpen && (
        <RescheduleDialog visit={{ _id: id, visitDate: data.visitDate, arrivalWindow: data.arrivalWindow }} onClose={() => setRescheduleOpen(false)} />
      )}
      {customOpen && (
        <CustomDishDialog
          masterAllergens={masterAllergens}
          blockExtraPrep={extraPrep >= MAX_EXTRA_PREP}
          onClose={() => setCustomOpen(false)}
          onCreated={(dish) => {
            setCustomOpen(false);
            addDish(dish);
            queryClient.invalidateQueries({ queryKey: ['/admin/dishes'] });
          }}
        />
      )}
    </div>
  );
}
