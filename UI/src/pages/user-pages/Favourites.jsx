import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import api from '../../config/shared/api';
import { useAuth } from '../../context/AuthContext';
import DishCard from '../../components/user-components/DishCard';
import Loader from '../../components/shared/Loader';
import { HeartIcon } from '../../components/shared/Icons';

export default function Favourites() {
  const { cart, addToCart } = useAuth();
  const [activeTab, setActiveTab] = useState('all');
  const [dishToRemove, setDishToRemove] = useState(null);

  const queryClient = useQueryClient();
  const favouritesQuery = useQuery({ queryKey: ['/favourites'] });
  const favourites = favouritesQuery.data?.favourites || [];
  const loading = favouritesQuery.isLoading;

  // Optimistic removal: drop from cache first, then resync with the server
  const removeMutation = useMutation({
    mutationFn: (id) => api.delete(`/favourites/${id}`),
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey: ['/favourites'] });
      queryClient.setQueryData(['/favourites'], (old) =>
        old ? { ...old, favourites: (old.favourites || []).filter((f) => f._id !== id) } : old
      );
    },
    onError: (err) => console.error('Failed to remove favourite', err),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['/favourites'] }),
  });
  const removeFav = (id) => removeMutation.mutate(id);

  const getDishCategory = (f) => {
    const raw = (f.type || f.category || (f.categoryId && typeof f.categoryId === 'object' ? f.categoryId.slug || f.categoryId.name : f.categoryId) || 'main').toString().toLowerCase();
    if (raw.includes('kid')) return 'kids';
    if (raw.includes('soup')) return 'soup';
    if (raw.includes('dessert') || raw.includes('sweet')) return 'dessert';
    if (raw.includes('side') || raw.includes('starter') || raw.includes('appetizer') || raw.includes('salad')) return 'side';
    return 'main';
  };

  // Dynamically compute tabs from real favourites list
  const tabCounts = favourites.reduce(
    (acc, f) => {
      acc.all++;
      const cat = getDishCategory(f);
      acc[cat] = (acc[cat] || 0) + 1;
      return acc;
    },
    { all: 0, main: 0, side: 0, soup: 0, dessert: 0, kids: 0 }
  );

  const filterTabs = [
    { id: 'all', label: `All (${tabCounts.all})` },
    ...(tabCounts.main ? [{ id: 'main', label: `Main (${tabCounts.main})` }] : []),
    ...(tabCounts.side ? [{ id: 'side', label: `Side (${tabCounts.side})` }] : []),
    ...(tabCounts.soup ? [{ id: 'soup', label: `Soup (${tabCounts.soup})` }] : []),
    ...(tabCounts.dessert ? [{ id: 'dessert', label: `Dessert (${tabCounts.dessert})` }] : []),
    ...(tabCounts.kids ? [{ id: 'kids', label: `Kids (${tabCounts.kids})` }] : []),
  ];

  // If the last dish of the selected category was removed, fall back to All instead of showing a blank list
  const effectiveTab = activeTab !== 'all' && !tabCounts[activeTab] ? 'all' : activeTab;
  const filtered = favourites.filter((f) => {
    if (effectiveTab === 'all') return true;
    return getDishCategory(f) === effectiveTab;
  });

  if (loading) return <Loader message="Loading favourite dishes..." />;

  return (
    <div className="user-page-container">
      {/* Title Bar */}
      <div className="user-title-row">
        <div>
          <h1 className="user-page-title">
            My Favourites
          </h1>
          <p className="user-page-subtitle">
            Save the dishes you love and easily add them to your next menu.
          </p>
        </div>
      </div>

      {favourites.length === 0 ? (
        <div
          style={{
            backgroundColor: '#ffffff',
            borderRadius: '4px',
            border: '1px solid var(--color-border, #ece7de)',
            padding: '40px 20px',
            textAlign: 'center',
            boxShadow: 'none',
          }}
        >
          <div style={{ marginBottom: '12px' }}>
            <HeartIcon filled={false} size={38} color="#d1d5db" />
          </div>
          <h3 style={{ fontSize: '1.05rem', color: '#1a1814', marginBottom: '6px', fontWeight: 600 }}>
            No Favourites Saved Yet
          </h3>
          <p style={{ fontSize: '0.78rem', color: 'var(--color-text-muted, #716c62)', maxWidth: '420px', margin: '0 auto 16px', lineHeight: 1.4 }}>
            Tap the heart on any dish to save it here, ready for your next menu.
          </p>
          <Link to="/catalogue">
            <button
              type="button"
              style={{
                padding: '8px 18px',
                borderRadius: '4px',
                backgroundColor: 'var(--color-primary, #2e3b12)',
                color: '#ffffff',
                border: 'none',
                fontSize: '0.78rem',
                fontWeight: 600,
                cursor: 'pointer',
                boxShadow: 'none',
              }}
            >
              Explore Menu Dishes &rarr;
            </button>
          </Link>
        </div>
      ) : (
        <>
          {/* Filter Tabs */}
          {filterTabs.length > 1 && (
            <div style={{ display: 'flex', gap: '6px', overflowX: 'auto', marginBottom: '14px', paddingBottom: '2px' }}>
              {filterTabs.map((tab) => {
                const active = effectiveTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    style={{
                      padding: '4px 12px',
                      borderRadius: '4px',
                      border: `1px solid ${active ? 'var(--color-primary, #2e3b12)' : 'var(--color-border, #ece7de)'}`,
                      backgroundColor: active ? 'var(--color-primary, #2e3b12)' : '#ffffff',
                      color: active ? '#ffffff' : '#1e1b16',
                      fontSize: '0.72rem',
                      fontWeight: active ? 600 : 500,
                      cursor: 'pointer',
                      whiteSpace: 'nowrap',
                      boxShadow: 'none',
                    }}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          )}

          {/* Dish Cards Grid */}
          <div className="user-dish-grid">
            {filtered.map((dish) => (
              <DishCard
                key={dish._id}
                dish={dish}
                isFav
                onToggleFav={() => setDishToRemove(dish)}
                inCart={cart.dishes.some((d) => d._id === dish._id)}
                onSelect={() => addToCart(dish)}
              />
            ))}
          </div>
        </>
      )}

      {/* Remove Confirmation Dialog Modal */}
      {dishToRemove &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            style={{
              position: 'fixed',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              backgroundColor: 'rgba(0, 0, 0, 0.45)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              zIndex: 9999,
              padding: '16px',
            }}
            onClick={() => setDishToRemove(null)}
          >
            <div
              style={{
                backgroundColor: '#ffffff',
                borderRadius: '4px',
                border: '1px solid var(--color-border, #ece7de)',
                maxWidth: '400px',
                width: '100%',
                padding: '20px 22px',
                boxShadow: 'none',
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '10px' }}>
                <div
                  style={{
                    width: '32px',
                    height: '32px',
                    borderRadius: '50%',
                    backgroundColor: '#fef2f2',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  <HeartIcon filled={true} size={16} color="#dc2626" />
                </div>
                <h3 style={{ margin: 0, fontSize: '0.98rem', color: '#1a1814', fontWeight: 700 }}>
                  Remove from Favourites?
                </h3>
              </div>

              <p style={{ fontSize: '0.76rem', color: '#57534e', margin: '0 0 18px', lineHeight: 1.45 }}>
                Are you sure you want to remove <strong>{dishToRemove.name}</strong> from your saved favourites?
              </p>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                <button
                  type="button"
                  onClick={() => setDishToRemove(null)}
                  style={{
                    padding: '6px 14px',
                    borderRadius: '4px',
                    border: '1px solid #dcd5ca',
                    backgroundColor: '#ffffff',
                    fontSize: '0.74rem',
                    fontWeight: 600,
                    color: '#4a463e',
                    cursor: 'pointer',
                    boxShadow: 'none',
                  }}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    removeFav(dishToRemove._id);
                    setDishToRemove(null);
                  }}
                  style={{
                    padding: '6px 14px',
                    borderRadius: '4px',
                    border: 'none',
                    backgroundColor: '#dc2626',
                    fontSize: '0.74rem',
                    fontWeight: 600,
                    color: '#ffffff',
                    cursor: 'pointer',
                    boxShadow: 'none',
                  }}
                >
                  Remove
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
