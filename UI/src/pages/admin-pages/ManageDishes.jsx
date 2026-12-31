import React, { useState, useEffect, useRef } from 'react';
import { useQuery, useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Plus, SlidersHorizontal, Eye, Edit3, Trash2, FileSpreadsheet } from 'lucide-react';
import { uniqueAllergens } from '../../utils/allergens';
import { FREEZER_LABELS } from '../../utils/freezer';
import { BATCH, batchLabel } from '../../utils/shopping';
import { ageLabel } from '../../utils/ageGroups';
import api from '../../config/shared/api';
import { askConfirm, showAlert } from '../../utils/dialogs';
import Button from '../../components/shared/Button';
import Dialog from '../../components/shared/Dialog';
import Loader from '../../components/shared/Loader';
import { ManageDishesSkeleton } from '../../components/skeletons';
import CustomSelect from '../../components/shared/CustomSelect';
import FilterDrawer from '../../components/shared/FilterDrawer';
import KebabMenu from '../../components/shared/KebabMenu';
import BulkDishImportModal from '../../components/admin-components/BulkDishImportModal';
import { truncateWords } from '../../utils/formatters';
import DataTable, {
  CategoryBadge,
  DietaryBadge,
  AllergenBadge,
  StatusBadge,
} from '../../components/shared/DataTable';
import {
  EyeIcon,
  EditIcon,
  TrashIcon,
  WarningIcon,
  SearchIcon,
  LayersIcon,
  LeafIcon,
  HerbIcon,
  ShieldIcon,
  CheckCircleIcon,
  ChiliIcon,
  ChiliDoubleIcon,
  SnowflakeIcon,
  ChildIcon,
  LockIcon,
  SparkleIcon,
  CameraIcon,
} from '../../components/shared/Icons';

