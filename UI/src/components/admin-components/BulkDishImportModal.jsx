import React, { useState, useRef } from 'react';
import { useMutation } from '@tanstack/react-query';
import * as XLSX from 'xlsx';
import {
  FileSpreadsheet,
  UploadCloud,
  CheckCircle2,
  AlertTriangle,
  X,
  Search,
  Check,
  RefreshCw,
  AlertCircle,
} from 'lucide-react';
import api from '../../config/shared/api';
import { isRecipeLibraryWorkbook, parseRecipeLibrary } from '../../utils/recipeLibraryImport';

/**
 * BulkDishImportModal
 * Allows admins to pick the recipe library .xlsx, view an interactive client-side preview table of all parsed dishes,
 * and bulk import valid dishes into MongoDB with duplicate detection.
 */
export default function BulkDishImportModal({ isOpen, onClose, onSuccess }) {
  const [file, setFile] = useState(null);
  const [fileName, setFileName] = useState('');
  const [fileSize, setFileSize] = useState('');
  const [parsing, setParsing] = useState(false);
  const [parsedDishes, setParsedDishes] = useState([]);
  const [summary, setSummary] = useState({ total: 0, valid: 0, invalid: 0 });
  const [filterTab, setFilterTab] = useState('all'); // 'all', 'valid', 'invalid'
  const [searchTerm, setSearchTerm] = useState('');
  const [skipDuplicates, setSkipDuplicates] = useState(true);
  const [importResult, setImportResult] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');

  const fileInputRef = useRef(null);

  const importMutation = useMutation({
    mutationFn: (body) => api.post('/admin/dishes/bulk-import', body),
  });
  const isImporting = importMutation.isPending;

  if (!isOpen) return null;

  // Parse uploaded XLSX file in the browser
  const handleFileChange = (e) => {
    const selectedFile = e.target.files?.[0];
    if (selectedFile) {
      processSelectedFile(selectedFile);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    const droppedFile = e.dataTransfer.files?.[0];
    if (droppedFile) {
      processSelectedFile(droppedFile);
    }
  };

  const processSelectedFile = (selectedFile) => {
    setErrorMsg('');
    setImportResult(null);

    const validExts = ['.xlsx', '.xls'];
    const ext = selectedFile.name.substring(selectedFile.name.lastIndexOf('.')).toLowerCase();
    if (!validExts.includes(ext)) {
      setErrorMsg('Please select a valid Excel file (.xlsx or .xls).');
      return;
    }

    setFile(selectedFile);
    setFileName(selectedFile.name);
    setFileSize((selectedFile.size / 1024).toFixed(1) + ' KB');
    setParsing(true);

    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const data = new Uint8Array(evt.target.result);
        const workbook = XLSX.read(data, { type: 'array' });

        // Recipe library workbook: Dish Catalogue + Ingredients + Method tabs
        if (!isRecipeLibraryWorkbook(workbook)) {
          setErrorMsg('This file is not the recipe library. It needs a "Dish Catalogue" tab.');
          return;
        }
        const library = parseRecipeLibrary(workbook);
        if (library.dishes.length === 0) {
          setErrorMsg('The Dish Catalogue tab contains no dishes.');
        }
        setParsedDishes(library.dishes);
        setSummary(library.summary);
      } catch (err) {
        console.error('Failed to parse Excel file', err);
        setErrorMsg(`Failed to parse file: ${err.message}`);
      } finally {
        setParsing(false);
      }
    };

    reader.readAsArrayBuffer(selectedFile);
  };

  const handleResetFile = () => {
    setFile(null);
    setFileName('');
    setFileSize('');
    setParsedDishes([]);
    setSummary({ total: 0, valid: 0, invalid: 0 });
    setErrorMsg('');
    setImportResult(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  // 3. Confirm & execute bulk import
  const handleConfirmImport = async () => {
    const validDishes = parsedDishes.filter((d) => d.isValid);
    if (validDishes.length === 0) {
      setErrorMsg('There are no valid dishes to import.');
      return;
    }

    setErrorMsg('');
    try {
      const response = await importMutation.mutateAsync({
        dishes: validDishes,
        skipDuplicates,
      });

      setImportResult(response.data);
      if (onSuccess) {
        onSuccess();
      }
    } catch (err) {
      console.error('Bulk import error', err);
      setErrorMsg(err.response?.data?.message || 'Bulk import failed. Please try again.');
    }
  };

  // Filtered dishes for the preview table
  const filteredDishes = parsedDishes.filter((dish) => {
    if (filterTab === 'valid' && !dish.isValid) return false;
    if (filterTab === 'invalid' && dish.isValid) return false;
    if (searchTerm) {
      const q = searchTerm.toLowerCase();
      const matchName = dish.name.toLowerCase().includes(q);
      const matchCategory = dish.categoryName.toLowerCase().includes(q);
      const matchCuisine = dish.cuisineTags.some((t) => t.toLowerCase().includes(q));
      if (!matchName && !matchCategory && !matchCuisine) return false;
    }
    return true;
  });

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(26, 24, 20, 0.65)',
        backdropFilter: 'blur(3px)',
        zIndex: 1000,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px',
        animation: 'fadeIn 0.15s ease',
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget && !isImporting) {
          if (importResult && onSuccess) onSuccess();
          onClose();
        }
      }}
    >
      <div
        style={{
          backgroundColor: '#ffffff',
          borderRadius: '12px',
          width: '100%',
          maxWidth: '1040px',
          maxHeight: '92vh',
          display: 'flex',
          flexDirection: 'column',
          boxShadow: 'var(--shadow-dropdown, 0 16px 40px rgba(0,0,0,0.18))',
          overflow: 'hidden',
          border: '1px solid #e7e2d8',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div
          style={{
            padding: '14px 20px',
            borderBottom: '1px solid #f0eee8',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            backgroundColor: '#faf8f5',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div
              style={{
                width: '32px',
                height: '32px',
                borderRadius: '6px',
                backgroundColor: '#f1f6ec',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <FileSpreadsheet size={18} color="var(--color-primary, #2e3b12)" />
            </div>
            <div>
              <h2 style={{ margin: 0, fontSize: '0.98rem', fontWeight: 700, color: '#1a1814' }}>
                Bulk Import Dishes from Excel (.xlsx)
              </h2>
              <p style={{ margin: 0, fontSize: '0.74rem', color: '#716c62' }}>
                Upload an Excel spreadsheet matching the catalogue format. Course types and categories are validated automatically.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              if (importResult && onSuccess) onSuccess();
              onClose();
            }}
            disabled={isImporting}
            style={{
              background: 'none',
              border: 'none',
              cursor: 'pointer',
              color: '#8c857b',
              padding: '4px',
              borderRadius: '4px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
            title="Close"
          >
            <X size={18} />
          </button>
        </div>

        {/* Modal Body */}
        <div
          style={{
            padding: '16px 20px',
            overflowY: 'auto',
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            gap: '14px',
          }}
        >
          {/* Success Banner if Import Completed */}
          {importResult && (
            <div
              style={{
                padding: '14px 18px',
                borderRadius: '8px',
                backgroundColor: '#ecfdf5',
                border: '1px solid #a7f3d0',
                display: 'flex',
                flexDirection: 'column',
                gap: '8px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <CheckCircle2 size={20} color="#059669" />
                <div>
                  <h4 style={{ margin: 0, fontSize: '0.88rem', fontWeight: 700, color: '#065f46' }}>
                    Bulk Import Succeeded!
                  </h4>
                  <p style={{ margin: '2px 0 0', fontSize: '0.76rem', color: '#047857' }}>
                    Created <strong>{importResult.createdCount}</strong> new dishes in catalogue.
                    {importResult.skippedCount > 0 && (
                      <span> ({importResult.skippedCount} dishes skipped as existing duplicates)</span>
                    )}
                  </p>
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '6px' }}>
                <button
                  type="button"
                  onClick={() => {
                    if (onSuccess) onSuccess();
                    onClose();
                  }}
                  style={{
                    padding: '6px 16px',
                    borderRadius: '6px',
                    backgroundColor: '#059669',
                    color: '#ffffff',
                    border: 'none',
                    fontWeight: 600,
                    fontSize: '0.78rem',
                    cursor: 'pointer',
                  }}
                >
                  Done & Refresh Catalogue
                </button>
              </div>
            </div>
          )}

          {/* Error Message Alert */}
          {errorMsg && (
            <div
              style={{
                padding: '10px 14px',
                borderRadius: '6px',
                backgroundColor: '#fef2f2',
                border: '1px solid #fecaca',
                color: '#b91c1c',
                fontSize: '0.76rem',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
              }}
            >
              <AlertCircle size={16} color="#dc2626" style={{ flexShrink: 0 }} />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Upload File Dropzone */}
          {!importResult && !file && (
            <div
              onDrop={handleDrop}
              onDragOver={(e) => e.preventDefault()}
              onClick={() => fileInputRef.current?.click()}
              style={{
                border: '2px dashed #d1c8b8',
                borderRadius: '10px',
                padding: '36px 20px',
                textAlign: 'center',
                backgroundColor: '#ffffff',
                cursor: 'pointer',
                transition: 'all 0.15s ease',
              }}
              onMouseEnter={(e) => (e.currentTarget.style.borderColor = 'var(--color-primary, #2e3b12)')}
              onMouseLeave={(e) => (e.currentTarget.style.borderColor = '#d1c8b8')}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx, .xls"
                style={{ display: 'none' }}
                onChange={handleFileChange}
              />
              <div
                style={{
                  width: '46px',
                  height: '46px',
                  borderRadius: '50%',
                  backgroundColor: '#f5eee3',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  margin: '0 auto 10px',
                }}
              >
                <UploadCloud size={24} color="var(--color-primary, #2e3b12)" />
              </div>
              <h3 style={{ margin: '0 0 4px', fontSize: '0.92rem', fontWeight: 700, color: '#1a1814' }}>
                Click to browse or drag & drop your Excel file here
              </h3>
              <p style={{ margin: 0, fontSize: '0.74rem', color: '#8c857b' }}>
                Upload the Master Recipe Library (.xlsx). Dishes are imported as drafts for review.
              </p>
            </div>
          )}

          {/* Active File Bar & Parsing Indicator */}
          {!importResult && file && (
            <div
              style={{
                backgroundColor: '#ffffff',
                border: '1px solid #ece7de',
                borderRadius: '8px',
                padding: '10px 14px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <FileSpreadsheet size={20} color="var(--color-primary, #2e3b12)" />
                <div>
                  <strong style={{ fontSize: '0.82rem', color: '#1a1814' }}>{fileName}</strong>
                  <span style={{ fontSize: '0.72rem', color: '#8c857b', marginLeft: '8px' }}>({fileSize})</span>
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                {parsing && (
                  <span style={{ fontSize: '0.74rem', color: '#b45309', display: 'flex', alignItems: 'center', gap: '4px' }}>
                    <RefreshCw size={13} className="spin" /> Parsing spreadsheet...
                  </span>
                )}
                <button
                  type="button"
                  onClick={handleResetFile}
                  disabled={isImporting}
                  style={{
                    background: 'none',
                    border: '1px solid #e7e2d8',
                    borderRadius: '4px',
                    padding: '3px 8px',
                    fontSize: '0.72rem',
                    color: '#656056',
                    cursor: 'pointer',
                  }}
                >
                  Choose Different File
                </button>
              </div>
            </div>
          )}

          {/* Preview Section: Summary Stats + Filter Ribbon + Dishes Table */}
          {!importResult && parsedDishes.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', flex: 1 }}>
              {/* Summary KPIs & Search Filter */}
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: '10px',
                }}
              >
                {/* Filter Tabs */}
                <div style={{ display: 'flex', gap: '6px' }}>
                  <button
                    type="button"
                    onClick={() => setFilterTab('all')}
                    style={{
                      padding: '4px 10px',
                      borderRadius: '4px',
                      border: '1px solid',
                      borderColor: filterTab === 'all' ? 'var(--color-primary)' : '#e7e2d8',
                      backgroundColor: filterTab === 'all' ? '#f1f6ec' : '#ffffff',
                      color: filterTab === 'all' ? 'var(--color-primary)' : '#656056',
                      fontWeight: 600,
                      fontSize: '0.74rem',
                      cursor: 'pointer',
                    }}
                  >
                    All Dishes ({summary.total})
                  </button>
                  <button
                    type="button"
                    onClick={() => setFilterTab('valid')}
                    style={{
                      padding: '4px 10px',
                      borderRadius: '4px',
                      border: '1px solid',
                      borderColor: filterTab === 'valid' ? '#15803d' : '#e7e2d8',
                      backgroundColor: filterTab === 'valid' ? '#ecfdf5' : '#ffffff',
                      color: filterTab === 'valid' ? '#15803d' : '#656056',
                      fontWeight: 600,
                      fontSize: '0.74rem',
                      cursor: 'pointer',
                    }}
                  >
                    Ready to Import ({summary.valid})
                  </button>
                  {summary.invalid > 0 && (
                    <button
                      type="button"
                      onClick={() => setFilterTab('invalid')}
                      style={{
                        padding: '4px 10px',
                        borderRadius: '4px',
                        border: '1px solid',
                        borderColor: filterTab === 'invalid' ? '#b91c1c' : '#e7e2d8',
                        backgroundColor: filterTab === 'invalid' ? '#fef2f2' : '#ffffff',
                        color: filterTab === 'invalid' ? '#b91c1c' : '#656056',
                        fontWeight: 600,
                        fontSize: '0.74rem',
                        cursor: 'pointer',
                      }}
                    >
                      Has Issues ({summary.invalid})
                    </button>
                  )}
                </div>

                {/* Quick Search in Preview */}
                <div style={{ position: 'relative', width: '220px' }}>
                  <Search
                    size={13}
                    color="#9ca3af"
                    style={{ position: 'absolute', left: '8px', top: '50%', transform: 'translateY(-50%)' }}
                  />
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Search parsed dishes..."
                    style={{
                      width: '100%',
                      padding: '5px 8px 5px 26px',
                      borderRadius: '4px',
                      border: '1px solid #dcd5ca',
                      fontSize: '0.74rem',
                      outline: 'none',
                      boxSizing: 'border-box',
                    }}
                  />
                </div>
              </div>

              {/* Table Container */}
              <div
                style={{
                  border: '1px solid #ece7de',
                  borderRadius: '6px',
                  overflow: 'hidden',
                  maxHeight: '340px',
                  overflowY: 'auto',
                }}
              >
                <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.74rem' }}>
                  <thead style={{ position: 'sticky', top: 0, backgroundColor: '#faf8f5', zIndex: 2 }}>
                    <tr style={{ borderBottom: '1px solid #ece7de' }}>
                      <th style={{ padding: '8px 10px', color: '#716c62', fontWeight: 600, width: '38px' }}>#</th>
                      <th style={{ padding: '8px 10px', color: '#716c62', fontWeight: 600 }}>Dish Name</th>
                      <th style={{ padding: '8px 10px', color: '#716c62', fontWeight: 600, width: '70px' }}>Course</th>
                      <th style={{ padding: '8px 10px', color: '#716c62', fontWeight: 600, width: '110px' }}>Category</th>
                      <th style={{ padding: '8px 10px', color: '#716c62', fontWeight: 600, width: '75px' }}>Spice</th>
                      <th style={{ padding: '8px 10px', color: '#716c62', fontWeight: 600, width: '130px' }}>Tags</th>
                      <th style={{ padding: '8px 10px', color: '#716c62', fontWeight: 600, width: '85px' }}>Ingredients</th>
                      <th style={{ padding: '8px 10px', color: '#716c62', fontWeight: 600, width: '120px' }}>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredDishes.length === 0 ? (
                      <tr>
                        <td colSpan={8} style={{ padding: '24px', textAlign: 'center', color: '#8c857b' }}>
                          No dishes match the selected filter.
                        </td>
                      </tr>
                    ) : (
                      filteredDishes.map((dish, i) => {
                        const courseStyle =
                          dish.type === 'kids'
                            ? { bg: '#ecfdf5', color: '#15803d' }
                            : dish.type === 'dessert'
                            ? { bg: '#f3e8ff', color: '#7c3aed' }
                            : dish.type === 'soup'
                            ? { bg: '#eff6ff', color: '#1e40af' }
                            : dish.type === 'side'
                            ? { bg: '#f1f5f9', color: '#475569' }
                            : { bg: '#fef3e2', color: '#9a5b13' };

                        return (
                          <tr
                            key={i}
                            style={{
                              borderBottom: '1px solid #f6f3eb',
                              backgroundColor: dish.isValid ? '#ffffff' : '#fff5f5',
                            }}
                          >
                            <td style={{ padding: '7px 10px', color: '#8c857b' }}>{dish.rowNumber}</td>
                            <td style={{ padding: '7px 10px' }}>
                              <strong style={{ color: '#1a1814', display: 'block' }}>{dish.name || '—'}</strong>
                              {dish.description && (
                                <span
                                  style={{
                                    fontSize: '0.68rem',
                                    color: '#716c62',
                                    display: 'block',
                                    maxWidth: '300px',
                                    whiteSpace: 'nowrap',
                                    overflow: 'hidden',
                                    textOverflow: 'ellipsis',
                                  }}
                                  title={dish.description}
                                >
                                  {dish.description}
                                </span>
                              )}
                            </td>
                            <td style={{ padding: '7px 10px' }}>
                              <span
                                style={{
                                  display: 'inline-block',
                                  padding: '1px 6px',
                                  borderRadius: '3px',
                                  fontSize: '0.65rem',
                                  fontWeight: 600,
                                  backgroundColor: courseStyle.bg,
                                  color: courseStyle.color,
                                  textTransform: 'capitalize',
                                }}
                              >
                                {dish.type}
                              </span>
                            </td>
                            <td style={{ padding: '7px 10px', color: '#4a463e', whiteSpace: 'nowrap' }}>
                              {dish.categoryName || '—'}
                            </td>
                            <td style={{ padding: '7px 10px', textTransform: 'capitalize', color: '#656056' }}>
                              {dish.spiceLevel}
                            </td>
                            <td style={{ padding: '7px 10px' }}>
                              <div style={{ display: 'flex', gap: '3px', flexWrap: 'wrap', maxWidth: '140px' }}>
                                {dish.cuisineTags.slice(0, 2).map((t, idx) => (
                                  <span
                                    key={idx}
                                    style={{
                                      fontSize: '0.62rem',
                                      backgroundColor: '#f5eee3',
                                      color: '#656056',
                                      padding: '1px 4px',
                                      borderRadius: '2px',
                                    }}
                                  >
                                    {t}
                                  </span>
                                ))}
                                {dish.allergens.slice(0, 2).map((a, idx) => (
                                  <span
                                    key={idx}
                                    style={{
                                      fontSize: '0.62rem',
                                      backgroundColor: '#fee2e2',
                                      color: '#991b1b',
                                      padding: '1px 4px',
                                      borderRadius: '2px',
                                    }}
                                  >
                                    {a}
                                  </span>
                                ))}
                              </div>
                            </td>
                            <td style={{ padding: '7px 10px', color: '#656056' }}>
                              {dish.ingredients.length > 0 ? `${dish.ingredients.length} items` : '—'}
                            </td>
                            <td style={{ padding: '7px 10px' }}>
                              {dish.isValid ? (
                                <span
                                  style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '4px',
                                    color: '#15803d',
                                    fontSize: '0.68rem',
                                    fontWeight: 600,
                                  }}
                                >
                                  <Check size={12} strokeWidth={2.5} /> Ready
                                </span>
                              ) : (
                                <span
                                  style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '3px',
                                    color: '#b91c1c',
                                    fontSize: '0.68rem',
                                    fontWeight: 600,
                                  }}
                                  title={dish.errors.join(', ')}
                                >
                                  <AlertTriangle size={12} /> {dish.errors[0]}
                                </span>
                              )}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer Bar */}
        <div
          style={{
            padding: '12px 20px',
            borderTop: '1px solid #f0eee8',
            backgroundColor: '#faf8f5',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '10px',
          }}
        >
          {/* Duplicate resolution checkbox */}
          <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.74rem', color: '#4a463e', cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={skipDuplicates}
              onChange={(e) => setSkipDuplicates(e.target.checked)}
              disabled={isImporting}
            />
            <span>Skip dishes if name already exists in catalogue</span>
          </label>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <button
              type="button"
              onClick={onClose}
              disabled={isImporting}
              style={{
                padding: '7px 14px',
                borderRadius: '6px',
                backgroundColor: '#ffffff',
                border: '1px solid #dcd5ca',
                color: '#656056',
                fontSize: '0.78rem',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              Cancel
            </button>

            {!importResult && (
              <button
                type="button"
                onClick={handleConfirmImport}
                disabled={isImporting || summary.valid === 0}
                style={{
                  padding: '7px 18px',
                  borderRadius: '6px',
                  backgroundColor: summary.valid === 0 ? '#9ca3af' : 'var(--color-primary, #2e3b12)',
                  color: '#ffffff',
                  border: 'none',
                  fontSize: '0.78rem',
                  fontWeight: 600,
                  cursor: summary.valid === 0 || isImporting ? 'not-allowed' : 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  boxShadow: 'var(--shadow-subtle)',
                }}
              >
                {isImporting ? (
                  <>
                    <RefreshCw size={13} className="spin" />
                    <span>Importing Dishes...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 size={14} />
                    <span>Import {summary.valid > 0 ? `${summary.valid} Dishes` : 'Dishes'}</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
