import React, { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { CalendarClock } from 'lucide-react';
import api from '../../config/shared/api';
import CustomDatePicker from '../shared/CustomDatePicker';
import { formatLocalDate, toDateInputValue } from '../../utils/formatters';
import { earliestBookableDate, isSlotBookable, SLOT_LABEL } from '../../utils/bookingWindow';
import { withinNotice } from '../../utils/visitPolicy';

const muted = { fontSize: '0.74rem', color: '#595043', lineHeight: 1.45 };
const button = (primary) => ({
  minHeight: '40px',
  padding: '0 14px',
  borderRadius: '4px',
  border: primary ? 'none' : '1px solid var(--color-border, #dcd5ca)',
  backgroundColor: primary ? 'var(--color-primary, #2e3b12)' : '#ffffff',
  color: primary ? '#ffffff' : 'var(--color-primary, #2e3b12)',
  fontFamily: 'inherit',
  fontSize: '0.76rem',
  fontWeight: 600,
  cursor: 'pointer',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: '6px',
});

/**
 * "Request a new date" for a reservation: preferred date, Morning or Afternoon and an optional note.
 * The current date stays reserved until Chef Missy accepts. The planner shows it with its own button; the menu
 * page opens it from "Request a change" by passing `formOpen` and `onClose` (then there is no button here).
 */
export const canRequestDate = (visit) => ['pending', 'confirmed'].includes(visit.status) && !withinNotice(visit);

export default function RequestNewDate({ visit, onUpdated, formOpen, onClose }) {
  const queryClient = useQueryClient();
  const controlled = formOpen !== undefined;
  const [ownOpen, setOwnOpen] = useState(false);
  const open = controlled ? formOpen : ownOpen;
  const close = () => (controlled ? onClose() : setOwnOpen(false));
  const [date, setDate] = useState('');
  const [slot, setSlot] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');

  const mutation = useMutation({
    mutationFn: (body) => api.post(`/visits/${visit._id}/date-request`, body),
    onSuccess: (res) => {
      close();
      setError('');
      onUpdated?.(res.data.visit.changeRequests);
      queryClient.invalidateQueries({ predicate: (q) => String(q.queryKey[0]).startsWith('/visits') });
    },
    onError: (err) => setError(err.message),
  });

  const latest = (visit.changeRequests || []).filter((r) => r.kind === 'date').pop();
  const waiting = latest?.status === 'open';
  const slotOk = (s) => !date || isSlotBookable(date, s);
  const send = () => {
    if (!date || !slot) return setError('Please choose a date and a time.');
    return mutation.mutate({ date, slot, note: note.trim() });
  };
  const fillForm = () => {
    setDate(waiting ? toDateInputValue(latest.preferredDate) : '');
    setSlot(waiting ? latest.preferredSlot : '');
    setNote(waiting ? latest.message : '');
    setError('');
  };
  useEffect(() => {
    if (open) fillForm(); // start from the request already waiting, if there is one
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!canRequestDate(visit)) return null;

  return (
    <div>
      {waiting && !open && (
        <p role="status" style={{ ...muted, margin: '0 0 8px', padding: '8px 10px', borderRadius: '4px', backgroundColor: '#fffbeb', color: '#78350f' }}>
          You asked for <strong>{formatLocalDate(latest.preferredDate)}, {latest.preferredSlot}</strong>. Your current date stays reserved until Chef Missy replies.
        </p>
      )}
      {!open && !controlled && (
        <button type="button" style={button(false)} onClick={() => setOwnOpen(true)}>
          <CalendarClock size={15} aria-hidden="true" /> {waiting ? 'Change my date request' : 'Request a new date'}
        </button>
      )}
      {open && (
        <div style={{ padding: '12px', borderRadius: '6px', border: '1px solid var(--color-border, #dcd5ca)', backgroundColor: '#fbf9f5' }}>
          <p style={{ ...muted, margin: '0 0 10px' }}>
            Choose the date you’d prefer. Your current date stays reserved until Chef Missy accepts.
          </p>
          <CustomDatePicker
            min={earliestBookableDate() || undefined}
            value={date}
            onChange={(e) => {
              setDate(e.target.value);
              if (slot && e.target.value && !isSlotBookable(e.target.value, slot)) setSlot('');
            }}
            style={{ height: '40px', backgroundColor: '#ffffff' }}
          />
          <div role="group" aria-label="Preferred time" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', margin: '8px 0' }}>
            {Object.keys(SLOT_LABEL).map((s) => (
              <button
                key={s}
                type="button"
                aria-pressed={slot === s}
                disabled={!slotOk(s)}
                title={slotOk(s) ? undefined : 'Less than 48 hours away'}
                onClick={() => setSlot(s)}
                style={{ ...button(false), ...(slot === s ? { backgroundColor: '#f1f6ec', border: '1.5px solid #2e3b12' } : {}), opacity: slotOk(s) ? 1 : 0.45 }}
              >
                {s}
              </button>
            ))}
          </div>
          <textarea
            rows={2}
            maxLength={500}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Add a note (optional)"
            aria-label="Note for Chef Missy"
            style={{ width: '100%', boxSizing: 'border-box', padding: '8px 10px', borderRadius: '4px', border: '1px solid var(--color-border, #ece7de)', fontFamily: 'inherit', fontSize: '0.78rem', resize: 'vertical' }}
          />
          {error && <p role="alert" style={{ ...muted, margin: '6px 0 0', color: '#b91c1c' }}>{error}</p>}
          <div style={{ display: 'flex', gap: '8px', marginTop: '8px' }}>
            <button type="button" style={button(false)} onClick={close} disabled={mutation.isPending}>Back</button>
            <button type="button" style={{ ...button(true), flex: 1 }} onClick={send} disabled={mutation.isPending}>
              {mutation.isPending ? 'Sending...' : 'Send to Chef Missy'}
            </button>
          </div>
        </div>
      )}
      {!open && latest?.outcome === 'declined' && (
        <p style={{ ...muted, margin: '8px 0 0' }}>
          Chef Missy couldn’t do {formatLocalDate(latest.preferredDate)}, so your date stays the same.{latest.reply ? ` “${latest.reply}”` : ''}
        </p>
      )}
    </div>
  );
}
