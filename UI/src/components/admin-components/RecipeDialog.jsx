import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Button from '../shared/Button';
import Dialog from '../shared/Dialog';
import { CategoryBadge, DietaryBadge, AllergenBadge } from '../shared/DataTable';
import { FREEZER_LABELS } from '../../utils/freezer';
import { ageLabel } from '../../utils/ageGroups';
import { BATCH, batchLabel } from '../../utils/shopping';
import { LockIcon, EditIcon, CameraIcon } from '../shared/Icons';

/**
 * Chef Missy's full recipe with amounts for 2 to 6 servings, or 1 to 3 batches of a batch dish.
 * With `visitDish` (a dish of a booking) it starts at the booked servings and uses that booking's own ingredient
 * changes and allergens, the same way the shopping list does (backend shoppingList.service.js).
 */
export default function RecipeDialog({ dish, visitDish = null, bookedServings = 2, onClose }) {
  const navigate = useNavigate();
  const [servings, setServings] = useState(bookedServings); // preview only; the saved recipe stays for 2
  const [previewImage, setPreviewImage] = useState(null);
  const adjusted = visitDish?.adjustedIngredients?.length > 0;
  const ingredients = adjusted
    ? visitDish.adjustedIngredients.filter((i) => !i.exclusion).map((i) => ({ name: i.substitution || i.name, qtyPer2: i.qty, unit: i.unit }))
    : dish.ingredients;
  const isBatch = Boolean((visitDish || dish).isBatch); // a booking keeps what the dish was when it was added
  const allergens = visitDish?.allergens || dish.allergens;

  return (
    <>
      <Dialog
        isOpen
        onClose={onClose}
        title={`Confidential Master Recipe: ${dish.name}`}
        maxWidth="860px"
        cardStyle={{
          borderRadius: '4px',
          backgroundColor: 'var(--color-bg, #fbf9f5)',
          border: '1px solid var(--color-border, #ece7de)',
          padding: '18px 20px',
        }}
        footer={
          <div className="dialog-responsive-footer">
            <span style={{ fontSize: '0.70rem', color: '#9a3412', display: 'flex', alignItems: 'center', gap: '4px' }}>
              <LockIcon size={12} color="#9a3412" /> Admin culinary secret &bull; Never transmitted to client portal
            </span>
            <div className="dialog-footer-actions">
              <Button
                variant="outline"
                size="sm"
                onClick={onClose}
                style={{
                  borderRadius: '4px',
                  boxShadow: 'none',
                  border: '1px solid var(--color-border, #ece7de)',
                  backgroundColor: 'var(--color-bg, #fbf9f5)',
                  height: '32px',
                  fontSize: '0.74rem',
                  padding: '0 14px',
                }}
              >
                Close
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={() => navigate(`/admin/dishes/edit/${dish._id}?step=3`)}
                style={{
                  borderRadius: '4px',
                  boxShadow: 'none',
                  height: '32px',
                  fontSize: '0.74rem',
                  padding: '0 14px',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                }}
              >
                <EditIcon size={12} color="#ffffff" />
                Edit in Dish Form
              </Button>
            </div>
          </div>
        }
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {/* Header Identity Row */}
          <div
            className="dialog-dish-overview"
            style={{
              gap: '14px',
              alignItems: 'flex-start',
              padding: '12px 14px',
              backgroundColor: 'var(--color-bg, #fbf9f5)',
              borderRadius: '4px',
              border: '1px solid var(--color-border, #ece7de)',
            }}
          >
            {/* Thumbnail Gallery */}
            {(() => {
              const dishPhotos =
                Array.isArray(dish.photos) && dish.photos.length > 0
                  ? dish.photos
                  : dish.photoUrl
                  ? [dish.photoUrl]
                  : [];
              const primaryPhoto = dishPhotos[0] || null;

              return (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  <div
                    className="dialog-dish-thumb"
                    onClick={() => primaryPhoto && setPreviewImage(primaryPhoto)}
                    style={{
                      width: '84px',
                      height: '66px',
                      borderRadius: '3px',
                      overflow: 'hidden',
                      cursor: primaryPhoto ? 'pointer' : 'default',
                      border: '1px solid var(--color-border, #ece7de)',
                      backgroundColor: '#f6f3eb',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                    }}
                    title={primaryPhoto ? 'Click to enlarge cover image' : 'No photo'}
                  >
                    {primaryPhoto ? (
                      <img
                        src={primaryPhoto}
                        alt={dish.name}
                        style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                      />
                    ) : (
                      <CameraIcon size={20} color="#a8a29e" />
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
                            width: '26px',
                            height: '20px',
                            borderRadius: '2px',
                            overflow: 'hidden',
                            cursor: 'pointer',
                            border: photo === primaryPhoto ? '1.5px solid var(--color-primary, #2e3b12)' : '1px solid var(--color-border, #ece7de)',
                            backgroundColor: '#f6f3eb',
                          }}
                        >
                          <img
                            src={photo}
                            alt={`${dish.name} photo ${pIdx + 1}`}
                            style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                          />
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })()}

            {/* Title & Metadata Badges */}
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                <h3
                  style={{
                    margin: 0,
                    fontFamily: "'Playfair Display', Georgia, serif",
                    fontSize: '1.05rem',
                    color: 'var(--color-primary, #2e3b12)',
                    fontWeight: 700,
                  }}
                >
                  {dish.name}
                </h3>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '5px', flexWrap: 'wrap', marginTop: '4px' }}>
                <CategoryBadge category={dish.categoryId?.name || dish.course} />
                {dish.type && (
                  <span
                    style={{
                      padding: '1.5px 6px',
                      borderRadius: '3px',
                      fontSize: '0.64rem',
                      fontWeight: 500,
                      backgroundColor: '#f6f3eb',
                      border: '1px solid #ede8df',
                      color: '#57534e',
                      textTransform: 'capitalize',
                    }}
                  >
                    {dish.type} Course
                  </span>
                )}
                <span
                  style={{
                    padding: '1.5px 6px',
                    borderRadius: '3px',
                    fontSize: '0.64rem',
                    fontWeight: 600,
                    backgroundColor: '#fff7ed',
                    border: '1px solid #fed7aa',
                    color: '#9a3412',
                  }}
                >
                  {isBatch ? batchLabel(BATCH, (visitDish || dish).batchYield) : 'Standard Base: 2 Servings'}
                </span>
                {dish.isTimeIntensive && (
                  <span
                    style={{
                      padding: '1.5px 6px',
                      borderRadius: '3px',
                      fontSize: '0.64rem',
                      fontWeight: 600,
                      backgroundColor: '#fef3e2',
                      border: '1px solid #fde68a',
                      color: '#9a5b13',
                    }}
                  >
                    Extra Prep Time
                  </span>
                )}
              </div>

              <p style={{ margin: '6px 0 0', fontSize: '0.73rem', color: 'var(--color-text-muted, #716c62)', lineHeight: 1.4 }}>
                {dish.description || 'Confidential chef master formulation.'}
              </p>
            </div>
          </div>

          {/* Top 2-Column Row: Exact Ingredients (Left) + Storage & Safety (Right) */}
          <div className="admin-split-grid">
            {/* Left Column: Master Ingredients Table */}
            <div
              style={{
                padding: '12px 14px',
                backgroundColor: 'var(--color-bg, #fbf9f5)',
                borderRadius: '4px',
                border: '1px solid var(--color-border, #ece7de)',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                <div
                  style={{
                    fontSize: '0.68rem',
                    fontWeight: 700,
                    color: '#716c62',
                    textTransform: 'uppercase',
                    letterSpacing: '0.04em',
                  }}
                >
                  Exact Ingredients
                </div>
                <div role="group" aria-label={`Preview amounts for ${isBatch ? 'batches' : 'servings'}`} style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <span style={{ fontSize: '0.66rem', color: '#716c62', marginRight: '2px' }}>{isBatch ? 'Batches' : 'Servings'}</span>
                  {(isBatch ? [2, 4, 6] : [2, 3, 4, 5, 6]).map((n) => (
                    <button
                      key={n}
                      type="button"
                      aria-pressed={servings === n}
                      onClick={() => setServings(n)}
                      style={{
                        width: '28px',
                        height: '28px',
                        borderRadius: '4px',
                        border: '1px solid #d6ccbe',
                        backgroundColor: servings === n ? 'var(--color-primary, #2e3b12)' : '#ffffff',
                        color: servings === n ? '#ffffff' : '#4a453e',
                        fontSize: '0.72rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      {isBatch ? n / BATCH : n}
                    </button>
                  ))}
                </div>
              </div>

              {(adjusted || visitDish?.customNotes) && (
                <p style={{ margin: '0 0 8px', fontSize: '0.72rem', color: '#9a3412', lineHeight: 1.4 }}>
                  {adjusted && 'Includes your ingredient changes for this booking. '}
                  {visitDish?.customNotes && <>Note for this booking: {visitDish.customNotes}</>}
                </p>
              )}
              {ingredients && ingredients.length > 0 ? (
                <div
                  style={{
                    borderRadius: '3px',
                    border: '1px solid #ede8df',
                    maxHeight: '200px',
                    overflowY: 'auto',
                    scrollbarWidth: 'thin',
                    scrollbarColor: '#d6ccbe transparent',
                  }}
                >
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.72rem' }}>
                    <thead style={{ position: 'sticky', top: 0, zIndex: 1 }}>
                      <tr style={{ backgroundColor: '#f6f3eb', borderBottom: '1px solid #ede8df' }}>
                        <th style={{ padding: '5px 8px', textAlign: 'left', fontWeight: 600, color: '#4a453e' }}>
                          Ingredient
                        </th>
                        <th style={{ padding: '5px 8px', textAlign: 'right', fontWeight: 600, color: '#4a453e', width: '70px' }}>
                          {isBatch ? batchLabel(servings) : `For ${servings}`}
                        </th>
                        <th style={{ padding: '5px 8px', textAlign: 'left', fontWeight: 600, color: '#4a453e', width: '60px' }}>
                          Unit
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {ingredients.map((ing, idx) => (
                        <tr
                          key={idx}
                          style={{
                            borderBottom: idx < ingredients.length - 1 ? '1px solid #f2ede4' : 'none',
                            backgroundColor: idx % 2 === 0 ? 'transparent' : '#faf8f4',
                          }}
                        >
                          <td style={{ padding: '5px 8px', color: 'var(--color-text, #1e1b16)', fontWeight: 500 }}>
                            {ing.name}
                          </td>
                          <td style={{ padding: '5px 8px', textAlign: 'right', fontWeight: 700, color: 'var(--color-primary, #2e3b12)' }}>
                            {ing.qtyPer2 ? Math.round(((ing.qtyPer2 * servings) / 2) * 100) / 100 : ing.qtyPer2}
                          </td>
                          <td style={{ padding: '5px 8px', color: '#716c62' }}>
                            <code>{ing.unit}</code>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p style={{ margin: 0, fontSize: '0.72rem', color: '#a8a29e', fontStyle: 'italic' }}>
                  No exact ingredient measurements registered.
                </p>
              )}
            </div>

            {/* Right Column: Storage, Shelf Life & Safety Profile */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {/* Storage & Reheating Instructions */}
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
                    marginBottom: '6px',
                  }}
                >
                  Storage, Shelf Life & Reheating
                </div>
                <div className="dialog-grid-2col" style={{ fontSize: '0.70rem' }}>
                  <div>
                    <span style={{ fontWeight: 600, color: '#4a453e', display: 'block' }}>Storage Duration:</span>
                    <span style={{ color: '#716c62' }}>
                      {dish.storageDuration || 'Not set'}
                    </span>
                  </div>
                  <div>
                    <span style={{ fontWeight: 600, color: '#4a453e', display: 'block' }}>Freezer Label:</span>
                    <span style={{ color: '#716c62' }}>
                      {FREEZER_LABELS[dish.freezerLabel] || 'Not checked yet'}
                    </span>
                  </div>
                </div>
                {dish.storageInstructions && (
                  <div style={{ marginTop: '6px', fontSize: '0.70rem' }}>
                    <span style={{ fontWeight: 600, color: '#4a453e', display: 'block' }}>Handling Guidelines:</span>
                    <span style={{ color: '#716c62' }}>{dish.storageInstructions}</span>
                  </div>
                )}
                {dish.reheatingInstructions && (
                  <div style={{ marginTop: '6px', fontSize: '0.70rem' }}>
                    <span style={{ fontWeight: 600, color: '#4a453e', display: 'block' }}>Reheating Technique:</span>
                    <span style={{ color: '#716c62' }}>{dish.reheatingInstructions}</span>
                  </div>
                )}
              </div>

              {/* Safety & Dietary Profile */}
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
                    marginBottom: '6px',
                  }}
                >
                  Safety & Dietary Profile
                </div>
                <div
                  style={{
                    display: 'flex',
                    gap: '4px',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                  }}
                >
                  {allergens && allergens.length > 0 ? (
                    allergens.map((a, i) => (
                      <AllergenBadge key={i} allergen={typeof a === 'string' ? a : a.name || ''} />
                    ))
                  ) : (
                    <AllergenBadge allergen="None" />
                  )}
                  {dish.dietaryTags?.map((t, i) => (
                    <DietaryBadge key={i} tag={t} />
                  ))}
                  {ageLabel(dish) && (
                    <span style={{ fontSize: '0.64rem', padding: '1.5px 6px', borderRadius: '3px', backgroundColor: '#ecfdf5', color: '#047857', border: '1px solid #a7f3d0' }}>
                      {ageLabel(dish)}
                    </span>
                  )}
                  {FREEZER_LABELS[dish.freezerLabel] && (
                    <span style={{ fontSize: '0.64rem', padding: '1.5px 6px', borderRadius: '3px', backgroundColor: '#eff6ff', color: '#1e40af', border: '1px solid #bfdbfe' }}>
                      {FREEZER_LABELS[dish.freezerLabel]}
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Bottom Full-Width Section: Proprietary Recipe Preparation & Cooking Technique */}
          <div
            style={{
              width: '100%',
              padding: '12px 14px',
              backgroundColor: '#fff7ed',
              borderRadius: '4px',
              border: '1px solid #fed7aa',
              boxSizing: 'border-box',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '8px' }}>
              <LockIcon size={14} color="#9a3412" />
              <span
                style={{
                  fontSize: '0.70rem',
                  fontWeight: 700,
                  color: '#9a3412',
                  textTransform: 'uppercase',
                  letterSpacing: '0.04em',
                }}
              >
                Proprietary Recipe Preparation & Cooking Technique (Chef Private Archive)
              </span>
            </div>
            <div
              style={{
                maxHeight: '240px',
                overflowY: 'auto',
                scrollbarWidth: 'thin',
                scrollbarColor: '#fed7aa transparent',
                paddingRight: '6px',
              }}
            >
              <p
                style={{
                  margin: 0,
                  fontSize: '0.76rem',
                  color: '#7c2d12',
                  lineHeight: 1.55,
                  whiteSpace: 'pre-wrap',
                  wordBreak: 'break-word',
                  fontFamily: 'inherit',
                }}
              >
                {dish.cookingInstructions || 'No private cooking instructions specified for this master dish.'}
              </p>
            </div>
          </div>
        </div>
      </Dialog>

      {/* Photo Lightbox Preview */}
      {previewImage && (
        <Dialog
          isOpen={Boolean(previewImage)}
          onClose={() => setPreviewImage(null)}
          title="Dish Photo Preview"
          maxWidth="580px"
          cardStyle={{
            padding: '12px',
            backgroundColor: '#1c1917',
            border: '1px solid #292524',
          }}
          footer={
            <div style={{ display: 'flex', justifyContent: 'flex-end', width: '100%' }}>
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
              alt="Enlarged dish view"
              style={{
                maxWidth: '100%',
                maxHeight: '65vh',
                objectFit: 'contain',
                borderRadius: '4px',
              }}
            />
          </div>
        </Dialog>
      )}
    </>
  );
}
