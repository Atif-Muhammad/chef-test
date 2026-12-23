import React, { useEffect, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '../../config/shared/api';
import Card from '../shared/Card';
import Button from '../shared/Button';
import FormInput from '../shared/FormInput';
import ToggleSwitch from '../shared/ToggleSwitch';

/**
 * "Allow clients to request dates" switch and Chef Missy's WhatsApp number.
 * Lives on the admin Settings page.
 */
export default function BookingSettingsCard() {
  const queryClient = useQueryClient();
  const settingsQuery = useQuery({ queryKey: ['/admin/settings'] });
  const booking = settingsQuery.data?.booking;
  const [whatsapp, setWhatsapp] = useState('');
  const [msg, setMsg] = useState('');
  useEffect(() => setWhatsapp(booking?.whatsappNumber || ''), [booking?.whatsappNumber]);

  const mutation = useMutation({
    mutationFn: (body) => api.put('/admin/settings/booking', body),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['/admin/settings'] }),
  });
  const save = async (body, okText) => {
    setMsg('');
    try {
      await mutation.mutateAsync(body);
      setMsg(okText);
    } catch (err) {
      setMsg(`Error: ${err.response?.data?.message || err.message}`);
    }
  };

  const allow = Boolean(booking?.allowDateRequests);

  return (
    <Card style={{ marginBottom: 'var(--spacing-md)' }}>
      <h3 style={{ fontSize: '0.92rem', color: '#1a1814', margin: '0 0 var(--spacing-sm)' }}>Booking</h3>
      <ToggleSwitch
        id="allowDateRequests"
        label="Allow clients to request dates"
        description={
          allow
            ? 'On: clients can pick any open date at least 48 hours ahead and submit a menu for it.'
            : 'Off: clients plan only through your invitation link or a date you reserved. Others are asked to contact you.'
        }
        checked={allow}
        disabled={mutation.isPending}
        onChange={(val) => save({ allowDateRequests: val }, val ? 'Clients can now request dates.' : 'Date requests switched off.')}
      />
      <form
        onSubmit={(e) => {
          e.preventDefault();
          save({ whatsappNumber: whatsapp }, 'WhatsApp number saved.');
        }}
      >
        <FormInput
          label="WhatsApp Number"
          value={whatsapp}
          onChange={(e) => setWhatsapp(e.target.value)}
          placeholder="e.g. 971 50 123 4567"
          helperText='Used for the "Contact Chef Missy on WhatsApp" links clients see. Include the country code.'
          optional
          style={{ marginBottom: '8px' }}
        />
        <Button type="submit" variant="primary" size="sm" disabled={mutation.isPending}>
          {mutation.isPending ? 'Saving...' : 'Save Number'}
        </Button>
      </form>
      {msg && (
        <p style={{ margin: '8px 0 0', fontSize: '0.74rem', color: msg.startsWith('Error') ? '#b91c1c' : '#15803d' }}>{msg}</p>
      )}
    </Card>
  );
}
