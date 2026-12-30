import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useParams, Link } from 'react-router-dom';
import { Clock, Plus, Copy, RotateCw, Save, Printer, ArrowLeft } from 'lucide-react';
import { bookingNo } from '../../utils/bookingNumber';
import api from '../../config/shared/api';
import { askConfirm, showAlert } from '../../utils/dialogs';
import Card from '../../components/shared/Card';
import Button from '../../components/shared/Button';
import Dialog from '../../components/shared/Dialog';
import Loader from '../../components/shared/Loader';
import CustomSelect from '../../components/shared/CustomSelect';
import { UNITS } from './ManageIngredients';
import { SHOPPING_GROUPS, DEFAULT_GROUP, HOME_TITLE, servingsSummary, dishServingsLabel, shoppingListMessage, formatShoppingAmount, servingsText } from '../../utils/shopping';
import { ShoppingListSkeleton } from '../../components/skeletons';
import {
  PrinterIcon,
  WarningIcon,
  CheckCircleIcon,
  ClipboardIcon,
  TrashIcon,
  SearchIcon,
} from '../../components/shared/Icons';
import { formatArrivalWindow, formatLocalDate } from '../../utils/formatters';

const GRID = 'minmax(160px, 2fr) 80px 70px 80px 90px 150px 50px minmax(160px, 1.5fr) 30px';

