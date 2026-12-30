import React, { useState } from 'react';
import { Clock, ChevronDown } from 'lucide-react';
import FormInput from '../../shared/FormInput';
import TagInput from '../../shared/TagInput';
import ToggleSwitch from '../../shared/ToggleSwitch';
import AllergenSelector from '../../shared/AllergenSelector';
import CustomSelect from '../../shared/CustomSelect';
import { SnowflakeIcon } from '../../shared/Icons';
import { FREEZER_LABELS } from '../../../utils/freezer';

/**
 * One titled block of the step. Collapsible blocks show a one-line summary while closed,
 * so the chef can see what is filled in without opening them.
 */
function Section({ title, audience, description, summary, collapsible = false, defaultOpen = true, children }) {
  const [open, setOpen] = useState(defaultOpen);
  const isOpen = !collapsible || open;
  const audienceStyle =
    audience === 'Clients see this'
      ? { backgroundColor: '#f1f6ec', color: '#2e3b12', border: '1px solid #d6e2c2' }
      : { backgroundColor: '#f5f2ec', color: '#716c62', border: '1px solid #e4ddd1' };

  const header = (
    <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '10px' }}>
      <div style={{ minWidth: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <h3 style={{ margin: 0, fontSize: '0.86rem', fontWeight: 700, color: '#1e1b16' }}>{title}</h3>
          {audience && (
            <span style={{ fontSize: '0.62rem', fontWeight: 600, padding: '1px 6px', borderRadius: '3px', ...audienceStyle }}>
              {audience}
            </span>
          )}
        </div>
        {description && (
          <p style={{ margin: '2px 0 0', fontSize: '0.7rem', color: 'var(--color-text-muted, #716c62)' }}>{description}</p>
        )}
        {collapsible && !isOpen && summary && (
          <p style={{ margin: '4px 0 0', fontSize: '0.72rem', color: '#4a453e', fontWeight: 500 }}>{summary}</p>
        )}
      </div>
      {collapsible && (
        <ChevronDown
          size={16}
          color="#716c62"
          style={{ flexShrink: 0, marginTop: '2px', transform: isOpen ? 'rotate(180deg)' : 'none', transition: 'transform 0.15s ease' }}
        />
      )}
    </div>
  );

  return (
    <section
      style={{
        border: '1px solid var(--color-border, #ece7de)',
        borderRadius: '6px',
        backgroundColor: '#ffffff',
        padding: '12px 14px',
        marginBottom: '12px',
      }}
    >
      {collapsible ? (
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={isOpen}
          style={{ all: 'unset', display: 'block', width: '100%', cursor: 'pointer', boxSizing: 'border-box' }}
        >
          {header}
        </button>
      ) : (
        header
      )}
      {isOpen && <div style={{ marginTop: '12px' }}>{children}</div>}
    </section>
  );
}

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

/**
 * DishDietaryStep (Step 2)
 * Grouped by who sees the information: safety first, then what clients see, then the chef's own notes.
 */
