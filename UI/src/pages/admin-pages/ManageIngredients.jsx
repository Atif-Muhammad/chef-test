import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, SlidersHorizontal, Edit3, Trash2 } from 'lucide-react';
import api from '../../config/shared/api';
import { showAlert } from '../../utils/dialogs';
import Button from '../../components/shared/Button';
import FormInput from '../../components/shared/FormInput';
import CustomSelect from '../../components/shared/CustomSelect';
import Dialog from '../../components/shared/Dialog';
import Loader from '../../components/shared/Loader';
import { ManageIngredientsSkeleton } from '../../components/skeletons';
import DataTable from '../../components/shared/DataTable';
import FilterDrawer from '../../components/shared/FilterDrawer';
import KebabMenu from '../../components/shared/KebabMenu';
import { truncateWords } from '../../utils/formatters';
import { SHOPPING_GROUPS } from '../../utils/shopping';
import { EditIcon, TrashIcon, WarningIcon, UtensilsIcon, SearchIcon } from '../../components/shared/Icons';

// Ingredient categories are the client shopping list sections; '' = automatic (guessed from the name)
const CATEGORIES = SHOPPING_GROUPS;
const SHOPPING_UNITS = [
  { value: '', label: 'By weight / volume' },
  { value: 'pcs', label: 'pcs (pieces)' },
  { value: 'tin', label: 'tin' },
  { value: 'pack', label: 'pack' },
  { value: 'bunch', label: 'bunch' },
];
const EMPTY_FORM = {
  name: '',
  category: '',
  defaultUnit: 'g',
  aliases: '',
  isPantry: 'auto',
  shoppingUnit: '',
  weightPerUnit: '',
  packLabel: '',
};

export const UNITS = ['g', 'kg', 'ml', 'l', 'pcs', 'tbsp', 'tsp', 'bunch', 'tin', 'pack', 'clove', 'as needed'];

