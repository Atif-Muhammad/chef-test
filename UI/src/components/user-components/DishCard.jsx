import React from 'react';
import { Link } from 'react-router-dom';
import { HeartIcon } from '../shared/Icons';
import { ageLabel, AGE_BADGE_STYLE } from '../../utils/ageGroups';

// Helper to render tags with +N overflow when category tags > 4
function renderTagsWithOverflow(tags, type = 'dietary') {
  if (!tags || tags.length === 0) return null;
  const isDietary = type === 'dietary';
  const visible = tags.slice(0, 4);
  const extraCount = tags.length - 4;

  const badgeStyle = isDietary
    ? { backgroundColor: '#ecfdf5', color: '#065f46', border: '1px solid #d1fae5' }
    : { backgroundColor: '#eff6ff', color: '#1d4ed8', border: '1px solid #dbeafe' };

  const extraBadgeStyle = isDietary
    ? { backgroundColor: '#e2f5ec', color: '#065f46', border: '1px solid #a7f3d0' }
    : { backgroundColor: '#dbeafe', color: '#1e40af', border: '1px solid #bfdbfe' };

  return (
    <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap', alignItems: 'center' }}>
      {visible.map((tag, idx) => (
        <span
          key={idx}
          style={{
            fontSize: '0.66rem',
            padding: '2px 6px',
            borderRadius: '4px',
            fontWeight: 500,
            display: 'inline-flex',
            alignItems: 'center',
            ...badgeStyle,
          }}
        >
          {tag}
        </span>
      ))}
      {extraCount > 0 && (
        <span
          title={tags.slice(4).join(', ')}
          style={{
            fontSize: '0.66rem',
            padding: '2px 6px',
            borderRadius: '4px',
            fontWeight: 700,
            cursor: 'default',
            ...extraBadgeStyle,
          }}
        >
          +{extraCount}
        </span>
      )}
    </div>
  );
}

