import React from 'react';
import IngredientsEditor from './IngredientsEditor';
import ToggleSwitch from '../../shared/ToggleSwitch';
import FormInput from '../../shared/FormInput';
import { LockIcon } from '../../shared/Icons';

/**
 * DishRecipeStep (Step 3)
 * Secret master recipe ingredients, private cooking instructions & publication settings.
 */
export default function DishRecipeStep({
  formData,
  ingredients = [],
  masterIngredients = [],
  onFieldChange,
  onIngredientsChange,
  onAddIngredient,
  onRemoveIngredient,
  disabled = false,
  errors = {},
}) {
  return (
    <div className="dish-step-recipe">
      <ToggleSwitch
        id="isBatch"
        label="Made as 1 batch"
        description="For a loaf, cake or tray. Clients see 1 Batch instead of servings, and the amounts below are for one batch."
        checked={Boolean(formData.isBatch)}
        onChange={(val) => onFieldChange('isBatch', val)}
        disabled={disabled}
        style={{ marginBottom: '12px' }}
      />
      {formData.isBatch && (
        <FormInput
          label="What does 1 batch make?"
          id="batchYield"
          value={formData.batchYield || ''}
          onChange={(e) => onFieldChange('batchYield', e.target.value)}
          placeholder="e.g. 9 muffins or 1 whole cake"
          helperText="Clients see it beside the label, like 1 Batch (9 muffins)."
          maxLength={40}
          disabled={disabled}
          optional
        />
      )}

      {/* Master Ingredients Editor */}
      <IngredientsEditor
        ingredients={ingredients}
        masterIngredients={masterIngredients}
        onChange={onIngredientsChange}
        onAddRow={onAddIngredient}
        onRemoveRow={onRemoveIngredient}
        disabled={disabled}
        error={errors.ingredients}
        isBatch={Boolean(formData.isBatch)}
      />

      {/* Secret Admin-Only Cooking Instructions */}
      <div
        className="dish-secret-instructions-card"
        style={{
          padding: '12px 14px',
          backgroundColor: '#fff7ed',
          border: '1px solid #fed7aa',
          borderRadius: '4px',
          boxShadow: 'none',
          marginBottom: 'var(--spacing-md, 14px)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '3px' }}>
          <LockIcon size={16} color="#9a3412" />
          <label
            style={{
              fontWeight: 700,
              fontSize: '0.78rem',
              color: '#9a3412',
            }}
          >
            Private Chef Cooking Instructions (Admin Only &bull; Never Sent to Clients){' '}
            <span style={{ color: '#9a3412', fontSize: '0.68rem', fontWeight: 400 }}>(opt)</span>
          </label>
        </div>
        <p style={{ fontSize: '0.68rem', color: '#9a3412', margin: '0 0 8px', lineHeight: 1.35 }}>
          Your confidential culinary secrets: precise sous-vide water bath temperatures, emulsion techniques, reduction timing, and presentation notes.
        </p>
        <textarea
          className="dish-secret-instructions-textarea"
          rows={4}
          value={formData.cookingInstructions || ''}
          onChange={(e) => onFieldChange('cookingInstructions', e.target.value)}
          placeholder="e.g. Sear on high carbon steel for 2 mins per side at 220°C. Deglaze with yuzu sake reduction. Rest for 5 mins before slicing..."
          disabled={disabled}
          style={{
            width: '100%',
            padding: '8px 10px',
            borderRadius: '4px',
            border: '1px solid #fdba74',
            fontSize: '0.78rem',
            fontFamily: 'var(--font-family-stack)',
            color: 'var(--color-text)',
            backgroundColor: 'var(--color-bg, #fbf9f5)',
            outline: 'none',
            resize: 'vertical',
            boxShadow: 'none',
          }}
        />
      </div>

      {/* Publication settings (Kids is now chosen as the dish's Category) */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>

        <ToggleSwitch
          id="isPublished"
          label="Publish to Client Menu Catalogue"
          description="When active, clients can view this dish in their portal and request it for upcoming menus."
          checked={formData.isPublished !== false}
          onChange={(val) => onFieldChange('isPublished', val)}
          badge={formData.isPublished !== false ? 'Live in Catalogue' : 'Draft / Hidden'}
          badgeColor={formData.isPublished !== false ? 'primary' : 'warning'}
          disabled={disabled}
          optional
        />
      </div>
    </div>
  );
}
