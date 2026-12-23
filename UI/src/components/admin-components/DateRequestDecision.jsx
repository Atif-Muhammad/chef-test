import React, { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import api from '../../config/shared/api';
import Button from '../shared/Button';
import RescheduleDialog from './RescheduleDialog';
import { formatLocalDate } from '../../utils/formatters';

const OUTCOME = { accepted: 'Accepted', declined: 'Declined' };

/** A client's date request inside booking details: Accept (with the exact time) or Decline (with a note). */
export default function DateRequestDecision({ visit, request, onSaved }) {
  const queryClient = useQueryClient();
  const [accepting, setAccepting] = useState(false);
  const [declining, setDeclining] = useState(false);
  const [reply, setReply] = useState('');
  const [error, setError] = useState('');
  const decline = useMutation({
    mutationFn: () => api.post(`/admin/visits/${visit._id}/change-requests/${request._id}/decision`, { accept: false, reply }),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['/admin/visits'] });
      setDeclining(false);
      onSaved(res.data.visit);
    },
    onError: (err) => setError(err.message),
  });
  const canDecide = request.status === 'open' && ['pending', 'confirmed'].includes(visit.status);
  const small = { height: '28px', fontSize: '0.7rem', padding: '0 10px', boxShadow: 'none' };

  return (
    <div style={{ padding: '6px 0', borderTop: '1px solid #fde68a', fontSize: '0.74rem', color: '#1e1b16' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
        <div style={{ minWidth: 0 }}>
          Asks to move to <strong>{formatLocalDate(request.preferredDate)}, {request.preferredSlot}</strong>
          {request.message && <span style={{ display: 'block', overflowWrap: 'anywhere' }}>&ldquo;{request.message}&rdquo;</span>}
          <span style={{ display: 'block', fontSize: '0.68rem', color: '#595043' }}>
            {canDecide ? 'Waiting for your answer' : OUTCOME[request.outcome] || 'Closed'}
            {request.reply ? `: “${request.reply}”` : ''}
          </span>
        </div>
        {canDecide && !declining && (
          <div style={{ display: 'flex', gap: '6px' }}>
            <Button size="sm" onClick={() => setAccepting(true)} style={small}>Accept</Button>
            <Button size="sm" variant="outline" onClick={() => setDeclining(true)} style={small}>Decline</Button>
          </div>
        )}
      </div>
      {declining && (
        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginTop: '6px' }}>
          <input
            value={reply}
            maxLength={300}
            autoFocus
            onChange={(e) => setReply(e.target.value)}
            placeholder="Note to the client (optional)"
            aria-label="Note to the client"
            style={{ flex: '1 1 180px', minWidth: 0, height: '28px', padding: '0 8px', boxSizing: 'border-box', borderRadius: '4px', border: '1px solid var(--color-border, #ece7de)', fontFamily: 'inherit', fontSize: '0.74rem' }}
          />
          <Button size="sm" variant="outline" onClick={() => setDeclining(false)} disabled={decline.isPending} style={small}>Back</Button>
          <Button size="sm" variant="danger" onClick={() => decline.mutate()} disabled={decline.isPending} style={small}>
            {decline.isPending ? 'Sending...' : 'Decline & tell client'}
          </Button>
        </div>
      )}
      {error && <p role="alert" style={{ margin: '4px 0 0', color: '#b91c1c' }}>{error}</p>}
      {accepting && <RescheduleDialog visit={visit} request={request} onClose={() => setAccepting(false)} onSaved={onSaved} />}
    </div>
  );
}
