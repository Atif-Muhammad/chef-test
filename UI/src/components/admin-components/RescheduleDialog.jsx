import React, { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import api from '../../config/shared/api';
import Dialog from '../shared/Dialog';
import Button from '../shared/Button';
import CustomDatePicker from '../shared/CustomDatePicker';
import CustomSelect from '../shared/CustomSelect';
import { convert24To12, parseTo24Time, toDateInputValue } from '../../utils/formatters';

const label = { display: 'block', fontSize: '0.74rem', fontWeight: 600, marginBottom: '4px', color: '#1e1b16' };
const timeInput = {
  width: '100%',
  height: '36px',
  padding: '0 8px',
  boxSizing: 'border-box',
  borderRadius: '4px',
  border: '1px solid var(--color-border, #ece7de)',
  fontSize: '0.8rem',
  fontFamily: 'inherit',
};

/**
 * Changes a reservation's date and time. The client gets an alert and an email; the menu stays as it is.
 * With `request` it accepts that date request, starting from what the client asked for.
 */
export default function RescheduleDialog({ visit, request = null, onClose, onSaved }) {
  const queryClient = useQueryClient();
  const current = String(request ? request.preferredSlot : visit.arrivalWindow || '').trim();
  const parts = /\d/.test(current) ? current.split(/-|–/) : [];
  const [date, setDate] = useState(toDateInputValue(request ? request.preferredDate : visit.visitDate));
  const [mode, setMode] = useState(parts.length ? 'exact' : /afternoon/i.test(current) ? 'Afternoon' : 'Morning');
  const [start, setStart] = useState(parts[0] ? parseTo24Time(parts[0]) : '10:00');
  const [end, setEnd] = useState(parts[1] ? parseTo24Time(parts[1]) : '13:00');
  const [error, setError] = useState('');

  const mutation = useMutation({
    mutationFn: (body) =>
      request
        ? api.post(`/admin/visits/${visit._id}/change-requests/${request._id}/decision`, { accept: true, ...body })
        : api.patch(`/admin/visits/${visit._id}/status`, body),
    onSuccess: async (res) => {
      await queryClient.invalidateQueries({ predicate: (q) => String(q.queryKey[0]).startsWith('/admin/visits') });
      onSaved?.(res.data.visit);
      onClose();
    },
    onError: (err) => setError(err.message),
  });
  const save = () => {
    if (!date || (mode === 'exact' && (!start || !end))) return setError('Please choose a date and time.');
    if (mode === 'exact' && end <= start) return setError('The end time must be after the start time.');
    setError('');
    return mutation.mutate({
      visitDate: date,
      arrivalWindow: mode === 'exact' ? `${convert24To12(start)} – ${convert24To12(end)}` : mode,
    });
  };

  return (
    <Dialog
      isOpen
      onClose={() => !mutation.isPending && onClose()}
      title={request ? 'Accept New Date' : 'Change Date & Time'}
      maxWidth="440px"
      footer={
        <div className="dialog-footer-actions" style={{ width: '100%', justifyContent: 'flex-end' }}>
          <Button variant="outline" size="sm" onClick={onClose} disabled={mutation.isPending}>Cancel</Button>
          <Button size="sm" onClick={save} disabled={mutation.isPending}>{mutation.isPending ? 'Saving...' : request ? 'Accept & tell client' : 'Save & tell client'}</Button>
        </div>
      }
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <div>
          <span style={label}>Date</span>
          <CustomDatePicker min={toDateInputValue(new Date())} value={date} onChange={(e) => setDate(e.target.value)} style={{ height: '36px' }} />
        </div>
        <CustomSelect
          label="Time"
          value={mode}
          onChange={setMode}
          options={[
            { value: 'Morning', label: 'Morning' },
            { value: 'Afternoon', label: 'Afternoon' },
            { value: 'exact', label: 'Exact time' },
          ]}
        />
        {mode === 'exact' && (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
            <label style={label}>
              From
              <input type="time" style={{ ...timeInput, marginTop: '4px' }} value={start} onChange={(e) => setStart(e.target.value)} />
            </label>
            <label style={label}>
              To
              <input type="time" style={{ ...timeInput, marginTop: '4px' }} value={end} onChange={(e) => setEnd(e.target.value)} />
            </label>
          </div>
        )}
        {error && <p role="alert" style={{ margin: 0, fontSize: '0.76rem', color: '#b91c1c' }}>{error}</p>}
      </div>
    </Dialog>
  );
}
