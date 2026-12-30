import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import { Clock, Plus, SlidersHorizontal, Eye, Edit3 } from 'lucide-react';
import Button from '../../components/shared/Button';
import RecipeDialog from '../../components/admin-components/RecipeDialog';
import Loader from '../../components/shared/Loader';
import { PrivateRecipesSkeleton } from '../../components/skeletons';
import DataTable, { CategoryBadge } from '../../components/shared/DataTable';
import FilterDrawer from '../../components/shared/FilterDrawer';
import KebabMenu from '../../components/shared/KebabMenu';
import CustomSelect from '../../components/shared/CustomSelect';
import { truncateWords } from '../../utils/formatters';
import {
  LockIcon,
  SearchIcon,
  EyeIcon,
  CameraIcon,
  SparkleIcon,
  WarningIcon,
} from '../../components/shared/Icons';

export default function PrivateRecipes() {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [filterDrawerOpen, setFilterDrawerOpen] = useState(false);

  // Detail Modal Dialog state
  const [viewDish, setViewDish] = useState(null);

  const dishesQuery = useQuery({ queryKey: ['/admin/dishes'] });
  const categoriesQuery = useQuery({ queryKey: ['/admin/categories'] });
  const dishes = dishesQuery.data?.dishes || [];
  const categories = categoriesQuery.data?.categories || [];
  const loading = dishesQuery.isLoading || categoriesQuery.isLoading;

  const filtered = dishes.filter((d) => {
    const matchesSearch =
      d.name.toLowerCase().includes(search.toLowerCase()) ||
      d.cookingInstructions?.toLowerCase().includes(search.toLowerCase()) ||
      (d.ingredients && d.ingredients.some((ing) => ing.name?.toLowerCase().includes(search.toLowerCase())));

    const catName = d.categoryId?.name || d.course || '';
    const matchesCategory =
      selectedCategory === 'All' || catName === selectedCategory;

    return matchesSearch && matchesCategory;
  });

  const activeFilterCount = selectedCategory !== 'All' ? 1 : 0;

  const resetFilters = () => {
    setSelectedCategory('All');
    setSearch('');
  };

  const columns = [
    {
      header: 'Recipe & Technique',
      key: 'name',
      render: (row) => {
        const primaryImg =
          (Array.isArray(row.photos) && row.photos[0]) || row.photoUrl || null;
        return (
          <div style={{ display: 'flex', alignItems: 'center', gap: '9px', minWidth: 0 }}>
            <div
              onClick={() => setViewDish(row)}
              style={{
                width: '36px',
                height: '30px',
                borderRadius: '3px',
                overflow: 'hidden',
                cursor: 'pointer',
                flexShrink: 0,
                border: '1px solid var(--color-border, #ece7de)',
                backgroundColor: 'var(--color-bg, #fbf9f5)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
              title="Click to view recipe details"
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
                <CameraIcon size={13} color="#a8a29e" />
              )}
            </div>
            <div style={{ minWidth: 0 }}>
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
                    fontSize: '0.80rem',
                    fontWeight: 700,
                    color: '#1a1814',
                    lineHeight: 1.25,
                  }}
                >
                  {row.name}
                </button>
                <CategoryBadge category={row.categoryId?.name || row.course} />
              </div>
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '3px',
                  fontSize: '0.64rem',
                  color: '#9a3412',
                  marginTop: '1px',
                }}
                title={row.cookingInstructions}
              >
                <LockIcon size={9} color="#9a3412" />
                {truncateWords(row.cookingInstructions || 'Confidential formula', 4)}
              </span>
            </div>
          </div>
        );
      },
    },
    {
      header: 'Ingredients & Prep Scale',
      key: 'ingredients',
      render: (row) => {
        const ings = row.ingredients || [];
        const ingStr = ings.length > 0
          ? ings.map((i) => `${i.name} (${i.qtyPer2} ${i.unit})`).join(', ')
          : 'None specified';

        return (
          <div style={{ minWidth: 0 }}>
            <span
              style={{
                display: 'block',
                fontSize: '0.68rem',
                color: '#4a453e',
                lineHeight: 1.25,
              }}
              title={ingStr}
            >
              {truncateWords(ingStr, 4)}
            </span>
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '3px',
                padding: '1px 5px',
                borderRadius: '3px',
                fontSize: '0.62rem',
                fontWeight: 600,
                backgroundColor: row.isTimeIntensive ? '#fef3e2' : '#f6f3eb',
                border: `1px solid ${row.isTimeIntensive ? '#fde68a' : '#ede8df'}`,
                color: row.isTimeIntensive ? '#9a5b13' : '#716c62',
                marginTop: '2px',
              }}
            >
              {row.isTimeIntensive && <Clock size={9} color="#9a5b13" style={{ flexShrink: 0 }} />}
              {row.isTimeIntensive ? 'Extra Prep Time' : 'Standard Prep'}
            </span>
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
          ariaLabel={`Actions for recipe ${row.name}`}
          items={[
            {
              label: 'View Confidential Details',
              icon: <Eye size={13} />,
              onClick: () => setViewDish(row),
            },
            {
              label: 'Edit Master Recipe',
              icon: <Edit3 size={13} />,
              onClick: () => navigate(`/admin/dishes/edit/${row._id}?step=3`),
            },
          ]}
        />
      ),
    },
  ];

  if (loading) return <PrivateRecipesSkeleton />;

  return (
    <div className="admin-page-container">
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
          <LockIcon size={18} color="var(--color-primary, #2e3b12)" />
          <span>Private Recipes</span>
        </h1>
        <div className="admin-title-actions">
          <Link
            to="/admin/dishes/new"
            className="admin-action-btn"
            title="Add Master Recipe"
            aria-label="Add Master Recipe"
          >
            <Plus size={16} />
          </Link>
        </div>
      </div>
      <p className="admin-page-subtitle">
        Confidential culinary formulations, exact 2-serving ratios, and technique secrets ({dishes.length} total).
      </p>

      {/* Search & Filter Bar */}
      <div className="admin-search-filter-bar">
        <div className="admin-search-box">
          <SearchIcon size={13} color="#9ca3af" />
          <input
            type="text"
            placeholder="Search private instructions, ingredients, or dishes..."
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
        title="Filter Private Recipes"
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
                ...categories.map((c) => ({ value: c.name, label: c.name })),
              ]}
              style={{ width: '100%' }}
              triggerStyle={{ height: '34px' }}
            />
          </div>
        </div>
      </FilterDrawer>

      {/* Main Recipes DataTable */}
      <DataTable
        columns={columns}
        data={filtered}
        selectable={false}
        emptyMessage={
          search || selectedCategory !== 'All'
            ? 'No confidential recipes match your search filters.'
            : 'No recipes recorded in the master archive.'
        }
      />

      {viewDish && <RecipeDialog dish={viewDish} onClose={() => setViewDish(null)} />}
    </div>
  );
}