export default function ShoppingList() {
  const { id } = useParams();
  const [items, setItems] = useState([]);
  const [saveMessage, setSaveMessage] = useState('');

  // "Fill from Previous Shopping List" modal state
  const [copyModalOpen, setCopyModalOpen] = useState(false);
  const [copySearch, setCopySearch] = useState('');

  const queryClient = useQueryClient();

  // No focus refetch here: a background refresh would overwrite unsaved list edits
  const listQuery = useQuery({
    queryKey: [`/admin/visits/${id}/shopping-list`],
    refetchOnWindowFocus: false,
  });
  const data = listQuery.data || null;
  const loading = listQuery.isLoading;

  useEffect(() => {
    if (listQuery.data) setItems(listQuery.data.shoppingList || []);
  }, [listQuery.data]);

  // Visits with non-empty shopping lists (excluding this one) load when the copy modal opens
  const visitsQuery = useQuery({ queryKey: ['/admin/visits'], enabled: copyModalOpen });
  const availableVisits = (visitsQuery.data?.visits || []).filter(
    (v) => v._id !== id && Array.isArray(v.shoppingList) && v.shoppingList.length > 0
  );
  const loadingVisits = visitsQuery.isLoading;

  const refreshLists = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: [`/admin/visits/${id}/shopping-list`] }),
      queryClient.invalidateQueries({ queryKey: ['/admin/visits'] }),
    ]);
  const copyMutation = useMutation({
    mutationFn: (sourceVisitId) => api.post(`/admin/visits/${id}/shopping-list/copy`, { sourceVisitId }),
    onSuccess: refreshLists,
  });
  const saveMutation = useMutation({
    mutationFn: (shoppingList) => api.patch(`/admin/visits/${id}/shopping-list`, { shoppingList }),
    onSuccess: refreshLists,
  });
  const regenerateMutation = useMutation({
    mutationFn: () => api.post(`/admin/visits/${id}/shopping-list/regenerate`),
    onSuccess: refreshLists,
  });
  // Release the list to the client: on its own (menu already confirmed) or together with confirming the menu.
  // Unsaved edits are saved first so the client gets exactly what is on screen.
  const releaseMutation = useMutation({
    mutationFn: async (mode) => {
      await api.patch(`/admin/visits/${id}/shopping-list`, { shoppingList: items });
      return mode === 'confirm'
        ? api.post(`/admin/visits/${id}/confirm-and-share`)
        : api.post(`/admin/visits/${id}/shopping-list/share`);
    },
    onSuccess: refreshLists,
  });
  const handleRelease = async (mode) => {
    const question =
      mode === 'confirm'
        ? 'Save, confirm the menu and share this shopping list? The client gets one alert and one email.'
        : 'Save and share this shopping list with the client?';
    if (!(await askConfirm(question, { title: 'Share shopping list', confirmText: mode === 'confirm' ? 'Confirm & share' : 'Share' }))) return;
    setSaveMessage('');
    try {
      const res = await releaseMutation.mutateAsync(mode);
      setSaveMessage(res.data?.message || 'Shared with the client.');
    } catch (err) {
      setSaveMessage(`Error: ${err.response?.data?.message || err.message}`);
    }
  };
  const copying = copyMutation.isPending;
  const saving = saveMutation.isPending;
  const recalculating = regenerateMutation.isPending;

  const handleOpenCopyModal = () => {
    setCopyModalOpen(true);
  };

  const handleCopyFromVisit = async (sourceVisit) => {
    try {
      const res = await copyMutation.mutateAsync(sourceVisit._id);
      setItems(res.data.shoppingList || []);
      setSaveMessage(
        `Filled ${res.data.shoppingList?.length || 0} items from previous booking on ${formatLocalDate(
          sourceVisit.visitDate
        )}! You can now adjust quantities, notes, or add items before saving.`
      );
      setCopyModalOpen(false);
    } catch (err) {
      showAlert(`Copy error: ${err.response?.data?.message || err.message}`);
    }
  };

  const handleItemChange = (index, field, value) => {
    const next = [...items];
    next[index] = { ...next[index], [field]: field === 'quantity' ? parseFloat(value) || 0 : value };
    setItems(next);
  };

  // WhatsApp gets the saved list the client already sees, never unsaved edits
  const hasUnsaved = JSON.stringify(items) !== JSON.stringify(data?.shoppingList || []);
  const shareOnWhatsApp = () => {
    const text = shoppingListMessage({ clientName: data.client?.name, date: formatLocalDate(data.visitDate), bookingNumber: data.bookingNumber, list: data.shoppingList });
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
  };

  // Lines shown by client section, Check at Home last; idx stays the line's place in `items`
  const indexed = items.map((item, idx) => ({ item, idx }));
  const extraGroups = [...new Set(items.map((i) => i.group).filter((g) => g && !SHOPPING_GROUPS.includes(g)))];
  const sections = [
    ...[...SHOPPING_GROUPS, ...extraGroups].map((g) => ({
      title: g,
      rows: indexed.filter(({ item }) => !item.isPantry && (item.group || DEFAULT_GROUP) === g),
    })),
    { title: HOME_TITLE, rows: indexed.filter(({ item }) => item.isPantry) },
  ].filter((sec) => sec.rows.length > 0);

  const addItem = () => {
    setItems([
      ...items,
      { name: '', quantity: 1, unit: 'pcs', packInfo: '', group: DEFAULT_GROUP, isPantry: false, substitution: '', notes: '', adminAdjustment: true },
    ]);
  };

  const removeItem = (index) => {
    setItems(items.filter((_, i) => i !== index));
  };

  const handleSave = async () => {
    setSaveMessage('');
    try {
      await saveMutation.mutateAsync(items);
      setSaveMessage('Shopping list saved for this booking! Master recipes remain untouched.');
    } catch (err) {
      setSaveMessage(`Error: ${err.message}`);
    }
  };

  const handleRegenerate = async () => {
    if (
      !(await askConfirm('Recalculate the shopping list from the current recipes and each dish\'s servings? Lines you edited or added, substitutions and notes are kept.', { title: 'Recalculate shopping list?', confirmText: 'Recalculate' }))
    ) {
      return;
    }
    setSaveMessage('');
    try {
      const res = await regenerateMutation.mutateAsync();
      setItems(res.data.shoppingList || []);
      setSaveMessage('Shopping list refreshed from current master recipes!');
    } catch (err) {
      setSaveMessage(`Error recalculating: ${err.message}`);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  if (loading) return <ShoppingListSkeleton />;
  if (!data)
    return (
      <div style={{ maxWidth: '1180px', margin: '0 auto', padding: '12px 0' }}>Booking not found.</div>
    );

  const currentClientId = data.client?._id || data.client?.id;

  // Filter available visits in copy modal
  const filteredCopyVisits = availableVisits.filter((v) => {
    if (!copySearch.trim()) return true;
    const q = copySearch.toLowerCase();
    const cName = v.userId?.name?.toLowerCase() || '';
    const dishesStr = (v.dishes || [])
      .map((d) => (d.dishId?.name || '').toLowerCase())
      .join(' ');
    return cName.includes(q) || dishesStr.includes(q);
  });

  return (
    <div className="admin-page-container">
      {/* Title Row with Action Buttons at the End (justify-between) */}
      <div className="admin-title-row no-print" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%', marginBottom: '4px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Link
            to="/admin/selections"
            className="admin-action-btn-outline"
            title="Back to Client Selections"
            style={{ width: '32px', height: '32px' }}
          >
            <ArrowLeft size={16} />
          </Link>
          <h1 className="admin-page-title" style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '6px', whiteSpace: 'nowrap' }}>
            <ClipboardIcon size={18} color="var(--color-primary, #2e3b12)" style={{ flexShrink: 0 }} />
            <span>Booking Shopping List</span>
          </h1>
        </div>

        <div className="admin-title-actions admin-title-actions-2col">
          <button
            type="button"
            className="admin-action-btn"
            onClick={addItem}
            title="Add Ingredient Item"
          >
            <Plus size={16} />
          </button>
          <button
            type="button"
            className="admin-action-btn-outline"
            onClick={handleOpenCopyModal}
            title="Fill from Previous Shopping List"
            style={{ backgroundColor: '#fff7ed', borderColor: '#fed7aa', color: '#9a3412' }}
          >
            <Copy size={15} />
          </button>
          <button
            type="button"
            className="admin-action-btn-outline"
            onClick={handleRegenerate}
            disabled={recalculating}
            title="Recalculate from Current Dish Recipes"
          >
            <RotateCw size={15} className={recalculating ? 'animate-spin' : ''} />
          </button>
          <button
            type="button"
            className="admin-action-btn"
            onClick={handleSave}
            disabled={saving}
            title="Save Shopping List"
          >
            <Save size={15} />
          </button>
          <button
            type="button"
            className="admin-action-btn-outline"
            onClick={handlePrint}
            title="Print Shopping List"
          >
            <Printer size={15} />
          </button>
        </div>
      </div>
      <div
        className="no-print"
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          flexWrap: 'wrap',
          padding: '8px 12px',
          margin: '0 0 10px',
          borderRadius: '4px',
          border: '1px solid var(--color-border, #ece7de)',
          backgroundColor: data.shoppingListShared ? '#f0fdf4' : '#ffffff',
          fontSize: '0.74rem',
        }}
      >
        {data.shoppingListShared ? (
          <>
            <span style={{ color: '#15803d', fontWeight: 600, flex: 1 }}>✓ Shared with the client</span>
            <Button size="sm" variant="outline" disabled={hasUnsaved} title={hasUnsaved ? 'Save your changes first' : 'Opens WhatsApp: choose the contact there'} onClick={shareOnWhatsApp} style={{ height: '28px', boxShadow: 'none' }}>
              Share via WhatsApp
            </Button>
          </>
        ) : (
          <>
            <span style={{ color: '#716c62', flex: 1, minWidth: '200px' }}>Not shared yet: the client can't see this list.</span>
            {data.status === 'pending' && (
              <Button size="sm" variant="primary" disabled={releaseMutation.isPending || items.length === 0} onClick={() => handleRelease('confirm')} style={{ height: '28px', boxShadow: 'none', backgroundColor: '#15803d' }}>
                Confirm & Share
              </Button>
            )}
            {['confirmed', 'ready'].includes(data.status) && (
              <Button size="sm" variant="outline" disabled={releaseMutation.isPending || items.length === 0} onClick={() => handleRelease('share')} style={{ height: '28px', boxShadow: 'none' }}>
                Share List
              </Button>
            )}
          </>
        )}
        {['pending', 'confirmed'].includes(data.status) && (
          <Link to={`/admin/selections/${id}/menu`} style={{ fontWeight: 600, color: '#2e3b12' }}>
            Edit menu
          </Link>
        )}
        <span style={{ fontSize: '0.66rem', fontWeight: 700, padding: '1px 6px', borderRadius: '3px', backgroundColor: '#f1f6ec', color: '#2e3b12', border: '1px solid #d6e2c2' }}>
          {data.shoppingRequested ? 'Chef Missy is shopping (+AED 50)' : 'The client is shopping'}
        </span>
      </div>
      {items.some((i) => i.needsCheck) && (
        <div className="no-print" style={{ padding: '8px 12px', margin: '0 0 10px', borderRadius: '4px', border: '1px solid #fcd34d', backgroundColor: '#fffbeb', color: '#92400e', fontSize: '0.74rem' }}>
          The menu changed after you set these amounts by hand. Please check them, then save:{' '}
          <strong>{items.filter((i) => i.needsCheck).map((i) => i.name).join(', ')}</strong>.
        </div>
      )}
      <p className="admin-page-subtitle">
        Booking <strong>{bookingNo({ ...data, _id: id })}</strong> &bull; Client: <strong>{data.client?.name}</strong> &bull; Scheduled:{' '}
        <strong>{formatLocalDate(data.visitDate)}</strong> &bull; Servings:{' '}
        <strong>{servingsSummary(data)}</strong> &bull; Items: <strong>{items.length}</strong>
        <span style={{ color: 'var(--color-border, #ece7de)', margin: '0 6px' }}>&bull;</span>
        <Link
          to="/admin/shopping-lists"
          style={{
            color: 'var(--color-text-muted, #716c62)',
            fontSize: '0.72rem',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '2px',
          }}
        >
          All Shopping Lists &rarr;
        </Link>
      </p>

      {/* Client Overview Card */}
      <Card
        style={{
          padding: '12px 14px',
          marginBottom: '14px',
          backgroundColor: 'var(--color-bg, #fbf9f5)',
          borderRadius: '4px',
          border: '1px solid var(--color-border, #ece7de)',
          boxShadow: 'none',
        }}
      >
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
            gap: '10px',
            fontSize: '0.74rem',
          }}
        >
          <div>
            <span style={{ color: 'var(--color-text-muted, #716c62)', display: 'block', fontSize: '0.66rem' }}>
              Client
            </span>
            <strong style={{ color: '#1e1b16' }}>{data.client?.name}</strong>
            <div style={{ color: '#655e53', fontSize: '0.70rem', marginTop: '2px' }}>
              {data.client?.location || 'Client residence'}
            </div>
          </div>
          <div>
            <span style={{ color: 'var(--color-text-muted, #716c62)', display: 'block', fontSize: '0.66rem' }}>
              Arrival Window & Status
            </span>
            <strong style={{ color: '#065f46', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
              <Clock size={11} color="#065f46" style={{ flexShrink: 0 }} /> {formatArrivalWindow(data.arrivalWindow)}
            </strong>
            <span
              style={{
                marginLeft: '6px',
                textTransform: 'capitalize',
                padding: '1px 6px',
                borderRadius: '3px',
                fontSize: '0.64rem',
                backgroundColor: '#ecfdf5',
                color: '#065f46',
                border: '1px solid #a7f3d0',
              }}
            >
              {data.status || 'Pending'}
            </span>
          </div>
          <div>
            <span style={{ color: 'var(--color-text-muted, #716c62)', display: 'block', fontSize: '0.66rem' }}>
              Allergies & Safety
            </span>
            {data.client?.allergies?.length > 0 ? (
              <span
                style={{
                  fontSize: '0.66rem',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '3px',
                  backgroundColor: '#fee2e2',
                  color: '#b91c1c',
                  padding: '1px 6px',
                  borderRadius: '3px',
                  border: '1px solid #fecaca',
                }}
              >
                <WarningIcon size={11} color="#b91c1c" /> {data.client.allergies.join(', ')}
              </span>
            ) : (
              <span
                style={{
                  color: '#15803d',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '3px',
                  fontSize: '0.70rem',
                }}
              >
                <CheckCircleIcon size={12} color="#15803d" /> No declared allergies
              </span>
            )}
          </div>
        </div>

        {/* Selected Dishes for this visit */}
        {data.dishes?.length > 0 && (
          <div
            style={{
              marginTop: '10px',
              paddingTop: '8px',
              borderTop: '1px solid var(--color-border, #ece7de)',
              display: 'flex',
              gap: '6px',
              flexWrap: 'wrap',
              alignItems: 'center',
            }}
          >
            <span style={{ fontSize: '0.68rem', color: 'var(--color-text-muted, #716c62)' }}>
              Dishes in menu:
            </span>
            {data.dishes.map((d, i) => (
              <span
                key={i}
                style={{
                  padding: '1.5px 7px',
                  borderRadius: '3px',
                  backgroundColor: '#ffffff',
                  border: '1px solid var(--color-border, #ece7de)',
                  fontSize: '0.68rem',
                  fontWeight: 500,
                  color: '#1e1b16',
                }}
              >
                {d.dishId?.name || 'Dish'} ({d.course}), {dishServingsLabel(d, data)}
              </span>
            ))}
          </div>
        )}
      </Card>

      {saveMessage && (
        <div
          style={{
            padding: '8px 12px',
            backgroundColor: saveMessage.startsWith('Error') ? '#fef2f2' : '#f0fdf4',
            color: saveMessage.startsWith('Error') ? '#b91c1c' : '#15803d',
            border: `1px solid ${saveMessage.startsWith('Error') ? '#fecaca' : '#bbf7d0'}`,
            borderRadius: '4px',
            marginBottom: '12px',
            fontSize: '0.76rem',
          }}
        >
          {saveMessage}
        </div>
      )}

      {/* Main Ingredient Checklist Card */}
      <Card
        style={{
          padding: 0,
          overflow: 'hidden',
          backgroundColor: 'var(--color-bg, #fbf9f5)',
          borderRadius: '4px',
          border: '1px solid var(--color-border, #ece7de)',
          boxShadow: 'none',
        }}
      >
        <div
          style={{
            padding: '8px 14px',
            backgroundColor: '#f6f3eb',
            borderBottom: '1px solid #ede8df',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <span style={{ fontSize: '0.78rem', fontWeight: 700, color: '#1e1b16' }}>
            Aggregated Ingredients ({items.length} Items)
          </span>
          <span style={{ fontSize: '0.68rem', color: 'var(--color-text-muted, #716c62)' }}>
            Each dish scaled by its own servings, then combined. Groceries are rounded up to a size you can buy
          </span>
        </div>

        <div style={{ padding: '10px 14px' }}>
          {items.length === 0 ? (
            <p
              style={{
                textAlign: 'center',
                color: 'var(--color-text-muted, #716c62)',
                padding: '24px 0',
                fontSize: '0.78rem',
              }}
            >
              No ingredients present in shopping list. Click "↻ Recalculate" or "Fill from Prev List" above.
            </p>
          ) : (
            <div className="admin-table-scroll">
              <div style={{ minWidth: '990px' }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              {/* Header labels */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: GRID,
                  gap: '6px',
                  padding: '2px 4px',
                  fontSize: '0.68rem',
                  fontWeight: 600,
                  color: '#716c62',
                }}
              >
                <span>Ingredient</span>
                <span style={{ textAlign: 'right' }} title="Exact total from the recipes">Recipes need</span>
                <span style={{ textAlign: 'right' }} title="The amount to buy. Clients see only names for seasonings, sauces and condiments">To buy</span>
                <span>Unit</span>
                <span title="Shown in brackets, e.g. ≈450 g or 400 g">Size / weight</span>
                <span>Group</span>
                <span title="Listed under Check at Home">At home</span>
                <span title="Clients see this text on their list">Substitutions / Notes (client sees)</span>
                <span />
              </div>

              {sections.map((section) => (
                <React.Fragment key={section.title}>
                <div style={{ margin: '8px 0 0', fontSize: '0.72rem', fontWeight: 700, color: '#4a463e' }}>
                  {section.title} <span style={{ fontWeight: 500, color: '#716c62' }}>({section.rows.length})</span>
                </div>
                {section.rows.map(({ item, idx }) => (
                <div
                  key={idx}
                  title={formatShoppingAmount(item)}
                  style={{
                    display: 'grid',
                    gridTemplateColumns: GRID,
                    gap: '6px',
                    alignItems: 'center',
                    padding: '4px 6px',
                    backgroundColor: item.needsCheck || item.substitution ? '#fffbeb' : '#ffffff',
                    border: `1px solid ${item.needsCheck ? '#d97706' : item.substitution ? '#fde68a' : '#ede8df'}`,
                    borderRadius: '4px',
                  }}
                >
                  <input
                    type="text"
                    placeholder="Ingredient Name"
                    value={item.name}
                    onChange={(e) => handleItemChange(idx, 'name', e.target.value)}
                    style={{
                      width: '100%',
                      padding: '5px 8px',
                      borderRadius: '4px',
                      border: '1px solid var(--color-border, #ece7de)',
                      backgroundColor: 'var(--color-bg, #fbf9f5)',
                      fontSize: '0.76rem',
                      outline: 'none',
                      boxSizing: 'border-box',
                    }}
                  />
                  <span style={{ textAlign: 'right', fontSize: '0.72rem', color: '#716c62' }}>{item.need || '–'}</span>
                  <input
                    type="number"
                    step="any"
                    aria-label="Amount to buy"
                    value={!item.quantity && item.unit === 'as needed' ? '' : item.quantity}
                    onChange={(e) => handleItemChange(idx, 'quantity', e.target.value)}
                    style={{
                      width: '100%',
                      padding: '5px 8px',
                      borderRadius: '4px',
                      border: '1px solid var(--color-border, #ece7de)',
                      backgroundColor: 'var(--color-bg, #fbf9f5)',
                      fontSize: '0.76rem',
                      textAlign: 'right',
                      outline: 'none',
                      boxSizing: 'border-box',
                    }}
                  />
                  <CustomSelect
                    size="sm"
                    placeholder="Unit"
                    value={item.unit}
                    onChange={(val) => handleItemChange(idx, 'unit', val)}
                    // Keep a legacy unit (e.g. from a recipe) selectable so it isn't silently dropped
                    options={(UNITS.includes(item.unit) || !item.unit ? UNITS : [item.unit, ...UNITS]).map((u) => ({ value: u, label: u }))}
                  />
                  <input
                    type="text"
                    placeholder="e.g. 400 g"
                    value={item.packInfo || ''}
                    onChange={(e) => handleItemChange(idx, 'packInfo', e.target.value)}
                    style={{
                      width: '100%',
                      padding: '5px 8px',
                      borderRadius: '4px',
                      border: '1px solid var(--color-border, #ece7de)',
                      backgroundColor: 'var(--color-bg, #fbf9f5)',
                      fontSize: '0.74rem',
                      outline: 'none',
                      boxSizing: 'border-box',
                    }}
                  />
                  <CustomSelect
                    size="sm"
                    value={item.group || DEFAULT_GROUP}
                    onChange={(val) => handleItemChange(idx, 'group', val)}
                    options={(SHOPPING_GROUPS.includes(item.group) || !item.group ? SHOPPING_GROUPS : [item.group, ...SHOPPING_GROUPS]).map((g) => ({ value: g, label: g }))}
                  />
                  <label style={{ display: 'flex', justifyContent: 'center', cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={Boolean(item.isPantry)}
                      onChange={(e) => handleItemChange(idx, 'isPantry', e.target.checked)}
                      aria-label="Check at Home"
                    />
                  </label>
                  <input
                    type="text"
                    placeholder="Substitutions / Notes (e.g. olive oil instead of butter)"
                    value={item.substitution || ''}
                    onChange={(e) => handleItemChange(idx, 'substitution', e.target.value)}
                    style={{
                      width: '100%',
                      padding: '5px 8px',
                      borderRadius: '4px',
                      border: '1px solid #fde68a',
                      backgroundColor: '#fffdf5',
                      fontSize: '0.74rem',
                      color: '#92400e',
                      outline: 'none',
                      boxSizing: 'border-box',
                    }}
                  />
                  <button
                    type="button"
                    className="no-print"
                    onClick={() => removeItem(idx)}
                    style={{
                      width: '24px',
                      height: '24px',
                      borderRadius: '3px',
                      backgroundColor: '#fef2f2',
                      border: '1px solid #fee2e2',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer',
                    }}
                    title="Remove item"
                  >
                    <TrashIcon size={10} color="#dc2626" />
                  </button>
                </div>
                ))}
                </React.Fragment>
              ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </Card>

      {/* "Fill from Previous Shopping List" Modal Dialog */}
      {copyModalOpen && (
        <Dialog
          isOpen={copyModalOpen}
          onClose={() => !copying && setCopyModalOpen(false)}
          title="Fill from Previous Shopping List"
          maxWidth="640px"
          cardStyle={{
            borderRadius: '4px',
            backgroundColor: 'var(--color-bg, #fbf9f5)',
            border: '1px solid var(--color-border, #ece7de)',
            padding: '18px 20px',
          }}
          footer={
            <div className="dialog-footer-actions" style={{ width: '100%', justifyContent: 'flex-end' }}>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setCopyModalOpen(false)}
                disabled={copying}
                style={{
                  borderRadius: '4px',
                  boxShadow: 'none',
                  border: '1px solid var(--color-border, #ece7de)',
                  backgroundColor: 'var(--color-bg, #fbf9f5)',
                  height: '32px',
                  fontSize: '0.74rem',
                  padding: '0 12px',
                }}
              >
                Close
              </Button>
            </div>
          }
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <p style={{ margin: 0, fontSize: '0.74rem', color: 'var(--color-text-muted, #716c62)' }}>
              Select a previous booking’s shopping list to copy into this appointment. Custom items, substitutions, and quantities will be populated for you to review and edit.
            </p>

            {/* Search filter for past lists */}
            <div style={{ position: 'relative', width: '100%' }}>
              <span
                style={{
                  position: 'absolute',
                  left: '10px',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  pointerEvents: 'none',
                  display: 'flex',
                  alignItems: 'center',
                }}
              >
                <SearchIcon size={13} color="#716c62" />
              </span>
              <input
                type="text"
                placeholder="Filter past lists by client name or dish..."
                value={copySearch}
                onChange={(e) => setCopySearch(e.target.value)}
                style={{
                  width: '100%',
                  padding: '6px 10px 6px 30px',
                  borderRadius: '4px',
                  border: '1px solid var(--color-border, #ece7de)',
                  backgroundColor: '#ffffff',
                  fontSize: '0.76rem',
                  outline: 'none',
                  boxSizing: 'border-box',
                }}
              />
            </div>

            {loadingVisits ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', padding: '10px 0' }}>
                {[1, 2, 3].map((i) => (
                  <div
                    key={i}
                    style={{
                      padding: '10px',
                      borderRadius: '4px',
                      border: '1px solid #ece7de',
                      backgroundColor: '#fbf9f5',
                    }}
                  >
                    <div className="skeleton-box" style={{ width: '40%', height: '14px', marginBottom: '6px' }} />
                    <div className="skeleton-box" style={{ width: '70%', height: '12px' }} />
                  </div>
                ))}
              </div>
            ) : filteredCopyVisits.length === 0 ? (
              <p style={{ textAlign: 'center', color: '#a8a29e', padding: '16px 0', fontSize: '0.74rem' }}>
                No previous bookings with shopping lists found.
              </p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', maxHeight: '280px', overflowY: 'auto' }}>
                {filteredCopyVisits.map((v) => {
                  const isSameClient = v.userId?._id === currentClientId || v.userId?.id === currentClientId;
                  const dishNames = (v.dishes || [])
                    .map((d) => (d.dishId && typeof d.dishId === 'object' ? d.dishId.name : ''))
                    .filter(Boolean);

                  return (
                    <div
                      key={v._id}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        padding: '8px 12px',
                        borderRadius: '4px',
                        border: isSameClient ? '1.5px solid #fed7aa' : '1px solid #ede8df',
                        backgroundColor: isSameClient ? '#fff7ed' : '#ffffff',
                        gap: '8px',
                      }}
                    >
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                          <strong style={{ fontSize: '0.78rem', color: '#1e1b16' }}>
                            {v.userId?.name || 'Client'}
                          </strong>
                          {isSameClient && (
                            <span
                              style={{
                                fontSize: '0.62rem',
                                padding: '1px 5px',
                                borderRadius: '3px',
                                backgroundColor: '#fef3e2',
                                color: '#9a5b13',
                                fontWeight: 700,
                                border: '1px solid #fde68a',
                              }}
                            >
                              Same Client
                            </span>
                          )}
                          <span style={{ fontSize: '0.68rem', color: '#716c62' }}>
                            {formatLocalDate(v.visitDate)}
                          </span>
                        </div>

                        <div style={{ fontSize: '0.68rem', color: '#716c62', marginTop: '2px' }}>
                          <strong>{v.shoppingList?.length || 0} items</strong> &bull; {servingsText(v)}
                          {dishNames.length > 0 && ` &bull; ${dishNames.slice(0, 2).join(', ')}${dishNames.length > 2 ? '...' : ''}`}
                        </div>
                      </div>

                      <Button
                        size="sm"
                        variant="primary"
                        onClick={() => handleCopyFromVisit(v)}
                        disabled={copying}
                        style={{
                          borderRadius: '4px',
                          boxShadow: 'none',
                          height: '28px',
                          fontSize: '0.70rem',
                          padding: '0 10px',
                          whiteSpace: 'nowrap',
                          flexShrink: 0,
                        }}
                      >
                        {copying ? 'Copying...' : 'Copy to this List'}
                      </Button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </Dialog>
      )}

      <style>{`
        @media print {
          .no-print { display: none !important; }
          aside, header { display: none !important; }
          main { padding: 0 !important; }
          body { background: #ffffff !important; }
        }
      `}</style>
    </div>
  );
}
