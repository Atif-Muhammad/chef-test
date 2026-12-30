import React, { useState, useEffect, useCallback, useLayoutEffect, useRef } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useLocation, useNavigationType, useSearchParams } from 'react-router-dom';
import { SlidersHorizontal, X } from 'lucide-react';
import api from '../../config/shared/api';
import { useAuth } from '../../context/AuthContext';
import { SearchIcon } from '../../components/shared/Icons';
import CustomSelect from '../../components/shared/CustomSelect';
import { DishCatalogueSkeleton } from '../../components/skeletons';
import DishCard from '../../components/user-components/DishCard';
import DishFilterDrawer from '../../components/user-components/DishFilterDrawer';
import { allergensMatch } from '../../utils/allergens';
import AgeFilterChips from '../../components/user-components/AgeFilterChips';
import { ageLabel, matchesAgeFilter } from '../../utils/ageGroups';

// The last view, so Back to Menu returns to it. In memory only: a page reload starts fresh.
let lastView = null;

export default function DishCatalogue() {
  const [searchParams] = useSearchParams();
  const categoryParam = searchParams.get('category');
  const searchParam = searchParams.get('search');

  const { user, cart, addToCart } = useAuth();
  const comingBack = useNavigationType() === 'POP' || Boolean(useLocation().state?.back);
  const [saved] = useState(() => (comingBack && lastView) || {});
  const [activeCategory, setActiveCategory] = useState(saved.activeCategory || categoryParam || 'all');
  const [search, setSearch] = useState(saved.search || searchParam || '');
  const [sortBy, setSortBy] = useState(saved.sortBy || 'newest');
  const [viewMode, setViewMode] = useState(saved.viewMode || 'grid');
  const [animatingFavId, setAnimatingFavId] = useState(null);

  // Right-side Drawer state & filters
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const handleCloseDrawer = useCallback(() => {
    setIsDrawerOpen(false);
  }, []);
  const [selectedCuisines, setSelectedCuisines] = useState(saved.selectedCuisines || []);
  const [selectedDietary, setSelectedDietary] = useState(saved.selectedDietary || []);
  const [selectedSpice, setSelectedSpice] = useState(saved.selectedSpice || 'all'); // 'all' | 'none' | 'mild' | 'spicy'
  const [selectedAges, setSelectedAges] = useState(saved.selectedAges || []); // Kids age groups; empty = All Ages
  const [excludedAllergens, setExcludedAllergens] = useState(saved.excludedAllergens || []);

  const view = useRef();
  view.current = { activeCategory, search, sortBy, viewMode, selectedCuisines, selectedDietary, selectedSpice, selectedAges, excludedAllergens };
  useLayoutEffect(() => () => {
    lastView = { ...view.current, scrollY: window.scrollY };
  }, []);

  useEffect(() => {
    if (categoryParam) setActiveCategory(categoryParam);
  }, [categoryParam]);

  useEffect(() => {
    if (searchParam !== null && searchParam !== undefined) setSearch(searchParam);
  }, [searchParam]);

  const queryClient = useQueryClient();
  const dishesQuery = useQuery({ queryKey: ['/dishes', { limit: 500 }] });
  const categoriesQuery = useQuery({ queryKey: ['/dishes/categories/all'] });
  const favouritesQuery = useQuery({ queryKey: ['/favourites'], enabled: !!user });
  const dishes = dishesQuery.data?.dishes || [];
  const categories = categoriesQuery.data?.categories || [];
  const favourites = new Set((favouritesQuery.data?.favourites || []).map((d) => d._id));
  const loading = dishesQuery.isLoading || categoriesQuery.isLoading;
  useLayoutEffect(() => {
    if (!loading) window.scrollTo(0, saved.scrollY || 0);
  }, [loading, saved]);

  // Optimistic favourite toggle: update cache first, resync (and roll back on error) via refetch
  const toggleFavMutation = useMutation({
    mutationFn: ({ dishId, exists }) => (exists ? api.delete(`/favourites/${dishId}`) : api.post(`/favourites/${dishId}`)),
    onMutate: async ({ dishId, exists }) => {
      await queryClient.cancelQueries({ queryKey: ['/favourites'] });
      queryClient.setQueryData(['/favourites'], (old) => {
        const list = old?.favourites || [];
        return {
          ...old,
          favourites: exists
            ? list.filter((d) => d._id !== dishId)
            : [...list, dishes.find((d) => d._id === dishId) || { _id: dishId }],
        };
      });
    },
    onError: (err) => console.error('Failed to sync favourite with server', err),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['/favourites'] }),
  });

  const toggleFav = (dishId) => {
    const exists = favourites.has(dishId);

    // Instant spring pop & fill animation
    setAnimatingFavId(dishId);
    setTimeout(() => {
      setAnimatingFavId((prev) => (prev === dishId ? null : prev));
    }, 450);

    if (user) toggleFavMutation.mutate({ dishId, exists });
  };

  const isSelectedInCart = (dishId) => cart?.dishes?.some((d) => d._id === dishId);

  const toggleCuisineFilter = (c) => {
    setSelectedCuisines((prev) =>
      prev.includes(c) ? prev.filter((item) => item !== c) : [...prev, c]
    );
  };

  const toggleDietaryFilter = (dt) => {
    setSelectedDietary((prev) =>
      prev.includes(dt) ? prev.filter((item) => item !== dt) : [...prev, dt]
    );
  };

  const toggleExcludedAllergen = (alg) => {
    setExcludedAllergens((prev) =>
      prev.includes(alg) ? prev.filter((item) => item !== alg) : [...prev, alg]
    );
  };

  const resetAllFilters = () => {
    setActiveCategory('all');
    setSearch('');
    setSelectedCuisines([]);
    setSelectedDietary([]);
    setSelectedSpice('all');
    setSelectedAges([]);
    setExcludedAllergens([]);
  };

  // Active filters count
  const activeDrawerFilterCount =
    (activeCategory !== 'all' ? 1 : 0) +
    selectedDietary.length +
    selectedCuisines.length +
    (selectedSpice !== 'all' ? 1 : 0) +
    (activeCategory === 'kids' ? selectedAges.length : 0) +
    excludedAllergens.length;

  const getActiveCategoryLabel = () => {
    if (activeCategory === 'all') return 'All';
    if (activeCategory === 'main') return 'Main';
    if (activeCategory === 'side') return 'Side';
    if (activeCategory === 'soup') return 'Soup';
    if (activeCategory === 'dessert') return 'Dessert';
    if (activeCategory === 'kids') return 'Kids';
    const found = categories.find((c) => c.slug === activeCategory);
    return found ? found.name : activeCategory;
  };

  // Filter application
  const filteredDishes = dishes
    .filter((d) => {
      // 1. Category match
      const catSlug = (d.categoryId?.slug || d.categoryId?.name || d.category || d.type || '').toLowerCase();
      const isKids =
        catSlug === 'kids' ||
        catSlug.includes('kid') ||
        d.type === 'kids' ||
        d.category === 'kids' ||
        Boolean(d.isKidsMeal) ||
        Boolean(d.suitableForAges1to5);

      const matchCat =
        activeCategory === 'all' ||
        catSlug === activeCategory ||
        (activeCategory === 'kids' && isKids) ||
        (activeCategory === 'soup' && (catSlug === 'soup' || catSlug.includes('soup') || d.type === 'soup' || d.category === 'soup')) ||
        (activeCategory === 'side' && (catSlug === 'side' || catSlug.includes('side') || catSlug.includes('starter') || d.type === 'side' || d.category === 'side')) ||
        (activeCategory === 'dessert' && (catSlug === 'dessert' || catSlug.includes('dessert') || d.type === 'dessert' || d.category === 'dessert')) ||
        (activeCategory === 'main' && (catSlug === 'main' || catSlug.includes('main') || d.type === 'main' || d.category === 'main'));

      // 2. Search query (clients only ever receive the ingredients ticked as Key)
      const matchSearch = [d.name, d.description, ...(d.ingredients || []).map((ing) => ing.name)].some((text) =>
        (text || '').toLowerCase().includes(search.trim().toLowerCase())
      );

      // 3. Cuisines (dish must match at least one selected cuisine if any selected)
      const dishCuisines = Array.isArray(d.cuisineTags)
        ? d.cuisineTags
        : d.cuisine
        ? [d.cuisine]
        : [];
      const matchCuisine =
        selectedCuisines.length === 0 ||
        selectedCuisines.some((c) =>
          dishCuisines.map((dc) => dc.toLowerCase()).includes(c.toLowerCase())
        );

      // 4. Dietary (dish must match all selected dietary tags)
      const dishDietary = Array.isArray(d.dietaryTags)
        ? d.dietaryTags
        : d.dietary
        ? [d.dietary]
        : [];
      const matchDietary =
        selectedDietary.length === 0 ||
        selectedDietary.every((dt) =>
          dishDietary.map((dd) => dd.toLowerCase()).includes(dt.toLowerCase())
        );

      // 5. Spice Level (none, mild, spicy)
      const dishSpice = (d.spiceLevel || 'none').toLowerCase();
      let matchSpice = true;
      if (selectedSpice === 'none') {
        matchSpice = dishSpice === 'none';
      } else if (selectedSpice === 'mild') {
        matchSpice = dishSpice === 'mild';
      } else if (selectedSpice === 'spicy') {
        matchSpice = dishSpice === 'spicy';
      }

      // 6. Kids age groups (only offered on the Kids tab; untagged Kids dishes show under All Ages only)
      const matchKidsAge = activeCategory !== 'kids' || matchesAgeFilter(d, selectedAges);

      // 7. Allergens to Exclude
      const matchAllergens = !(d.allergens || []).some((a) => excludedAllergens.some((ea) => allergensMatch(ea, a)));

      return (
        matchCat &&
        matchSearch &&
        matchCuisine &&
        matchDietary &&
        matchSpice &&
        matchKidsAge &&
        matchAllergens
      );
    })
    .sort((a, b) => {
      if (sortBy === 'name') {
        return a.name.localeCompare(b.name);
      }
      return new Date(b.createdAt || 0) - new Date(a.createdAt || 0);
    });

  return (
    <div className="user-page-container">
      {/* Header Title */}
      <div className="user-title-row">
        <div>
          <h1 className="user-page-title">
            Explore Our Menu
          </h1>
          <p className="user-page-subtitle">
            Discover a variety of dishes to suit your family’s tastes and preferences.
            <span style={{ display: 'block', marginTop: '4px', fontSize: '0.92em', opacity: 0.85 }}>
              Choose up to 7 dishes per menu, including up to 2 marked “Extra Prep Time”.
            </span>
          </p>
        </div>
      </div>

      {/* Category Quick Filter Tabs */}
      <div
        style={{
          display: 'flex',
          gap: '8px',
          alignItems: 'center',
          overflowX: 'auto',
          paddingBottom: '4px',
          marginBottom: '12px',
          WebkitOverflowScrolling: 'touch',
        }}
      >
        {[
          { key: 'all', label: 'All Dishes' },
          { key: 'main', label: 'Main' },
          { key: 'side', label: 'Side' },
          { key: 'soup', label: 'Soup' },
          { key: 'dessert', label: 'Dessert' },
          { key: 'kids', label: 'Kids' },
        ].map((tab) => {
          const isActive = activeCategory === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveCategory(tab.key)}
              style={{
                padding: '6px 14px',
                borderRadius: '999px',
                border: isActive ? '1px solid #2e3b12' : '1px solid #ece7de',
                backgroundColor: isActive ? '#2e3b12' : '#ffffff',
                color: isActive ? '#ffffff' : '#595043',
                fontSize: '0.76rem',
                fontWeight: isActive ? 600 : 500,
                cursor: 'pointer',
                whiteSpace: 'nowrap',
                transition: 'all 0.15s ease',
              }}
            >
              {tab.label}
            </button>
          );
        })}

        {activeCategory === 'kids' && <AgeFilterChips value={selectedAges} onChange={setSelectedAges} />}
      </div>

      {/* Main Unified Filter Bar (Sleek, No Shadows, Drawer-Powered) */}
      <div
        style={{
          backgroundColor: '#ffffff',
          borderRadius: '8px',
          border: '1px solid var(--color-border, #ece7de)',
          padding: '10px 14px',
          marginBottom: '14px',
          display: 'flex',
          gap: '8px',
          alignItems: 'center',
          flexWrap: 'wrap',
          boxShadow: 'none',
        }}
      >
          {/* Search Input Box */}
          <div
            style={{
              flex: '1 1 240px',
              minWidth: '200px',
              backgroundColor: '#fbf9f5',
              border: '1px solid #ece7de',
              borderRadius: '4px',
              display: 'flex',
              alignItems: 'center',
              padding: '0 10px',
              gap: '8px',
              height: '32px',
              boxShadow: 'none',
            }}
          >
            <SearchIcon size={13} color="#8c857b" />
            <input
              type="text"
              placeholder="Search dishes, ingredients, or flavours..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{
                border: 'none',
                background: 'transparent',
                outline: 'none',
                fontSize: '0.76rem',
                color: '#1a1814',
                width: '100%',
                boxShadow: 'none',
              }}
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#8c857b',
                  cursor: 'pointer',
                  fontSize: '0.85rem',
                  padding: 0,
                  boxShadow: 'none',
                }}
              >
                &times;
              </button>
            )}
          </div>

          {/* Right-Side Filters Drawer Trigger Button */}
          <button
            type="button"
            onClick={() => setIsDrawerOpen(true)}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '7px',
              height: '32px',
              padding: '0 12px',
              borderRadius: '4px',
              border: activeDrawerFilterCount > 0 ? '1px solid #2e3b12' : '1px solid #ece7de',
              backgroundColor: activeDrawerFilterCount > 0 ? '#f1f6ec' : '#fbf9f5',
              color: activeDrawerFilterCount > 0 ? '#2e3b12' : '#594f42',
              fontSize: '0.74rem',
              fontWeight: 600,
              cursor: 'pointer',
              boxShadow: 'none',
              transition: 'all 0.12s ease',
            }}
          >
            <SlidersHorizontal size={13} />
            <span>Filters</span>
            {activeDrawerFilterCount > 0 && (
              <span
                style={{
                  backgroundColor: '#2e3b12',
                  color: '#ffffff',
                  borderRadius: '999px',
                  padding: '1px 6px',
                  fontSize: '0.66rem',
                  fontWeight: 700,
                }}
              >
                {activeDrawerFilterCount}
              </span>
            )}
          </button>

          {/* Sort By Dropdown */}
          <div style={{ width: '150px' }}>
            <CustomSelect
              size="sm"
              value={sortBy}
              onChange={setSortBy}
              options={[
                { value: 'newest', label: 'Newest Additions' },
                { value: 'name', label: 'Alphabetical (A-Z)' },
              ]}
              triggerStyle={{
                backgroundColor: '#fbf9f5',
                border: '1px solid #ece7de',
                borderRadius: '4px',
                height: '32px',
                fontSize: '0.74rem',
                boxShadow: 'none',
              }}
              menuStyle={{
                boxShadow: '0 4px 14px rgba(0,0,0,0.08)',
                borderRadius: '4px',
              }}
            />
          </div>

          {/* View Mode (Grid / List) */}
          <div
            className="catalogue-view-mode-toggle"
            style={{
              display: 'flex',
              backgroundColor: '#fbf9f5',
              border: '1px solid #ece7de',
              borderRadius: '4px',
              overflow: 'hidden',
              height: '32px',
              boxShadow: 'none',
            }}
          >
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              style={{
                padding: '0 10px',
                border: 'none',
                backgroundColor: viewMode === 'grid' ? '#2e3b12' : 'transparent',
                color: viewMode === 'grid' ? '#ffffff' : '#6b665c',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: 'none',
              }}
              title="Grid View"
            >
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <rect x="3" y="3" width="7" height="7"></rect>
                <rect x="14" y="3" width="7" height="7"></rect>
                <rect x="14" y="14" width="7" height="7"></rect>
                <rect x="3" y="14" width="7" height="7"></rect>
              </svg>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              style={{
                padding: '0 10px',
                border: 'none',
                backgroundColor: viewMode === 'list' ? '#2e3b12' : 'transparent',
                color: viewMode === 'list' ? '#ffffff' : '#6b665c',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: 'none',
              }}
              title="List View"
            >
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <line x1="8" y1="6" x2="21" y2="6"></line>
                <line x1="8" y1="12" x2="21" y2="12"></line>
                <line x1="8" y1="18" x2="21" y2="18"></line>
                <line x1="3" y1="6" x2="3.01" y2="6"></line>
                <line x1="3" y1="12" x2="3.01" y2="12"></line>
                <line x1="3" y1="18" x2="3.01" y2="18"></line>
              </svg>
            </button>
          </div>
        </div>

      {/* Active Filter Chips Ribbon (Quick dismiss) */}
      {activeDrawerFilterCount > 0 && (
        <div
          style={{
            display: 'flex',
            gap: '6px',
            flexWrap: 'wrap',
            alignItems: 'center',
            marginBottom: '12px',
            padding: '2px 2px',
          }}
        >
          <span style={{ fontSize: '0.70rem', color: '#716c62', fontWeight: 600 }}>Active Filters:</span>

          {/* Category chip */}
          {activeCategory !== 'all' && (
            <button
              type="button"
              onClick={() => setActiveCategory('all')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                padding: '2px 7px',
                borderRadius: '4px',
                backgroundColor: '#f5eee3',
                color: '#2e3b12',
                border: '1px solid #dcd3c3',
                fontSize: '0.68rem',
                fontWeight: 600,
                cursor: 'pointer',
                boxShadow: 'none',
              }}
            >
              <span>Category: {getActiveCategoryLabel()}</span>
              <X size={10} />
            </button>
          )}

          {/* Dietary chips */}
          {selectedDietary.map((dt) => (
            <button
              key={dt}
              type="button"
              onClick={() => toggleDietaryFilter(dt)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                padding: '2px 7px',
                borderRadius: '4px',
                backgroundColor: '#ecfdf5',
                color: '#065f46',
                border: '1px solid #a7f3d0',
                fontSize: '0.68rem',
                fontWeight: 600,
                cursor: 'pointer',
                boxShadow: 'none',
              }}
            >
              <span>{dt}</span>
              <X size={10} />
            </button>
          ))}

          {/* Cuisine chips */}
          {selectedCuisines.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => toggleCuisineFilter(c)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                padding: '2px 7px',
                borderRadius: '4px',
                backgroundColor: '#eff6ff',
                color: '#1d4ed8',
                border: '1px solid #bfdbfe',
                fontSize: '0.68rem',
                fontWeight: 600,
                cursor: 'pointer',
                boxShadow: 'none',
              }}
            >
              <span>{c}</span>
              <X size={10} />
            </button>
          ))}

          {/* Spice chip */}
          {selectedSpice !== 'all' && (
            <button
              type="button"
              onClick={() => setSelectedSpice('all')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                padding: '2px 7px',
                borderRadius: '4px',
                backgroundColor: '#fffbeb',
                color: '#92400e',
                border: '1px solid #fde68a',
                fontSize: '0.68rem',
                fontWeight: 600,
                cursor: 'pointer',
                boxShadow: 'none',
                textTransform: 'capitalize',
              }}
            >
              <span>Spice: {selectedSpice}</span>
              <X size={10} />
            </button>
          )}

          {/* Kids age chip */}
          {activeCategory === 'kids' && selectedAges.length > 0 && (
            <button
              type="button"
              onClick={() => setSelectedAges([])}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                padding: '2px 7px',
                borderRadius: '4px',
                backgroundColor: '#ecfdf5',
                color: '#065f46',
                border: '1px solid #a7f3d0',
                fontSize: '0.68rem',
                fontWeight: 600,
                cursor: 'pointer',
                boxShadow: 'none',
              }}
            >
              <span>{ageLabel({ ageGroups: selectedAges })}</span>
              <X size={10} />
            </button>
          )}

          {/* Excluded allergens chip */}
          {excludedAllergens.map((alg) => (
            <button
              key={alg}
              type="button"
              onClick={() => toggleExcludedAllergen(alg)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                padding: '2px 7px',
                borderRadius: '4px',
                backgroundColor: '#fee2e2',
                color: '#b91c1c',
                border: '1px solid #fca5a5',
                fontSize: '0.68rem',
                fontWeight: 600,
                cursor: 'pointer',
                boxShadow: 'none',
              }}
            >
              <span>No {alg}</span>
              <X size={10} />
            </button>
          ))}

          {/* Clear all link */}
          <button
            type="button"
            onClick={resetAllFilters}
            style={{
              background: 'none',
              border: 'none',
              fontSize: '0.70rem',
              color: '#b91c1c',
              cursor: 'pointer',
              textDecoration: 'underline',
              fontWeight: 600,
              padding: '2px 4px',
            }}
          >
            Reset all
          </button>
        </div>
      )}

      {/* Result Count Status */}
      <div style={{ marginBottom: '12px', fontSize: '0.74rem', color: '#716c62', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span>
          Showing <strong>{filteredDishes.length}</strong> {filteredDishes.length === 1 ? 'dish' : 'dishes'}
          {activeDrawerFilterCount > 0 ? ' (filtered)' : ''}
        </span>
      </div>

      {/* Dishes Grid, Skeleton or Empty State */}
      {loading ? (
        <DishCatalogueSkeleton count={8} viewMode={viewMode} />
      ) : filteredDishes.length === 0 ? (
        <div
          style={{
            backgroundColor: '#ffffff',
            borderRadius: '8px',
            border: '1px solid var(--color-border, #ece7de)',
            padding: '36px 20px',
            textAlign: 'center',
            boxShadow: 'none',
          }}
        >
          <p style={{ fontSize: '0.78rem', color: 'var(--color-text-muted, #716c62)', marginBottom: '16px' }}>
            {dishes.length === 0
              ? 'No dishes have been added to the catalogue yet.'
              : 'No matching dishes found. Try a different search or adjust your filters.'}
          </p>
          {dishes.length > 0 && (
            <button
              type="button"
              onClick={resetAllFilters}
              style={{
                padding: '6px 16px',
                borderRadius: '4px',
                backgroundColor: '#2e3b12',
                color: '#ffffff',
                border: 'none',
                fontSize: '0.76rem',
                fontWeight: 600,
                cursor: 'pointer',
                boxShadow: 'none',
              }}
            >
              Reset All Filters
            </button>
          )}
        </div>
      ) : (
        <div
          className={viewMode === 'grid' ? 'user-dish-grid' : ''}
          style={{
            display: 'grid',
            gridTemplateColumns: viewMode === 'grid' ? undefined : '1fr',
            gap: '16px',
          }}
        >
          {filteredDishes.map((dish) => (
            <DishCard
              key={dish._id}
              dish={dish}
              list={viewMode === 'list'}
              isFav={favourites.has(dish._id)}
              favAnimating={animatingFavId === dish._id}
              onToggleFav={() => toggleFav(dish._id)}
              inCart={isSelectedInCart(dish._id)}
              onSelect={() => addToCart(dish)}
            />
          ))}
        </div>
      )}

      {/* Right-Side Filters Drawer Component */}
      <DishFilterDrawer
        isOpen={isDrawerOpen}
        onClose={handleCloseDrawer}
        dishes={dishes}
        categories={categories}
        activeCategory={activeCategory}
        onSelectCategory={setActiveCategory}
        selectedDietary={selectedDietary}
        onToggleDietary={toggleDietaryFilter}
        selectedCuisines={selectedCuisines}
        onToggleCuisine={toggleCuisineFilter}
        selectedSpice={selectedSpice}
        onChangeSpice={setSelectedSpice}
        excludedAllergens={excludedAllergens}
        onToggleExcludedAllergen={toggleExcludedAllergen}
        onResetAll={resetAllFilters}
        matchingCount={filteredDishes.length}
      />
    </div>
  );
}