export default function ManageIngredients() {
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [filterDrawerOpen, setFilterDrawerOpen] = useState(false);

  // Form Dialog state (Add / Edit)
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const [formData, setFormData] = useState(EMPTY_FORM);

  const queryClient = useQueryClient();
  const ingredientsQuery = useQuery({ queryKey: ['/admin/ingredients'] });
  const ingredients = ingredientsQuery.data?.ingredients || [];
  const loading = ingredientsQuery.isLoading;
  const refreshIngredients = () => queryClient.invalidateQueries({ queryKey: ['/admin/ingredients'] });

  const saveMutation = useMutation({
    mutationFn: ({ id, body }) => (id ? api.put(`/admin/ingredients/${id}`, body) : api.post('/admin/ingredients', body)),
    onSuccess: refreshIngredients,
  });
  const deleteMutation = useMutation({
    mutationFn: (id) => api.delete(`/admin/ingredients/${id}`),
    onSuccess: refreshIngredients,
  });
  const submitting = saveMutation.isPending;
  const deleting = deleteMutation.isPending;

  const handleOpenAdd = () => {
    setEditingId(null);
    setFormData(EMPTY_FORM);
    setIsFormOpen(true);
  };

  const handleEdit = (ing) => {
    setEditingId(ing._id);
    setFormData({
      name: ing.name,
      category: ing.groupIsGuessed ? '' : ing.effectiveGroup,
      defaultUnit: ing.defaultUnit || 'g',
      aliases: (ing.aliases || []).join(', '),
      isPantry: typeof ing.isPantry === 'boolean' ? String(ing.isPantry) : 'auto',
      shoppingUnit: ing.shoppingUnit || '',
      weightPerUnit: ing.weightPerUnit ? String(ing.weightPerUnit) : '',
      packLabel: ing.packLabel || '',
    });
    setIsFormOpen(true);
  };

  const handleCloseForm = () => {
    if (submitting) return;
    setIsFormOpen(false);
    setEditingId(null);
    setFormData(EMPTY_FORM);
  };

  const handleSave = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (!formData.name.trim()) return;

    try {
      const body = {
        ...formData,
        isPantry: formData.isPantry === 'auto' ? null : formData.isPantry === 'true',
        weightPerUnit: formData.weightPerUnit === '' ? 0 : Number(formData.weightPerUnit),
      };
      await saveMutation.mutateAsync({ id: editingId, body });
      handleCloseForm();
    } catch (err) {
      showAlert(`Save error: ${err.response?.data?.message || err.message}`);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteMutation.mutateAsync(deleteTarget._id);
      setDeleteTarget(null);
    } catch (err) {
      showAlert(`Delete error: ${err.response?.data?.message || err.message}`);
    }
  };

  const filtered = ingredients.filter((i) => {
    const matchesSearch =
      i.name.toLowerCase().includes(search.toLowerCase()) ||
      (i.effectiveGroup && i.effectiveGroup.toLowerCase().includes(search.toLowerCase())) ||
      (i.aliases && i.aliases.some((a) => a.toLowerCase().includes(search.toLowerCase())));

    const matchesCategory =
      selectedCategory === 'All' ||
      (selectedCategory === 'Pantry Essentials' ? i.effectivePantry : i.effectiveGroup === selectedCategory);

    return matchesSearch && matchesCategory;
  });

  const activeFilterCount = selectedCategory !== 'All' ? 1 : 0;

  const resetFilters = () => {
    setSelectedCategory('All');
    setSearch('');
  };

  const columns = [
    {
      header: 'Ingredient & Unit',
      key: 'name',
      render: (row) => (
        <div style={{ minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
            <strong style={{ fontSize: '0.80rem', color: 'var(--color-text, #1e1b16)' }}>
              {row.name}
            </strong>
            <span
              title={row.groupIsGuessed ? 'Guessed from the name: edit to confirm' : 'Shopping list group'}
              style={{
                fontSize: '0.62rem',
                padding: '1px 6px',
                borderRadius: '3px',
                backgroundColor: row.groupIsGuessed ? '#f5f2ec' : '#fef3e2',
                color: row.groupIsGuessed ? '#716c62' : '#9a5b13',
                border: row.groupIsGuessed ? '1px dashed #dcd5ca' : '1px solid transparent',
                fontWeight: 600,
              }}
            >
              {row.effectiveGroup}
              {row.groupIsGuessed ? ' (auto)' : ''}
            </span>
            {row.effectivePantry && (
              <span
                title={row.pantryIsGuessed ? 'Guessed from the name: edit to confirm' : 'Listed under Pantry Essentials'}
                style={{ fontSize: '0.62rem', padding: '1px 6px', borderRadius: '3px', backgroundColor: '#ecfdf5', color: '#065f46', fontWeight: 600 }}
              >
                Pantry{row.pantryIsGuessed ? ' (auto)' : ''}
              </span>
            )}
          </div>
          {row.shoppingUnit && (
            <span style={{ fontSize: '0.66rem', color: '#4a453e', display: 'block', marginTop: '2px' }}>
              Bought as: {row.packLabel || row.shoppingUnit}
              {row.weightPerUnit ? ` · ${row.weightPerUnit} ${row.defaultUnit === 'ml' || row.defaultUnit === 'l' ? 'ml' : 'g'} each` : ''}
            </span>
          )}
          <span style={{ fontSize: '0.66rem', color: 'var(--color-text-muted, #716c62)', display: 'inline-flex', alignItems: 'center', gap: '4px', marginTop: '2px' }}>
            Default unit:
            <code
              style={{
                fontSize: '0.64rem',
                backgroundColor: '#f6f3eb',
                border: '1px solid #ede8df',
                padding: '1px 5px',
                borderRadius: '3px',
                color: '#4a453e',
                fontWeight: 600,
              }}
            >
              {row.defaultUnit}
            </code>
          </span>
        </div>
      ),
    },
    {
      header: 'Aliases & Synonyms',
      key: 'aliases',
      render: (row) => {
        const aliasStr = row.aliases && row.aliases.length > 0 ? row.aliases.join(', ') : 'None';
        return (
          <span
            style={{
              display: 'block',
              fontSize: '0.68rem',
              color: row.aliases && row.aliases.length > 0 ? '#4a453e' : '#a8a29e',
              lineHeight: 1.25,
            }}
            title={aliasStr}
          >
            {truncateWords(aliasStr, 4)}
          </span>
        );
      },
    },
    {
      header: '',
      key: 'actions',
      width: '38px',
      align: 'right',
      render: (row) => (
        <KebabMenu
          ariaLabel={`Actions for ingredient ${row.name}`}
          items={[
            {
              label: 'Edit Ingredient',
              icon: <Edit3 size={13} />,
              onClick: () => handleEdit(row),
            },
            {
              label: 'Delete Ingredient',
              icon: <Trash2 size={13} />,
              variant: 'danger',
              onClick: () => setDeleteTarget(row),
            },
          ]}
        />
      ),
    },
  ];

  if (loading) return <ManageIngredientsSkeleton />;

  return (
    <div className="admin-page-container">
      {/* Page Header */}
      {/* Title Row with Action Button at the End (justify-between) */}
      <div className="admin-title-row" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%', marginBottom: '4px' }}>
        <h1
          className="admin-page-title"
          style={{
            margin: 0,
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
          }}
        >
          <UtensilsIcon size={18} color="var(--color-primary, #2e3b12)" />
          <span>Master Ingredients</span>
        </h1>
        <div className="admin-title-actions">
          <button
            type="button"
            onClick={handleOpenAdd}
            className="admin-action-btn"
            title="Add Ingredient"
            aria-label="Add Ingredient"
          >
            <Plus size={16} />
          </button>
        </div>
      </div>
      <p className="admin-page-subtitle">
        Central ingredient identities, unit scales, and alias synonyms ({ingredients.length} items).
      </p>

      {/* Search & Filter Bar */}
      <div className="admin-search-filter-bar">
        <div className="admin-search-box">
          <SearchIcon size={13} color="#9ca3af" />
          <input
            type="text"
            placeholder="Search ingredients by name, category, or alias..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <button
          type="button"
          className={`admin-filter-toggle-btn ${activeFilterCount > 0 ? 'has-filters' : ''}`}
          onClick={() => setFilterDrawerOpen(true)}
          title="Open filters sidebar"
        >
          <SlidersHorizontal size={13} />
          <span>Filters</span>
          {activeFilterCount > 0 && (
            <span
              style={{
                backgroundColor: '#15803d',
                color: '#ffffff',
                borderRadius: '10px',
                padding: '1px 5px',
                fontSize: '0.62rem',
                fontWeight: 700,
                lineHeight: 1,
              }}
            >
              {activeFilterCount}
            </span>
          )}
        </button>
      </div>

      {/* Filter Slide-out Sidebar Drawer */}
      <FilterDrawer
        isOpen={filterDrawerOpen}
        onClose={() => setFilterDrawerOpen(false)}
        title="Filter Ingredients"
        activeCount={activeFilterCount}
        onReset={resetFilters}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div>
            <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 600, color: '#4a453e', marginBottom: '4px' }}>
              Category
            </label>
            <CustomSelect
              value={selectedCategory}
              onChange={(val) => setSelectedCategory(val)}
              options={[
                { value: 'All', label: 'All Categories' },
                ...CATEGORIES.map((c) => ({ value: c, label: c })),
                { value: 'Pantry Essentials', label: 'Pantry Essentials' },
              ]}
              style={{ width: '100%' }}
              triggerStyle={{ height: '34px' }}
            />
          </div>
        </div>
      </FilterDrawer>

      {/* Modern DataTable */}
      <DataTable
        columns={columns}
        data={filtered}
        selectable={false}
        emptyMessage={
          search || selectedCategory !== 'All'
            ? 'No master ingredients match your search filters.'
            : 'No master ingredients registered. Click "+ Add Ingredient" above to add your first one.'
        }
      />

      {/* Add / Edit Ingredient Modal Dialog Form */}
      {isFormOpen && (
        <Dialog
          isOpen={isFormOpen}
          onClose={handleCloseForm}
          title={editingId ? 'Edit Ingredient' : 'Add Ingredient'}
          maxWidth="520px"
          cardStyle={{
            borderRadius: '4px',
            backgroundColor: 'var(--color-bg, #fbf9f5)',
            border: '1px solid var(--color-border, #ece7de)',
            boxShadow: 'none',
            padding: '20px 22px',
            overflow: 'visible',
          }}
          footer={
            <div className="dialog-footer-actions" style={{ width: '100%', justifyContent: 'flex-end' }}>
              <Button
                variant="outline"
                size="sm"
                onClick={handleCloseForm}
                disabled={submitting}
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
                Cancel
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={handleSave}
                disabled={submitting}
                style={{
                  borderRadius: '4px',
                  boxShadow: 'none',
                  height: '32px',
                  fontSize: '0.74rem',
                  padding: '0 14px',
                }}
              >
                {submitting ? 'Saving...' : editingId ? '✓ Save Changes' : '+ Add Ingredient'}
              </Button>
            </div>
          }
        >
          <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <p style={{ margin: '0 0 4px', fontSize: '0.74rem', color: 'var(--color-text-muted, #716c62)' }}>
              {editingId
                ? 'Update central ingredient identity, category classification, and synonym aliases.'
                : 'Define a central ingredient identity for recipe formulation and shopping list scaling.'}
            </p>

            <FormInput
              label="Ingredient Name"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              placeholder="e.g. Heirloom Tomato, Salmon Fillet, White Truffle Oil..."
              required
              autoFocus
              style={{ marginBottom: 0 }}
            />

            <div className="dialog-grid-2col">
              <div>
                <CustomSelect
                  label="Shopping List Group"
                  value={formData.category}
                  onChange={(val) => setFormData({ ...formData, category: val })}
                  options={[{ value: '', label: 'Automatic (from the name)' }, ...CATEGORIES.map((c) => ({ value: c, label: c }))]}
                />
              </div>
              <div>
                <CustomSelect
                  label="Default Unit"
                  value={formData.defaultUnit}
                  onChange={(val) => setFormData({ ...formData, defaultUnit: val })}
                  options={UNITS.map((u) => ({ value: u, label: u }))}
                />
              </div>
            </div>

            <div className="dialog-grid-2col">
              <div>
                <CustomSelect
                  label="Pantry Item"
                  value={formData.isPantry}
                  onChange={(val) => setFormData({ ...formData, isPantry: val })}
                  options={[
                    { value: 'auto', label: 'Automatic (from the name)' },
                    { value: 'true', label: 'Yes: list under Pantry Essentials' },
                    { value: 'false', label: 'No: main shopping list' },
                  ]}
                />
              </div>
              <div>
                <CustomSelect
                  label="Shopping Unit"
                  value={formData.shoppingUnit}
                  onChange={(val) => setFormData({ ...formData, shoppingUnit: val })}
                  options={SHOPPING_UNITS}
                />
              </div>
            </div>

            {formData.shoppingUnit && (
              <div className="dialog-grid-2col">
                <FormInput
                  label={`Weight per ${formData.shoppingUnit} (${formData.defaultUnit === 'ml' || formData.defaultUnit === 'l' ? 'ml' : 'g'})`}
                  type="number"
                  min="0"
                  value={formData.weightPerUnit}
                  onChange={(e) => setFormData({ ...formData, weightPerUnit: e.target.value })}
                  placeholder="e.g. 150 for an onion, 400 for a tin"
                  helperText="Recipe amounts are combined first, then turned into this unit: 350 g onion becomes 3 pcs (≈450 g)."
                  style={{ marginBottom: 0 }}
                />
                <FormInput
                  label="Pack Label (optional)"
                  value={formData.packLabel}
                  onChange={(e) => setFormData({ ...formData, packLabel: e.target.value })}
                  placeholder='e.g. 1 tin (400 g)'
                  helperText="The text in brackets is shown after the count."
                  style={{ marginBottom: 0 }}
                />
              </div>
            )}

            <div>
              <FormInput
                label="Aliases & Synonyms (comma-separated, PRD § 19)"
                value={formData.aliases}
                onChange={(e) => setFormData({ ...formData, aliases: e.target.value })}
                placeholder="e.g. scallion, scallions, green onion (same item, different names)"
                style={{ marginBottom: 0 }}
              />
              <span style={{ display: 'block', fontSize: '0.68rem', color: 'var(--color-text-muted, #716c62)', marginTop: '3px' }}>
                Used to merge recipe ingredients under a single grocery item when generating client shopping lists.
              </span>
            </div>
          </form>
        </Dialog>
      )}

      {/* Delete Confirmation Dialog */}
      {deleteTarget && (
        <Dialog
          isOpen={Boolean(deleteTarget)}
          onClose={() => !deleting && setDeleteTarget(null)}
          title="Delete Ingredient"
          maxWidth="440px"
          cardStyle={{
            borderRadius: '4px',
            backgroundColor: 'var(--color-bg, #fbf9f5)',
            border: '1px solid var(--color-border, #ece7de)',
            boxShadow: 'none',
            padding: '18px 20px',
          }}
          footer={
            <div className="dialog-footer-actions" style={{ width: '100%', justifyContent: 'flex-end' }}>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setDeleteTarget(null)}
                disabled={deleting}
                style={{
                  borderRadius: '4px',
                  boxShadow: 'none',
                  border: '1px solid var(--color-border, #ece7de)',
                  backgroundColor: 'var(--color-bg, #fbf9f5)',
                  height: '28px',
                  fontSize: '0.74rem',
                }}
              >
                Cancel
              </Button>
              <Button
                variant="danger"
                size="sm"
                onClick={handleDelete}
                disabled={deleting}
                style={{
                  borderRadius: '4px',
                  boxShadow: 'none',
                  height: '28px',
                  fontSize: '0.74rem',
                }}
              >
                {deleting ? 'Deleting...' : 'Delete Ingredient'}
              </Button>
            </div>
          }
        >
          <div style={{ display: 'flex', gap: '12px', alignItems: 'flex-start' }}>
            <div
              style={{
                width: '36px',
                height: '36px',
                borderRadius: '4px',
                backgroundColor: '#fee2e2',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
                border: '1px solid #fecaca',
              }}
            >
              <WarningIcon size={18} color="#b91c1c" />
            </div>
            <div>
              <h4 style={{ margin: '0 0 4px', fontSize: '0.88rem', color: 'var(--color-text, #1e1b16)', fontWeight: 700 }}>
                Confirm Ingredient Deletion
              </h4>
              <p style={{ margin: 0, fontSize: '0.76rem', color: 'var(--color-text-muted, #716c62)', lineHeight: 1.4 }}>
                Are you sure you want to delete ingredient <strong>"{deleteTarget.name}"</strong>? Dishes using this ingredient will no longer combine automatically in shopping lists.
              </p>
            </div>
          </div>
        </Dialog>
      )}
    </div>
  );
}