export default function DishDietaryStep({
  formData,
  masterAllergens = [],
  onFieldChange,
  onToggleAllergen,
}) {
  const commonDietaryPresets = [
    'Vegan', 'Vegetarian', 'Gluten-Free', 'Dairy-Free', 'Nut-Free', 'Pescatarian', 'Halal', 'Kosher', 'Low Sodium'
  ];

  const commonNutritionalPresets = [
    'High Protein', 'Omega-3', 'High Fibre', 'Low Carb', 'Iron Rich', 'Antioxidant Rich', 'Heart Healthy', 'Low Sugar'
  ];

  const allergens = formData.allergens || [];
  const dietaryTags = formData.dietaryTags || [];
  const highlights = formData.nutritionalHighlights || [];
  const storageFilled = [formData.storageDuration, formData.storageInstructions, formData.reheatingInstructions].filter(
    (v) => v && String(v).trim()
  ).length;

  const chefSummary =
    [
      formData.freezingSuitability ? 'Freezer safe' : null,
      highlights.length ? plural(highlights.length, 'highlight') : null,
      storageFilled ? `${storageFilled} of 3 storage fields filled` : null,
    ]
      .filter(Boolean)
      .join(' · ') || 'Nothing added yet';

  return (
    <div className="dish-step-dietary">
      {/* 1. Safety: always open, the one thing that must be right */}
      <Section
        title="Allergens"
        audience="Clients see this"
        description="Tick every allergen in the full recipe. Clients' allergy filters and profile warnings use this list."
      >
        <AllergenSelector
          masterAllergens={masterAllergens}
          selectedAllergens={allergens}
          onToggleAllergen={onToggleAllergen}
          label=""
          helperText=""
        />
        <p style={{ margin: '4px 0 0', fontSize: '0.7rem', color: allergens.length ? '#2e3b12' : '#92400e' }}>
          {allergens.length ? `${plural(allergens.length, 'allergen')} selected.` : 'No allergens selected: only leave this empty if the dish has none.'}
        </p>
      </Section>

      {/* 2. What clients see when choosing */}
      <Section
        title="Menu labels"
        audience="Clients see this"
        description="Shown to clients with the dish."
      >
        <ToggleSwitch
          id="isTimeIntensive"
          label="Extra Prep Time (30+ minutes)"
          description="Clients can choose at most 2 of these per menu."
          checked={Boolean(formData.isTimeIntensive)}
          onChange={(val) => onFieldChange('isTimeIntensive', val)}
          badge={<><Clock size={12} color="#92400e" style={{ flexShrink: 0 }} /> Max 2 / Menu</>}
          badgeColor="warning"
          optional
        />
        <CustomSelect
          label="Freezer label"
          id="freezerLabel"
          value={formData.freezerLabel || ''}
          onChange={(value) => onFieldChange('freezerLabel', value)}
          options={[{ value: '', label: 'Not checked yet (clients see nothing)' }, ...Object.entries(FREEZER_LABELS).map(([value, label]) => ({ value, label }))]}
          optional
        />
        <TagInput
          label="Dietary Tags"
          id="dietaryTags"
          value={dietaryTags}
          onChange={(tags) => onFieldChange('dietaryTags', tags)}
          presets={commonDietaryPresets}
          placeholder="Add a tag (e.g. Gluten-Free)..."
          optional
        />
      </Section>

      {/* 3. Chef-only notes: closed by default to keep the step short */}
      <Section
        title="Chef notes"
        audience="Only you see this"
        description="Freezing, nutrition and storage notes for your own reference."
        summary={chefSummary}
        collapsible
        defaultOpen={false}
      >
        <ToggleSwitch
          id="freezingSuitability"
          label="Suitable for Freezing"
          description="Your own note from the recipe file. Clients only see the freezer label above."
          checked={Boolean(formData.freezingSuitability)}
          onChange={(val) => onFieldChange('freezingSuitability', val)}
          badge={formData.freezingSuitability ? <><SnowflakeIcon size={12} color="#065f46" /> Freezes well</> : ''}
          badgeColor="primary"
          optional
        />

        <TagInput
          label="Nutritional Highlights"
          id="nutritionalHighlights"
          value={highlights}
          onChange={(tags) => onFieldChange('nutritionalHighlights', tags)}
          presets={commonNutritionalPresets}
          placeholder="Add a highlight (e.g. High Protein)..."
          optional
        />

        <div
          className="dish-dietary-storage-grid"
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
            gap: '12px',
          }}
        >
          <FormInput
            label="Storage Duration"
            id="storageDuration"
            value={formData.storageDuration || ''}
            onChange={(e) => onFieldChange('storageDuration', e.target.value)}
            placeholder="e.g. 3-4 days in the fridge"
            optional
          />

          <FormInput
            label="Storage Instructions"
            id="storageInstructions"
            value={formData.storageInstructions || ''}
            onChange={(e) => onFieldChange('storageInstructions', e.target.value)}
            placeholder="e.g. Airtight container, 0-5°C"
            optional
          />
        </div>

        <FormInput
          label="Reheating Instructions"
          id="reheatingInstructions"
          type="textarea"
          rows={2}
          value={formData.reheatingInstructions || ''}
          onChange={(e) => onFieldChange('reheatingInstructions', e.target.value)}
          placeholder="e.g. Oven at 160°C, covered, 12 minutes."
          optional
        />
      </Section>
    </div>
  );
}