/** One dish in the catalogue or on the Favourites page. */
export default function DishCard({ dish, list = false, isFav, favAnimating = false, onToggleFav, inCart, onSelect }) {
  const dishCuisines = Array.isArray(dish.cuisineTags) ? dish.cuisineTags : dish.cuisine ? [dish.cuisine] : [];
  const dishDietary = Array.isArray(dish.dietaryTags) ? dish.dietaryTags : dish.dietary ? [dish.dietary] : [];

  return (
    <div
      className={list ? 'user-dish-card-list-mode' : ''}
      style={{
        backgroundColor: '#ffffff',
        borderRadius: '8px',
        border: '1px solid var(--color-border, #ece7de)',
        overflow: 'hidden',
        display: 'flex',
        flexDirection: !list ? 'column' : undefined,
        boxShadow: 'none',
        transition: 'border-color 0.15s ease',
        height: !list ? '100%' : 'auto',
      }}
    >
      {/* Thumbnail Container */}
      <div
        className="dish-thumb"
        style={{
          height: !list ? '160px' : '140px',
          width: !list ? '100%' : '180px',
          position: 'relative',
          backgroundColor: '#f5eee3',
          flexShrink: 0,
          overflow: 'hidden',
        }}
      >
        <img
          src={dish.photoUrl || '/assets/dish-placeholder.svg'}
          alt={dish.name}
          style={{ width: '100%', height: '100%', objectFit: 'cover' }}
          onError={(e) => {
            e.target.src = '/assets/dish-placeholder.svg';
          }}
        />

        {/* Personal Favourite Heart */}
        <button
          type="button"
          onClick={onToggleFav}
          title={isFav ? 'Remove from favourites' : 'Save to favourites'}
          style={{
            position: 'absolute',
            top: '8px',
            right: '8px',
            width: '28px',
            height: '28px',
            borderRadius: '50%',
            backgroundColor: isFav ? 'rgba(255, 255, 255, 0.98)' : 'rgba(255, 255, 255, 0.92)',
            border: `1px solid ${isFav ? '#fca5a5' : '#ece7de'}`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            color: isFav ? '#dc2626' : '#9ca3af',
            boxShadow: 'none',
            transition: 'transform 0.15s cubic-bezier(0.175, 0.885, 0.32, 1.275), border-color 0.2s ease',
            transform: favAnimating ? 'scale(1.2)' : 'scale(1)',
          }}
        >
          <HeartIcon
            filled={isFav}
            animating={favAnimating}
            size={15}
            color="#dc2626"
          />
        </button>

        {/* Time-Intensive Badge overlay */}
        {dish.isTimeIntensive && (
          <span
            style={{
              position: 'absolute',
              bottom: '8px',
              left: '8px',
              backgroundColor: 'rgba(180, 83, 9, 0.94)',
              color: '#ffffff',
              fontSize: '0.67rem',
              fontWeight: 600,
              padding: '2px 7px',
              borderRadius: '3px',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px',
              boxShadow: 'none',
            }}
          >
            Extra Prep Time
          </span>
        )}
        {dish.isBatch && (
          <span
            style={{
              position: 'absolute',
              bottom: '8px',
              right: '8px',
              backgroundColor: 'rgba(46, 59, 18, 0.94)',
              color: '#ffffff',
              fontSize: '0.67rem',
              fontWeight: 600,
              padding: '2px 7px',
              borderRadius: '3px',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px',
              boxShadow: 'none',
            }}
          >
            1 Batch{dish.batchYield && ` (${dish.batchYield})`}
          </span>
        )}
      </div>

      {/* Card Body */}
      <div
        style={{
          padding: '14px 16px',
          display: 'flex',
          flexDirection: 'column',
          flex: 1,
          minWidth: 0,
        }}
      >
        {/* Meta Badges Row */}
        <div style={{ display: 'flex', gap: '5px', flexWrap: 'wrap', alignItems: 'center', marginBottom: '8px' }}>
          <span
            style={{
              fontSize: '0.68rem',
              padding: '2px 7px',
              borderRadius: '3px',
              backgroundColor: '#f5eee3',
              color: '#594f42',
              fontWeight: 600,
            }}
          >
            {dish.type === 'kids' || dish.category === 'kids'
              ? 'Kids'
              : dish.type === 'dessert' || dish.category === 'dessert'
              ? 'Dessert'
              : dish.type === 'soup' || dish.category === 'soup'
              ? 'Soup'
              : dish.type === 'side' || dish.category === 'side' || dish.type === 'starter'
              ? 'Side'
              : 'Main'}
          </span>


          {ageLabel(dish) && <span style={{ ...AGE_BADGE_STYLE, fontSize: '0.68rem', padding: '2px 7px' }}>{ageLabel(dish)}</span>}

          {/* Admin-matched Spice Level Icon Badge */}
          {dish.spiceLevel && dish.spiceLevel !== 'none' && (
            <span
              style={{
                fontSize: '0.68rem',
                padding: '2px 7px',
                borderRadius: '3px',
                backgroundColor: dish.spiceLevel === 'spicy' ? '#fee2e2' : '#fef3c7',
                color: dish.spiceLevel === 'spicy' ? '#b91c1c' : '#92400e',
                fontWeight: 600,
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
              }}
            >
              <img
                src={dish.spiceLevel === 'spicy' ? '/assets/spice-spicy.png' : '/assets/spice-mild.png'}
                alt={dish.spiceLevel}
                style={{ width: '12px', height: '12px', objectFit: 'contain' }}
              />
              <span style={{ textTransform: 'capitalize' }}>{dish.spiceLevel}</span>
            </span>
          )}
        </div>

        {/* Dish Name */}
        <h3
          style={{
            fontSize: '0.96rem',
            color: '#1a1814',
            margin: '0 0 6px',
            fontWeight: 700,
            lineHeight: 1.3,
            fontFamily: 'var(--font-heading)',
          }}
        >
          <Link
            to={`/dishes/${dish._id}`}
            style={{
              color: 'inherit',
              textDecoration: 'none',
              display: '-webkit-box',
              WebkitLineClamp: 1,
              WebkitBoxOrient: 'vertical',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {dish.name}
          </Link>
        </h3>

        {/* Dietary & Cuisine Tags with +N overflow when > 4 for each category */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', marginBottom: '8px' }}>
          {renderTagsWithOverflow(dishDietary, 'dietary')}
          {renderTagsWithOverflow(dishCuisines, 'cuisine')}
        </div>

        {/* Dish Description with Strict 2-Line Height Clamp */}
        <p
          style={{
            fontSize: '0.78rem',
            color: '#716c62',
            lineHeight: 1.45,
            margin: '0 0 10px',
            display: '-webkit-box',
            WebkitLineClamp: 2,
            WebkitBoxOrient: 'vertical',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            height: '2.9em',
          }}
          title={dish.description}
        >
          {dish.description || 'Freshly prepared by Chef Missy.'}
        </p>

        {/* Action Footer */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginTop: 'auto',
            paddingTop: '10px',
            borderTop: '1px solid #f6f3ed',
          }}
        >
          <Link
            to={`/dishes/${dish._id}`}
            style={{
              fontSize: '0.76rem',
              color: '#2e3b12',
              fontWeight: 600,
              textDecoration: 'none',
            }}
          >
            View Details
          </Link>

          <button
            type="button"
            onClick={onSelect}
            style={{
              backgroundColor: inCart ? '#eef3e9' : '#2e3b12',
              color: inCart ? '#2e3b12' : '#ffffff',
              border: inCart ? '1px solid #2e3b12' : 'none',
              borderRadius: '4px',
              padding: '5px 12px',
              fontSize: '0.76rem',
              fontWeight: 600,
              cursor: 'pointer',
              transition: 'all 0.12s ease',
              boxShadow: 'none',
            }}
          >
            {inCart ? '✓ Selected' : '+ Select'}
          </button>
        </div>
      </div>
    </div>
  );
}
