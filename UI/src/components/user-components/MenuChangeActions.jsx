import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { MessageSquare } from 'lucide-react';
import { bookingNo } from '../../utils/bookingNumber';
import api from '../../config/shared/api';
import RequestNewDate, { canRequestDate } from './RequestNewDate';
import { formatLocalDate } from '../../utils/formatters';
import { withinNotice, POLICY_TEXT } from '../../utils/visitPolicy';

const CHANGEABLE = ['pending', 'confirmed', 'ready'];

/**
 * One "Request a change" button on a submitted menu (date and time, or dishes and notes), with the 24-hour policy.
 * Cancelling goes through Chef Missy on WhatsApp: only she can cancel a booking.
 * Chef Missy gets an in-app alert for both.
 */
export default function MenuChangeActions({ visit }) {
  const queryClient = useQueryClient();
  const configQuery = useQuery({ queryKey: ['/booking-config'] });
  const whatsappLink = configQuery.data?.whatsappLink || '';
  const [asking, setAsking] = useState(''); // '' | 'date' | 'menu'
  const [message, setMessage] = useState('');
  const [notice, setNotice] = useState({ type: '', text: '' });

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: [`/visits/${visit._id}`] });
    queryClient.invalidateQueries({ queryKey: ['/visits/history'] });
  };
  const errorText = (err) => err.response?.data?.message || err.message || 'Something went wrong. Please try again.';

  const changeMutation = useMutation({
    mutationFn: (text) => api.post(`/visits/${visit._id}/change-request`, { message: text }),
    onSuccess: () => {
      setAsking('');
      setMessage('');
      setNotice({ type: 'ok', text: 'Your request has been sent to Chef Missy. She will be in touch.' });
      refresh();
    },
    onError: (err) => setNotice({ type: 'error', text: errorText(err) }),
  });

  const cancelLink = `${whatsappLink}?text=${encodeURIComponent(
    `Hello Chef Missy, I would like to cancel my menu for ${formatLocalDate(visit.visitDate)} (booking ${bookingNo(visit)}).`
  )}`;
  const requests = (visit.changeRequests || []).filter((r) => r.kind !== 'date'); // date requests show in RequestNewDate
  if (!CHANGEABLE.includes(visit.status) && requests.length === 0 && !notice.text) return null;

  const canAct = CHANGEABLE.includes(visit.status);
  const tooLate = canAct && withinNotice(visit);
  const dateAllowed = canAct && canRequestDate(visit);
  const composing = asking === 'menu';
  const box = { backgroundColor: '#ffffff', borderRadius: '8px', border: '1px solid var(--color-border, #ece7de)', padding: '12px' };
  const btn = () => ({
    flex: 1,
    height: '34px',
    borderRadius: '4px',
    border: '1px solid var(--color-border, #dcd5ca)',
    backgroundColor: '#ffffff',
    color: 'var(--color-primary, #2e3b12)',
    fontSize: '0.76rem',
    fontWeight: 600,
    cursor: 'pointer',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '6px',
  });

  return (
    <div style={box}>
      <h4 style={{ fontSize: '0.82rem', margin: '0 0 4px', color: '#1a1814', fontWeight: 600 }}>Need to change something?</h4>
      <p style={{ margin: '0 0 10px', fontSize: '0.7rem', color: '#716c62', lineHeight: 1.4 }}>{POLICY_TEXT}</p>

      {canAct && tooLate && (
        <p style={{ margin: '0 0 8px', fontSize: '0.74rem', color: '#92400e', lineHeight: 1.4 }}>
          Your menu date is less than 24 hours away.{' '}
          {whatsappLink ? (
            <a href={whatsappLink} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--color-primary, #2e3b12)', fontWeight: 700 }}>
              Contact Chef Missy on WhatsApp
            </a>
          ) : (
            'Please contact Chef Missy directly'
          )}
          .
        </p>
      )}

      {canAct && !tooLate && !asking && (
        <div style={{ display: 'flex', marginBottom: '8px' }}>
          <button type="button" style={btn()} onClick={() => { setNotice({ type: '', text: '' }); setAsking(dateAllowed ? 'date' : 'menu'); }}>
            <MessageSquare size={14} /> Request a change
          </button>
        </div>
      )}

      {asking && dateAllowed && (
        <div role="group" aria-label="What would you like to change?" style={{ display: 'flex', gap: '8px', marginBottom: '8px' }}>
          {[['date', 'Date & time'], ['menu', 'Dishes or notes']].map(([id, label]) => (
            <button
              key={id}
              type="button"
              aria-pressed={asking === id}
              onClick={() => setAsking(id)}
              style={{ ...btn(), ...(asking === id ? { backgroundColor: '#f1f6ec', border: '1.5px solid #2e3b12' } : {}) }}
            >
              {label}
            </button>
          ))}
        </div>
      )}

      {canAct && !tooLate && !composing && (
        <RequestNewDate
          visit={visit}
          formOpen={asking === 'date'}
          onClose={() => setAsking('')}
        />
      )}

      {canAct && !tooLate && !asking && (
        <p style={{ margin: '10px 0 0', fontSize: '0.74rem', color: '#4a463e', lineHeight: 1.45 }}>
          To cancel,{' '}
          {whatsappLink ? (
            <a href={cancelLink} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--color-primary, #2e3b12)', fontWeight: 700 }}>
              message Chef Missy on WhatsApp
            </a>
          ) : (
            'please contact Chef Missy'
          )}
          .
        </p>
      )}

      {composing && (
        <div>
          <textarea
            rows={3}
            maxLength={500}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="e.g. Could you swap the soup for the lentil dahl?"
            autoFocus
            style={{ width: '100%', boxSizing: 'border-box', padding: '8px 10px', borderRadius: '4px', border: '1px solid var(--color-border, #ece7de)', fontSize: '0.78rem', fontFamily: 'inherit', resize: 'vertical' }}
          />
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '6px' }}>
            <span style={{ fontSize: '0.66rem', color: '#8c857b', flex: 1 }}>{message.length}/500</span>
            <button type="button" style={{ ...btn(), flex: 'none', padding: '0 12px' }} onClick={() => setAsking('')} disabled={changeMutation.isPending}>
              Back
            </button>
            <button
              type="button"
              onClick={() => changeMutation.mutate(message.trim())}
              disabled={!message.trim() || changeMutation.isPending}
              style={{ ...btn(), flex: 'none', padding: '0 14px', backgroundColor: 'var(--color-primary, #2e3b12)', color: '#ffffff', border: 'none', opacity: !message.trim() ? 0.6 : 1 }}
            >
              {changeMutation.isPending ? 'Sending...' : 'Send to Chef Missy'}
            </button>
          </div>
        </div>
      )}

      {notice.text && (
        <p style={{ margin: '8px 0 0', fontSize: '0.74rem', color: notice.type === 'error' ? '#b91c1c' : '#065f46' }}>{notice.text}</p>
      )}

      {requests.length > 0 && (
        <div style={{ marginTop: '10px', borderTop: '1px solid #f2ede4', paddingTop: '8px' }}>
          <span style={{ fontSize: '0.68rem', color: '#716c62', fontWeight: 600 }}>Your requests</span>
          {[...requests].reverse().map((r) => (
            <div key={r._id} style={{ marginTop: '6px', fontSize: '0.74rem', color: '#3a342b' }}>
              <span>&ldquo;{r.message}&rdquo;</span>
              <span style={{ display: 'block', fontSize: '0.66rem', color: r.status === 'resolved' ? '#065f46' : '#92400e' }}>
                {new Date(r.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} ·{' '}
                {r.status === 'resolved' ? 'Handled by Chef Missy' : 'Sent, awaiting Chef Missy'}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