export default function ManageDishes() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const searchParam = searchParams.get('search');
  const [search, setSearch] = useState(searchParam || '');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [selectedDietaryTag, setSelectedDietaryTag] = useState('');
  const [selectedAllergen, setSelectedAllergen] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('');
  const [selectedIds, setSelectedIds] = useState([]);
  // "Select all matching": the selection is every dish matching the current filters, not just loaded rows
  const [selectAllMatching, setSelectAllMatching] = useState(false);
  const [bulkConfirm, setBulkConfirm] = useState(null); // { isPublished, preview }
  const [bulkBusy, setBulkBusy] = useState(false);
  const [filterDrawerOpen, setFilterDrawerOpen] = useState(false);

  // Modals & Menu State
  const [viewDish, setViewDish] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [statusToggleTarget, setStatusToggleTarget] = useState(null);
  const [previewImage, setPreviewImage] = useState(null);
  const [bulkImportOpen, setBulkImportOpen] = useState(false);

  // Pagination & Infinite Scroll State (~10 dishes per fetch)
  const sentinelRef = useRef(null);

  // Filter options loaded from DB with canonical fallbacks
  const defaultCategories = [
    'Main',
    'Side',
    'Soup',
    'Dessert',
    'Kids',
  ];
  const defaultAllergens = [
    'Milk',
    'Gluten',
    'Fish',
    'Shellfish',
    'Tree Nuts',
    'Peanuts',
    'Eggs',
    'Soya',
    'Sesame',
  ];
  const dietaryTagsList = [
    'Gluten-Free',
    'Dairy-Free',
    'Vegetarian',
    'Vegan',
    'Halal',
    'Kosher',
    'Nut-Free',
    'High-Protein',
    'Low-Carb',
  ];

  useEffect(() => {
    if (searchParam !== null && searchParam !== undefined) {
      setSearch(searchParam);
    }
  }, [searchParam]);

  const queryClient = useQueryClient();
  const refreshDishes = () => queryClient.invalidateQueries({ queryKey: ['/admin/dishes'] });

  // Master categories and allergens for filter dropdowns, merged with canonical fallbacks
  const categoriesQuery = useQuery({ queryKey: ['/admin/categories'] });
  const allergensQuery = useQuery({ queryKey: ['/admin/allergens'] });
  const availableCategories = Array.from(
    new Set([...defaultCategories, ...(categoriesQuery.data?.categories || []).map((c) => c.name)])
  );
  const availableAllergens = [...(allergensQuery.data?.allergens || []).map((a) => a.name), ...defaultAllergens];

  // Debounced filters (resets to page 1 via a new query key)
  const buildFilters = () => ({
    search: search.trim() || undefined,
    category: selectedCategory || undefined,
    dietaryTag: selectedDietaryTag || undefined,
    allergen: selectedAllergen || undefined,
    status: selectedStatus || undefined,
  });
  const [filters, setFilters] = useState(buildFilters);
  useEffect(() => {
    const timer = setTimeout(() => setFilters(buildFilters()), 250);
    return () => clearTimeout(timer);
  }, [search, selectedCategory, selectedDietaryTag, selectedAllergen, selectedStatus]);

  // A new filter means a new list: drop the old selection
  useEffect(() => {
    setSelectedIds([]);
    setSelectAllMatching(false);
  }, [filters]);

  const bulkTarget = () => (selectAllMatching ? { filters } : { ids: selectedIds });
  const clearSelection = () => {
    setSelectedIds([]);
    setSelectAllMatching(false);
  };
  // Step 1: ask the server what would change (counts incl. flagged entries skipped), then confirm
  const startBulkStatus = async (isPublished) => {
    setBulkBusy(true);
    try {
      const res = await api.patch('/admin/dishes/bulk-status', { ...bulkTarget(), isPublished, dryRun: true });
      setBulkConfirm({ isPublished, preview: res.data });
    } catch (err) {
      showAlert(err.message || 'Could not prepare the bulk update.');
    } finally {
      setBulkBusy(false);
    }
  };
  const applyBulkStatus = async () => {
    setBulkBusy(true);
    try {
      await api.patch('/admin/dishes/bulk-status', { ...bulkTarget(), isPublished: bulkConfirm.isPublished });
      setBulkConfirm(null);
      clearSelection();
      refreshDishes();
      queryClient.invalidateQueries({ predicate: (q) => String(q.queryKey[0]).startsWith('/admin/analytics') });
    } catch (err) {
      showAlert(err.message || 'Bulk update failed.');
    } finally {
      setBulkBusy(false);
    }
  };

  // Paginated dish fetch (~10 dishes per page)
  const dishesQuery = useInfiniteQuery({
    queryKey: ['/admin/dishes', filters, 'infinite'],
    queryFn: ({ pageParam, signal }) =>
      api.get('/admin/dishes', { params: { ...filters, page: pageParam, limit: 10 }, signal }).then((res) => res.data),
    initialPageParam: 1,
    getNextPageParam: (lastPage, allPages) => {
      const total = lastPage.total ?? (lastPage.dishes || []).length;
      const more = lastPage.hasMore ?? allPages.length * 10 < total;
      return more ? allPages.length + 1 : undefined;
    },
  });
  const pages = dishesQuery.data?.pages || [];
  const dishes = Array.from(
    new Map(pages.flatMap((p) => p.dishes || []).map((d) => [d._id, d])).values()
  );
  const lastPage = pages[pages.length - 1];
  const totalDishes = lastPage ? lastPage.total ?? (lastPage.dishes || []).length : 0;
  const hasMore = dishesQuery.hasNextPage;
  const loading = dishesQuery.isLoading;
  const loadingMore = dishesQuery.isFetchingNextPage;
  const fetchNextPage = dishesQuery.fetchNextPage;

  // Infinite scroll trigger via IntersectionObserver
  useEffect(() => {
    if (!hasMore || loading || loadingMore) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && hasMore && !loading && !loadingMore) {
          fetchNextPage();
        }
      },
      { threshold: 0.1, rootMargin: '250px' }
    );

    const el = sentinelRef.current;
    if (el) observer.observe(el);

    return () => {
      if (el) observer.unobserve(el);
    };
  }, [hasMore, loading, loadingMore, fetchNextPage]);

  const deleteMutation = useMutation({
    mutationFn: (id) => api.delete(`/admin/dishes/${id}`),
    onSuccess: refreshDishes,
  });
  const toggleStatusMutation = useMutation({
    mutationFn: ({ id, isPublished }) => api.put(`/admin/dishes/${id}`, { isPublished }),
    onSuccess: refreshDishes,
  });
  const deleting = deleteMutation.isPending;
  const togglingStatus = toggleStatusMutation.isPending;

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteMutation.mutateAsync(deleteTarget._id);
      setSelectedIds((prev) => prev.filter((id) => id !== deleteTarget._id));
      if (viewDish?._id === deleteTarget._id) {
        setViewDish(null);
      }
      setDeleteTarget(null);
    } catch (err) {
      showAlert(`Delete failed: ${err.message}`);
    }
  };

  // A custom dish becomes an inactive catalogue dish, so photo and description can be added before activating it
  const convertToCatalogue = async (dish) => {
    const ok = await askConfirm(`"${dish.name}" starts as Inactive, so clients won't see it until you activate it.`, { title: 'Convert to catalogue dish?', confirmText: 'Convert' });
    if (!ok) return;
    try {
      await api.put(`/admin/dishes/${dish._id}`, { isCustom: false });
      navigate(`/admin/dishes/edit/${dish._id}`);
      queryClient.invalidateQueries({ queryKey: ['/admin/dishes'] });
    } catch (err) {
      showAlert(`Could not convert the dish: ${err.message}`);
    }
  };

  const togglePublished = (dish) => {
    setStatusToggleTarget(dish);
  };

  const handleConfirmToggleStatus = async () => {
    if (!statusToggleTarget) return;
    try {
      const updated = await toggleStatusMutation.mutateAsync({
        id: statusToggleTarget._id,
        isPublished: !statusToggleTarget.isPublished,
      });
      const updatedDish = updated.data.dish;
      if (viewDish?._id === statusToggleTarget._id) {
        setViewDish(updatedDish);
      }
      setStatusToggleTarget(null);
    } catch (err) {
      showAlert(`Status update failed: ${err.message}`);
    }
  };

  const categoryOptions = [
    { value: '', label: 'All Categories' },
    ...Array.from(
      new Set([
        ...availableCategories,
        ...dishes.map((d) => d.categoryId?.name || d.course).filter(Boolean),
      ])
    ).map((cat) => ({ value: cat, label: cat })),
  ];

  const dietaryOptions = [
    { value: '', label: 'All Dietary Tags' },
    ...Array.from(
      new Set([
        ...dietaryTagsList,
        ...dishes.flatMap((d) => d.dietaryTags || []).filter(Boolean),
      ])
    ).map((tag) => ({ value: tag, label: tag })),
  ];

  const allergenOptions = [
    { value: '', label: 'Allergens' },
    { value: 'none', label: 'Allergen Free (None)' },
    { value: 'has_allergens', label: 'Contains Allergens' },
    ...uniqueAllergens([
      ...availableAllergens,
      ...dishes.flatMap((d) => (d.allergens || []).map((a) => (typeof a === 'string' ? a : a.name))),
    ]).map((allg) => ({ value: allg, label: `Contains ${allg}` })),
  ];

  const statusOptions = [
    { value: '', label: 'All Statuses' },
    { value: 'active', label: 'Active' },
    { value: 'inactive', label: 'Inactive' },
    { value: 'no_key', label: 'No key ingredients' },
    { value: 'custom', label: 'Custom dishes (hidden)' },
  ];

  const resetFilters = () => {
    setSearch('');
    setSelectedCategory('');
    setSelectedDietaryTag('');
    setSelectedAllergen('');
    setSelectedStatus('');
  };

  const activeFilterCount = [
    selectedCategory,
    selectedDietaryTag,
    selectedAllergen,
    selectedStatus,
  ].filter(Boolean).length;

  const columns = [
    {
      header: 'Dish',
      key: 'name',
      render: (row) => {
        const primaryImg =
          (Array.isArray(row.photos) && row.photos.length > 0 && row.photos[0]) ||
          row.photoUrl ||
          null;

        return (
          <div style={{ display: 'flex', alignItems: 'center', gap: '9px', minWidth: 0 }}>
            <div
              onClick={() => setViewDish(row)}
              style={{
                width: '38px',
                height: '32px',
                borderRadius: '4px',
                overflow: 'hidden',
                backgroundColor: 'var(--color-bg, #fbf9f5)',
                cursor: 'pointer',
                flexShrink: 0,
                border: '1px solid var(--color-border, #ece7de)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
              title="Click to view details"
            >
              {primaryImg ? (
                <img
                  src={primaryImg}
                  alt={row.name}
                  style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                  onError={(e) => {
                    e.target.style.display = 'none';
                  }}
                />
              ) : (
                <CameraIcon size={14} color="#a8a29e" />
              )}
            </div>

            <div style={{ minWidth: 0, flex: '1 1 auto' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  onClick={() => setViewDish(row)}
                  style={{
                    background: 'none',
                    border: 'none',
                    padding: 0,
                    cursor: 'pointer',
                    textAlign: 'left',
                    fontFamily: "'Playfair Display', Georgia, serif",
                    fontSize: '0.82rem',
                    fontWeight: 700,
                    color: '#1a1814',
                    lineHeight: 1.25,
                  }}
                >
                  {row.name}
                </button>
                <CategoryBadge category={row.categoryId?.name || row.course} />
                {row.isCustom ? (
                  <span title="Made for a client's menu. Hidden from the catalogue." style={{ fontSize: '0.6rem', fontWeight: 700, padding: '1px 6px', borderRadius: '3px', backgroundColor: '#eff6ff', color: '#1e40af', border: '1px solid #bfdbfe' }}>
                    Custom
                  </span>
                ) : (
                  <StatusBadge active={row.isPublished} activeText="Active" inactiveText="Inactive" />
                )}
                {(row.reviewFlags || []).map((flag) => (
                  <span
                    key={flag}
                    title="Flagged for review. Skipped by bulk activation."
                    style={{
                      fontSize: '0.6rem',
                      fontWeight: 700,
                      padding: '1px 6px',
                      borderRadius: '3px',
                      backgroundColor: '#fef3c7',
                      color: '#92400e',
                      border: '1px solid #fcd34d',
                    }}
                  >
                    Review: {flag}
                  </span>
                ))}
                {!row.isCustom && !row.ingredients?.some((ing) => ing.isKey) && (
                  <span
                    title="Clients see no ingredients for this dish. Tick its key ingredients in the recipe step."
                    style={{ fontSize: '0.6rem', fontWeight: 700, color: '#92400e' }}
                  >
                    No key ingredients
                  </span>
                )}
              </div>

              <span
                style={{
                  display: 'block',
                  fontSize: '0.68rem',
                  color: '#716c62',
                  marginTop: '2px',
                  lineHeight: 1.25,
                }}
                title={row.description}
              >
                {truncateWords(row.description || 'No description yet.', 4)}
              </span>
            </div>
          </div>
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
          ariaLabel={`Actions for ${row.name}`}
          items={[
            {
              label: 'View Recipe',
              icon: <Eye size={13} />,
              onClick: () => setViewDish(row),
            },
            {
              label: 'Edit Recipe',
              icon: <Edit3 size={13} />,
              onClick: () => navigate(`/admin/dishes/edit/${row._id}`),
            },
            row.isCustom
              ? {
                  label: 'Convert to Catalogue Dish',
                  icon: <CheckCircleIcon size={13} color="#15803d" />,
                  onClick: () => convertToCatalogue(row),
                }
              : {
                  label: row.isPublished ? 'Deactivate' : 'Activate',
                  icon: <CheckCircleIcon size={13} color={row.isPublished ? '#d97706' : '#15803d'} />,
                  onClick: () => togglePublished(row),
                },
            {
              label: 'Delete Dish',
              icon: <Trash2 size={13} />,
              variant: 'danger',
              onClick: () => setDeleteTarget(row),
            },
          ]}
        />
      ),
    },
  ];

  if (loading && dishes.length === 0) return <ManageDishesSkeleton />;

  return (
    <div className="admin-page-container">
      {/* Title Row with Action Button at the End (justify-between) */}
      <div className="admin-title-row" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%', marginBottom: '4px' }}>
        <h1 className="admin-page-title" style={{ margin: 0 }}>
          Manage Dishes
        </h1>
        <div className="admin-title-actions">
          <button
            type="button"
            className="admin-action-btn-labeled"
            onClick={() => setBulkImportOpen(true)}
            title="Bulk Import Dishes (.xlsx)"
            aria-label="Bulk Import Dishes (.xlsx)"
          >
            <FileSpreadsheet size={15} />
            <span>Bulk Import (XLSX)</span>
          </button>

          <Link
            to="/admin/dishes/new"
            className="admin-action-btn"
            title="Add New Dish"
            aria-label="Add New Dish"
          >
            <Plus size={16} />
          </Link>
        </div>
      </div>
      <p className="admin-page-subtitle">
        Master recipe oversight, allergen tags, and client catalogue controls ({totalDishes} total entries)
      </p>

      {/* Main Page Search & Filter Toggle Bar */}
      <div className="admin-search-filter-bar">
        <div className="admin-search-box">
          <SearchIcon size={13} color="#9ca3af" />
          <input
            type="text"
            placeholder="Search dishes..."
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
        title="Filter Dishes"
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
              options={categoryOptions}
              placeholder="All Categories"
              size="sm"
              leadingIcon={<LayersIcon size={13} color="#4b5563" />}
              style={{ width: '100%' }}
              triggerStyle={{ height: '32px' }}
            />
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 600, color: '#4a453e', marginBottom: '4px' }}>
              Dietary Tags
            </label>
            <CustomSelect
              value={selectedDietaryTag}
              onChange={(val) => setSelectedDietaryTag(val)}
              options={dietaryOptions}
              placeholder="All Dietary Tags"
              size="sm"
              leadingIcon={<LeafIcon size={13} color="#4b5563" />}
              style={{ width: '100%' }}
              triggerStyle={{ height: '32px' }}
            />
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 600, color: '#4a453e', marginBottom: '4px' }}>
              Allergens
            </label>
            <CustomSelect
              value={selectedAllergen}
              onChange={(val) => setSelectedAllergen(val)}
              options={allergenOptions}
              placeholder="All Allergens"
              size="sm"
              leadingIcon={<ShieldIcon size={13} color="#4b5563" />}
              style={{ width: '100%' }}
              triggerStyle={{ height: '32px' }}
            />
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 600, color: '#4a453e', marginBottom: '4px' }}>
              Status
            </label>
            <CustomSelect
              value={selectedStatus}
              onChange={(val) => setSelectedStatus(val)}
              options={statusOptions}
              placeholder="All Statuses"
              size="sm"
              leadingIcon={<CheckCircleIcon size={13} color="#4b5563" />}
              style={{ width: '100%' }}
              triggerStyle={{ height: '32px' }}
            />
          </div>
        </div>
      </FilterDrawer>

      {/* Bulk selection bar */}
      {(selectedIds.length > 0 || selectAllMatching) && (
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: '10px',
            padding: '8px 12px',
            marginBottom: '8px',
            borderRadius: '6px',
            backgroundColor: '#f1f6ec',
            border: '1px solid #d6e2c2',
            fontSize: '0.76rem',
            color: '#2e3b12',
          }}
        >
          <strong>{selectAllMatching ? totalDishes : selectedIds.length} selected</strong>
          {!selectAllMatching && selectedIds.length === dishes.length && totalDishes > dishes.length && (
            <button
              type="button"
              onClick={() => setSelectAllMatching(true)}
              style={{ background: 'none', border: 'none', padding: 0, color: '#2e3b12', fontWeight: 700, textDecoration: 'underline', cursor: 'pointer', fontSize: '0.76rem' }}
            >
              Select all {totalDishes} matching dishes
            </button>
          )}
          <span style={{ flex: 1 }} />
          <Button size="sm" variant="primary" disabled={bulkBusy} onClick={() => startBulkStatus(true)} style={{ height: '28px', boxShadow: 'none' }}>
            Activate
          </Button>
          <Button size="sm" variant="outline" disabled={bulkBusy} onClick={() => startBulkStatus(false)} style={{ height: '28px', boxShadow: 'none' }}>
            Deactivate
          </Button>
          <Button size="sm" variant="outline" disabled={bulkBusy} onClick={clearSelection} style={{ height: '28px', boxShadow: 'none' }}>
            Clear
          </Button>
        </div>
      )}

      {bulkConfirm && (
        <Dialog
          isOpen
          onClose={() => !bulkBusy && setBulkConfirm(null)}
          title={bulkConfirm.isPublished ? 'Activate dishes' : 'Deactivate dishes'}
          maxWidth="440px"
          footer={
            <div className="dialog-footer-actions" style={{ width: '100%', justifyContent: 'flex-end' }}>
              <Button variant="outline" size="sm" onClick={() => setBulkConfirm(null)} disabled={bulkBusy} style={{ height: '28px', boxShadow: 'none' }}>
                Cancel
              </Button>
              <Button
                variant={bulkConfirm.isPublished ? 'primary' : 'danger'}
                size="sm"
                onClick={applyBulkStatus}
                disabled={bulkBusy || bulkConfirm.preview.changed === 0}
                style={{ height: '28px', boxShadow: 'none' }}
              >
                {bulkBusy ? 'Updating...' : `${bulkConfirm.isPublished ? 'Activate' : 'Deactivate'} ${bulkConfirm.preview.changed} dishes`}
              </Button>
            </div>
          }
        >
          <div style={{ fontSize: '0.82rem', color: '#3a342b', lineHeight: 1.55 }}>
            <p style={{ margin: '0 0 8px' }}>
              {bulkConfirm.preview.changed} of {bulkConfirm.preview.matched} selected dishes will be{' '}
              {bulkConfirm.isPublished ? 'shown to clients' : 'hidden from clients'}.
            </p>
            {bulkConfirm.preview.alreadyInState > 0 && (
              <p style={{ margin: '0 0 8px' }}>
                {bulkConfirm.preview.alreadyInState} already {bulkConfirm.isPublished ? 'active' : 'inactive'}.
              </p>
            )}
            {bulkConfirm.preview.skippedFlagged > 0 && (
              <p style={{ margin: 0, color: '#92400e' }}>
                {bulkConfirm.preview.skippedFlagged} flagged for review (duplicate or test entries) will be skipped. Activate them
                individually once checked.
              </p>
            )}
          </div>
        </Dialog>
      )}

      {/* Dishes Table */}
      <DataTable
        columns={columns}
        data={dishes}
        selectable={true}
        // "Select all matching" covers dishes not loaded yet, so every row that loads later shows as ticked
        selectedIds={selectAllMatching ? dishes.map((d) => d._id) : selectedIds}
        style={{ boxShadow: 'none' }}
        onSelectRow={(id) => {
          if (selectAllMatching) {
            // Unticking one row leaves an explicit selection of the loaded rows minus that one
            setSelectAllMatching(false);
            setSelectedIds(dishes.map((d) => d._id).filter((item) => item !== id));
            return;
          }
          setSelectedIds((prev) =>
            prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
          );
        }}
        onSelectAll={(all) => {
          setSelectAllMatching(false);
          setSelectedIds(all ? dishes.map((d) => d._id) : []);
        }}
        emptyMessage={loading ? 'Loading dishes...' : 'No dishes match search criteria.'}
      />

      {/* Infinite Scroll Sentinel & Status Footers */}
      <div ref={sentinelRef} style={{ minHeight: '12px' }} />

      {loadingMore && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '8px',
            padding: '16px',
            color: '#716c62',
            fontSize: '0.78rem',
          }}
        >
          <Loader size="sm" />
          <span>Loading more dishes...</span>
        </div>
      )}

      {hasMore && !loadingMore && !loading && (
        <div style={{ textAlign: 'center', padding: '12px 0 18px' }}>
          <button
            type="button"
            className="admin-action-btn-labeled"
            onClick={() => fetchNextPage()}
            style={{ margin: '0 auto', fontSize: '0.74rem' }}
          >
            Load More Dishes ({dishes.length} of {totalDishes})
          </button>
        </div>
      )}

      {!hasMore && dishes.length > 0 && !loading && (
        <div
          style={{
            textAlign: 'center',
            padding: '14px 0 24px',
            color: '#8c857b',
            fontSize: '0.74rem',
          }}
        >
          Showing all {totalDishes} dishes in catalogue
        </div>
      )}

      {/* =========================================================================
          1. VIEW DETAIL DIALOG FOR DISH (Horizontal Sectioned Admin Recipe View)
         ========================================================================= */}
      {viewDish && (
        <Dialog
          isOpen={Boolean(viewDish)}
          onClose={() => setViewDish(null)}
          title={viewDish.name}
          maxWidth="880px"
          cardStyle={{
            borderRadius: '4px',
            backgroundColor: 'var(--color-bg, #fbf9f5)',
            border: '1px solid var(--color-border, #ece7de)',
            padding: '16px 20px',
          }}
          footer={
            <div className="dialog-responsive-footer">
              <span style={{ fontSize: '0.70rem', color: 'var(--color-text-muted)' }}>
                Recipe for: <strong>{viewDish.isBatch ? batchLabel(BATCH, viewDish.batchYield) : '2 Servings'}</strong> &bull; {viewDish.categoryId?.name || viewDish.course || 'Uncategorized'}
              </span>
              <div className="dialog-footer-actions">
                <button
                  type="button"
                  onClick={() => setViewDish(null)}
                  style={{
                    height: '32px',
                    padding: '0 14px',
                    borderRadius: '4px',
                    border: '1px solid var(--color-border, #ece7de)',
                    backgroundColor: 'var(--color-bg, #fbf9f5)',
                    boxShadow: 'none',
                    fontSize: '0.74rem',
                    fontWeight: 500,
                    color: '#374151',
                    cursor: 'pointer',
                    transition: 'background-color 0.15s ease',
                  }}
                  onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = '#f7f4ec')}
                  onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'var(--color-bg, #fbf9f5)')}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const dishId = viewDish._id;
                    setViewDish(null);
                    navigate(`/admin/dishes/edit/${dishId}`);
                  }}
                  style={{
                    height: '32px',
                    padding: '0 14px',
                    borderRadius: '4px',
                    border: '1px solid var(--color-primary, #2e3b12)',
                    backgroundColor: 'var(--color-primary, #2e3b12)',
                    boxShadow: 'none',
                    fontSize: '0.74rem',
                    fontWeight: 600,
                    color: '#ffffff',
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    transition: 'background-color 0.15s ease',
                  }}
                  onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = 'var(--color-primary-hover, #3b4b18)')}
                  onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'var(--color-primary, #2e3b12)')}
                >
                  <EditIcon size={12} color="#ffffff" />
                  <span>Edit Recipe</span>
                </button>
              </div>
            </div>
          }
        >
          {/* Horizontal Multi-Section Grid */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
              gap: '12px',
              alignItems: 'start',
            }}
          >
            {/* Left Column: Media & Overview + Preparation Details */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {/* Section 1: Overview & Media */}
              <div
                className="dialog-dish-overview"
                style={{
                  padding: '10px 12px',
                  backgroundColor: 'var(--color-bg, #fbf9f5)',
                  borderRadius: '4px',
                  border: '1px solid var(--color-border, #ece7de)',
                  alignItems: 'center',
                }}
              >
                {/* Clickable Image & Photo Gallery (all photos rendered) */}
                {(() => {
                  const dishPhotos = Array.isArray(viewDish.photos) && viewDish.photos.length > 0
                    ? viewDish.photos
                    : viewDish.photoUrl ? [viewDish.photoUrl] : [];
                  const primaryPhoto = dishPhotos[0] || null;

                  return (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', flexShrink: 0 }}>
                      <div
                        className="dialog-dish-thumb"
                        onClick={() => primaryPhoto && setPreviewImage(primaryPhoto)}
                        title={primaryPhoto ? "Click to view full photo" : undefined}
                        style={{
                          width: '84px',
                          height: '84px',
                          borderRadius: '4px',
                          overflow: 'hidden',
                          flexShrink: 0,
                          cursor: primaryPhoto ? 'pointer' : 'default',
                          border: '1px solid var(--color-border, #ece7de)',
                          backgroundColor: 'var(--color-bg, #fbf9f5)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        {primaryPhoto ? (
                          <img
                            src={primaryPhoto}
                            alt={viewDish.name}
                            style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                            onError={(e) => {
                              e.target.style.display = 'none';
                            }}
                          />
                        ) : (
                          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '2px' }}>
                            <CameraIcon size={20} color="#a8a29e" />
                            <span style={{ fontSize: '0.6rem', color: '#a8a29e' }}>No image</span>
                          </div>
                        )}
                      </div>

                      {dishPhotos.length > 1 && (
                        <div style={{ display: 'flex', gap: '4px' }}>
                          {dishPhotos.map((photo, pIdx) => (
                            <div
                              key={pIdx}
                              onClick={() => setPreviewImage(photo)}
                              title={`Click to view angle ${pIdx + 1}`}
                              style={{
                                width: '25px',
                                height: '20px',
                                borderRadius: '2px',
                                overflow: 'hidden',
                                cursor: 'pointer',
                                border: photo === primaryPhoto ? '1.5px solid var(--color-primary, #2e3b12)' : '1px solid var(--color-border, #ece7de)',
                                backgroundColor: 'var(--color-bg, #fbf9f5)',
                              }}
                            >
                              <img
                                src={photo}
                                alt={`${viewDish.name} angle ${pIdx + 1}`}
                                style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                              />
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })()}

                <div style={{ flex: 1, minWidth: 0 }}>
                  <h4
                    style={{
                      margin: 0,
                      fontFamily: "'Playfair Display', Georgia, serif",
                      fontSize: '1.05rem',
                      color: '#1a1814',
                      fontWeight: 700,
                    }}
                  >
                    {viewDish.name}
                  </h4>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '5px', flexWrap: 'wrap', marginTop: '5px' }}>
                    <StatusBadge active={viewDish.isPublished} activeText="Live" inactiveText="Draft" />
                    <CategoryBadge category={viewDish.categoryId?.name || viewDish.course} />
                    {viewDish.type && (
                      <span
                        style={{
                          padding: '1.5px 6px',
                          borderRadius: '3px',
                          fontSize: '0.63rem',
                          fontWeight: 500,
                          backgroundColor: '#f2ece2',
                          color: '#554f46',
                          textTransform: 'capitalize',
                        }}
                      >
                        {viewDish.type}
                      </span>
                    )}
                    {viewDish.isKidsMeal && (
                      <span
                        style={{
                          padding: '1.5px 6px',
                          borderRadius: '3px',
                          fontSize: '0.63rem',
                          fontWeight: 500,
                          backgroundColor: '#ecfdf5',
                          color: '#047857',
                        }}
                      >
                        Kids Friendly
                      </span>
                    )}
                    {FREEZER_LABELS[viewDish.freezerLabel] && (
                      <span
                        style={{
                          padding: '1.5px 6px',
                          borderRadius: '3px',
                          fontSize: '0.63rem',
                          fontWeight: 500,
                          backgroundColor: '#eff6ff',
                          color: '#1e40af',
                        }}
                      >
                        {FREEZER_LABELS[viewDish.freezerLabel]}
                      </span>
                    )}
                  </div>

                  <p
                    style={{
                      margin: '6px 0 0',
                      fontSize: '0.74rem',
                      color: '#554f46',
                      lineHeight: 1.4,
                    }}
                  >
                    {viewDish.description || 'No description yet.'}
                  </p>
                </div>
              </div>

              {/* Section 2: Preparation & Storage */}
              <div
                style={{
                  padding: '10px 12px',
                  backgroundColor: 'var(--color-bg, #fbf9f5)',
                  borderRadius: '4px',
                  border: '1px solid var(--color-border, #ece7de)',
                  flex: 1,
                }}
              >
                <div
                  style={{
                    fontSize: '0.67rem',
                    fontWeight: 700,
                    color: '#716c62',
                    textTransform: 'uppercase',
                    letterSpacing: '0.04em',
                    marginBottom: '8px',
                  }}
                >
                  Preparation & Storage
                </div>

                <div className="dialog-prep-grid">
                  <div style={{ padding: '6px 8px', backgroundColor: '#ffffff', borderRadius: '4px', border: '1px solid #ede8df' }}>
                    <span style={{ fontSize: '0.64rem', color: '#716c62', display: 'block' }}>Prep Time</span>
                    <strong style={{ fontSize: '0.78rem', color: '#1e1b16' }}>
                      {viewDish.prepTimeMinutes ? `${viewDish.prepTimeMinutes} mins` : '—'}
                    </strong>
                  </div>

                  <div style={{ padding: '6px 8px', backgroundColor: '#ffffff', borderRadius: '4px', border: '1px solid #ede8df' }}>
                    <span style={{ fontSize: '0.64rem', color: '#716c62', display: 'block' }}>Cook Time</span>
                    <strong style={{ fontSize: '0.78rem', color: '#1e1b16' }}>
                      {viewDish.cookTimeMinutes ? `${viewDish.cookTimeMinutes} mins` : '—'}
                    </strong>
                  </div>

                  <div style={{ padding: '6px 8px', backgroundColor: '#ffffff', borderRadius: '4px', border: '1px solid #ede8df' }}>
                    <span style={{ fontSize: '0.64rem', color: '#716c62', display: 'block' }}>Shelf Life</span>
                    <strong style={{ fontSize: '0.78rem', color: '#1e1b16' }}>
                      {viewDish.storageDuration || '—'}
                    </strong>
                  </div>

                  <div style={{ padding: '6px 8px', backgroundColor: '#ffffff', borderRadius: '4px', border: '1px solid #ede8df' }}>
                    <span style={{ fontSize: '0.64rem', color: '#716c62', display: 'block' }}>Freezer Label</span>
                    <strong style={{ fontSize: '0.78rem', color: '#1e1b16' }}>
                      {FREEZER_LABELS[viewDish.freezerLabel] || 'Not checked yet'}
                    </strong>
                  </div>

                  <div style={{ padding: '6px 8px', backgroundColor: '#ffffff', borderRadius: '4px', border: '1px solid #ede8df' }}>
                    <span style={{ fontSize: '0.64rem', color: '#716c62', display: 'block' }}>Suitable Ages</span>
                    <strong style={{ fontSize: '0.78rem', color: '#1e1b16' }}>
                      {viewDish.type === 'kids' ? ageLabel(viewDish) || 'All Ages (not tagged)' : 'Not a Kids dish'}
                    </strong>
                  </div>

                  <div style={{ padding: '6px 8px', backgroundColor: '#ffffff', borderRadius: '4px', border: '1px solid #ede8df' }}>
                    <span style={{ fontSize: '0.64rem', color: '#716c62', display: 'block' }}>Spice Level</span>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                      <img
                        src={viewDish.spiceLevel === 'spicy' ? '/assets/spice-spicy.png' : viewDish.spiceLevel === 'mild' ? '/assets/spice-mild.png' : '/assets/no-spice.png'}
                        alt={viewDish.spiceLevel || 'None'}
                        style={{ width: '14px', height: '14px', objectFit: 'contain' }}
                      />
                      <strong style={{ fontSize: '0.78rem', color: '#1e1b16', textTransform: 'capitalize' }}>
                        {viewDish.spiceLevel || 'None'}
                      </strong>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Right Column: Dietary & Safety + Recipe Ingredients */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {/* Section 3: Dietary & Allergen Safety */}
              <div
                style={{
                  padding: '10px 12px',
                  backgroundColor: 'var(--color-bg, #fbf9f5)',
                  borderRadius: '4px',
                  border: '1px solid var(--color-border, #ece7de)',
                }}
              >
                <div
                  style={{
                    fontSize: '0.67rem',
                    fontWeight: 700,
                    color: '#716c62',
                    textTransform: 'uppercase',
                    letterSpacing: '0.04em',
                    marginBottom: '8px',
                  }}
                >
                  Dietary & Allergen Declarations
                </div>

                <div
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '8px',
                    maxHeight: '140px',
                    overflowY: 'auto',
                    scrollbarWidth: 'thin',
                    scrollbarColor: '#d6ccbe transparent',
                    paddingRight: '4px',
                  }}
                >
                  <div>
                    <span style={{ fontSize: '0.68rem', color: '#716c62', display: 'block', marginBottom: '4px', fontWeight: 600 }}>
                      Dietary Tags
                    </span>
                    <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
                      {(viewDish.dietaryTags || []).length > 0 ? (
                        viewDish.dietaryTags.map((tag, idx) => (
                          <DietaryBadge key={idx} tag={tag} />
                        ))
                      ) : (
                        <span style={{ fontSize: '0.70rem', color: '#8c827a' }}>None declared</span>
                      )}
                    </div>
                  </div>

                  <div>
                    <span style={{ fontSize: '0.68rem', color: '#716c62', display: 'block', marginBottom: '4px', fontWeight: 600 }}>
                      Allergens
                    </span>
                    <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
                      {(viewDish.allergens || []).length > 0 ? (
                        viewDish.allergens.map((a, idx) => (
                          <AllergenBadge key={idx} allergen={typeof a === 'string' ? a : a.name} />
                        ))
                      ) : (
                        <AllergenBadge allergen="None" />
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Section 4: Recipe Ingredients */}
              <div
                style={{
                  padding: '10px 12px',
                  backgroundColor: 'var(--color-bg, #fbf9f5)',
                  borderRadius: '4px',
                  border: '1px solid var(--color-border, #ece7de)',
                  flex: 1,
                  display: 'flex',
                  flexDirection: 'column',
                }}
              >
                <div
                  style={{
                    fontSize: '0.67rem',
                    fontWeight: 700,
                    color: '#716c62',
                    textTransform: 'uppercase',
                    letterSpacing: '0.04em',
                    marginBottom: '8px',
                  }}
                >
                  {(viewDish.ingredients || []).length > 0
                    ? `Recipe Ingredients (${viewDish.ingredients.length} items, ${viewDish.isBatch ? '1 batch' : '2 servings'})`
                    : 'Recipe Notes & Instructions'}
                </div>

                {(viewDish.ingredients || []).length > 0 ? (
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))',
                      gap: '5px',
                      maxHeight: '180px',
                      overflowY: 'auto',
                      scrollbarWidth: 'thin',
                      scrollbarColor: '#d6ccbe transparent',
                      paddingRight: '4px',
                    }}
                  >
                    {viewDish.ingredients.map((ing, i) => (
                      <div
                        key={i}
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          padding: '4px 8px',
                          backgroundColor: '#ffffff',
                          borderRadius: '3px',
                          border: '1px solid #ede8df',
                          fontSize: '0.72rem',
                        }}
                      >
                        <span style={{ fontWeight: 500, color: '#1e1b16' }}>
                          {ing.name}
                          {ing.isKey && (
                            <span title="Shown to clients as a Key Ingredient" style={{ marginLeft: '6px', fontSize: '0.6rem', fontWeight: 700, color: '#2e3b12', backgroundColor: '#f1f6ec', border: '1px solid #d6e2c2', borderRadius: '3px', padding: '0 4px' }}>
                              Key
                            </span>
                          )}
                        </span>
                        <span style={{ color: '#716c62', fontSize: '0.68rem' }}>
                          {ing.qtyPer2} {ing.unit}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div
                    style={{
                      padding: '8px 10px',
                      backgroundColor: '#ffffff',
                      borderRadius: '3px',
                      border: '1px solid #ede8df',
                      fontSize: '0.72rem',
                      color: '#655e53',
                      lineHeight: 1.4,
                      maxHeight: '160px',
                      overflowY: 'auto',
                      scrollbarWidth: 'thin',
                      whiteSpace: 'pre-wrap',
                      wordBreak: 'break-word',
                    }}
                  >
                    {viewDish.cookingInstructions ||
                      viewDish.reheatingInstructions ||
                      'No description yet.'}
                  </div>
                )}
              </div>
            </div>
          </div>
        </Dialog>
      )}

      {/* Lightbox Image Preview Modal */}
      {previewImage && (
        <Dialog
          isOpen={Boolean(previewImage)}
          onClose={() => setPreviewImage(null)}
          title="Dish Photo Preview"
          maxWidth="640px"
          cardStyle={{
            padding: '12px',
            backgroundColor: '#1c1917',
            border: '1px solid #292524',
          }}
          footer={
            <div className="dialog-footer-actions" style={{ width: '100%', justifyContent: 'flex-end' }}>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPreviewImage(null)}
                style={{
                  color: '#ffffff',
                  borderColor: '#57534e',
                  backgroundColor: 'transparent',
                  height: '28px',
                  fontSize: '0.72rem',
                }}
              >
                Close Preview
              </Button>
            </div>
          }
        >
          <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
            <img
              src={previewImage}
              alt="Dish full resolution preview"
              style={{
                display: 'block',
                maxWidth: '100%',
                maxHeight: '68vh',
                objectFit: 'contain',
                borderRadius: '3px',
              }}
            />
          </div>
        </Dialog>
      )}

      {/* =========================================================================
          2. DELETE CONFIRMATION DIALOG (Protects against accidental recipe deletion)
         ========================================================================= */}
      {deleteTarget && (
        <Dialog
          isOpen={Boolean(deleteTarget)}
          onClose={() => setDeleteTarget(null)}
          title="Delete Dish"
          maxWidth="460px"
          cardStyle={{
            borderRadius: '4px',
            backgroundColor: 'var(--color-bg, #fbf9f5)',
            border: '1px solid var(--color-border, #ece7de)',
            padding: '16px 20px',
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
                {deleting ? 'Deleting...' : 'Delete Dish'}
              </Button>
            </div>
          }
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div style={{ display: 'flex', gap: '12px', alignItems: 'flex-start' }}>
              <div
                style={{
                  width: '36px',
                  height: '36px',
                  borderRadius: '50%',
                  backgroundColor: '#fee2e2',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                <WarningIcon size={20} color="#b91c1c" />
              </div>
              <div>
                <h4 style={{ margin: '0 0 4px', fontSize: '0.88rem', color: 'var(--color-text)' }}>
                  Confirm Recipe Deletion
                </h4>
                <p style={{ margin: 0, fontSize: '0.76rem', color: 'var(--color-text-muted)', lineHeight: 1.4 }}>
                  Are you sure you want to permanently delete <strong>"{deleteTarget.name}"</strong>?
                </p>
              </div>
            </div>

            {/* Dish Context Card */}
            <div
              style={{
                padding: '8px 12px',
                backgroundColor: 'var(--color-surface-subtle)',
                borderRadius: 'var(--border-radius-sm)',
                border: '1px solid var(--color-border)',
                fontSize: '0.72rem',
                color: 'var(--color-text)',
                display: 'flex',
                flexDirection: 'column',
                gap: '3px',
              }}
            >
              <div>
                <strong>Category & Course:</strong> {deleteTarget.categoryId?.name || 'Uncategorized'} &bull;{' '}
                {deleteTarget.type}
              </div>
              <div>
                <strong>Master Ingredients:</strong> {deleteTarget.ingredients?.length || 0} configured items
              </div>
              <div>
                <strong>Catalogue Status:</strong>{' '}
                <span style={{ color: deleteTarget.isPublished ? '#15803d' : '#6b7280', fontWeight: 600 }}>
                  {deleteTarget.isPublished ? 'Live in Client Catalogue' : 'Hidden / Draft'}
                </span>
              </div>
            </div>

            {/* Permanent Warning */}
            <div
              style={{
                padding: '8px 10px',
                backgroundColor: '#fef2f2',
                borderRadius: 'var(--border-radius-sm)',
                border: '1px solid #fecaca',
                fontSize: '0.7rem',
                color: '#991b1b',
                lineHeight: 1.35,
              }}
            >
              <strong>Notice:</strong> This action cannot be undone. All confidential ingredient ratios (qtyPer2),
              preparation notes, and client menu references will be permanently removed.
            </div>
          </div>
        </Dialog>
      )}

      {/* =========================================================================
          Status Toggle Confirmation Dialog
          ========================================================================= */}
      {statusToggleTarget && (
        <Dialog
          isOpen={Boolean(statusToggleTarget)}
          onClose={() => !togglingStatus && setStatusToggleTarget(null)}
          title={statusToggleTarget.isPublished ? 'Deactivate Dish' : 'Activate Dish'}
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
                onClick={() => setStatusToggleTarget(null)}
                disabled={togglingStatus}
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
                variant={statusToggleTarget.isPublished ? 'danger' : 'primary'}
                size="sm"
                onClick={handleConfirmToggleStatus}
                disabled={togglingStatus}
                style={{
                  borderRadius: '4px',
                  boxShadow: 'none',
                  height: '28px',
                  fontSize: '0.74rem',
                }}
              >
                {togglingStatus
                  ? 'Updating...'
                  : statusToggleTarget.isPublished
                  ? 'Deactivate Dish'
                  : 'Activate Dish'}
              </Button>
            </div>
          }
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div style={{ display: 'flex', gap: '12px', alignItems: 'flex-start' }}>
              <div
                style={{
                  width: '36px',
                  height: '36px',
                  borderRadius: '4px',
                  backgroundColor: statusToggleTarget.isPublished ? '#fef3c7' : '#eef4ea',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                  border: `1px solid ${statusToggleTarget.isPublished ? '#fde68a' : '#d5e4cc'}`,
                }}
              >
                {statusToggleTarget.isPublished ? (
                  <WarningIcon size={18} color="#b45309" />
                ) : (
                  <CheckCircleIcon size={18} color="#15803d" />
                )}
              </div>
              <div>
                <h4 style={{ margin: '0 0 4px', fontSize: '0.88rem', color: 'var(--color-text, #1e1b16)', fontWeight: 700 }}>
                  {statusToggleTarget.isPublished ? 'Confirm Deactivation' : 'Confirm Activation'}
                </h4>
                <p style={{ margin: 0, fontSize: '0.76rem', color: 'var(--color-text-muted, #716c62)', lineHeight: 1.4 }}>
                  {statusToggleTarget.isPublished ? (
                    <>
                      Are you sure you want to deactivate <strong>"{statusToggleTarget.name}"</strong>? It will be hidden from client menu catalogue selections.
                    </>
                  ) : (
                    <>
                      Are you sure you want to activate <strong>"{statusToggleTarget.name}"</strong>? It will become visible in the client catalogue for upcoming booking requests.
                    </>
                  )}
                </p>
              </div>
            </div>

            {/* Dish Info Context Card */}
            <div
              style={{
                padding: '8px 12px',
                backgroundColor: '#ffffff',
                borderRadius: '4px',
                border: '1px solid var(--color-border, #ece7de)',
                fontSize: '0.72rem',
                color: 'var(--color-text, #1e1b16)',
                display: 'flex',
                flexDirection: 'column',
                gap: '3px',
              }}
            >
              <div>
                <strong>Dish:</strong> {statusToggleTarget.name}
              </div>
              <div>
                <strong>Category:</strong> {statusToggleTarget.categoryId?.name || 'Uncategorized'} &bull; {statusToggleTarget.type}
              </div>
              <div>
                <strong>Status Change:</strong>{' '}
                <span style={{ color: statusToggleTarget.isPublished ? '#15803d' : '#b45309', fontWeight: 600 }}>
                  {statusToggleTarget.isPublished ? 'Active (Live)' : 'Inactive (Draft)'}
                </span>{' '}
                &rarr;{' '}
                <strong style={{ color: statusToggleTarget.isPublished ? '#b45309' : '#15803d' }}>
                  {statusToggleTarget.isPublished ? 'Inactive' : 'Active'}
                </strong>
              </div>
            </div>
          </div>
        </Dialog>
      )}

      {/* Bulk Dishes XLSX Import Modal */}
      <BulkDishImportModal
        isOpen={bulkImportOpen}
        onClose={() => setBulkImportOpen(false)}
        onSuccess={refreshDishes}
      />
    </div>
  );
}
