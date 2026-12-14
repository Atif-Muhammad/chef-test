import React, { useEffect, useState } from 'react';

const RESEND_SECONDS = 60; // matches the backend resend cooldown

// 4-digit email code field with a "Resend code" link that unlocks after the cooldown.
export default function VerificationCodeInput({ value, onChange, onResend }) {
  const [cooldown, setCooldown] = useState(RESEND_SECONDS);
  const [resending, setResending] = useState(false);

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const timer = setTimeout(() => setCooldown((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const handleResend = async () => {
    setResending(true);
    try {
      await onResend();
    } finally {
      setResending(false);
      setCooldown(RESEND_SECONDS);
    }
  };

  return (
    <div style={{ marginBottom: '14px' }}>
      <label
        htmlFor="verification-code"
        style={{ display: 'block', fontSize: '0.72rem', fontWeight: 600, color: '#292524', marginBottom: '3px' }}
      >
        Verification Code
      </label>
      <input
        id="verification-code"
        type="text"
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={4}
        required
        autoFocus
        placeholder="0000"
        value={value}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, 4))}
        style={{
          width: '100%',
          padding: '9px 11px',
          borderRadius: '8px',
          border: '1px solid #e7e5e4',
          fontSize: '1.3rem',
          letterSpacing: '0.6em',
          textAlign: 'center',
          color: '#1c1917',
          backgroundColor: '#ffffff',
          outline: 'none',
          boxSizing: 'border-box',
        }}
        onFocus={(e) => (e.target.style.borderColor = '#485c24')}
        onBlur={(e) => (e.target.style.borderColor = '#e7e5e4')}
      />
      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '4px', fontSize: '0.66rem', color: '#78716c' }}>
        <span>Check your inbox (and spam folder). The code expires in 10 minutes.</span>
        <button
          type="button"
          onClick={handleResend}
          disabled={cooldown > 0 || resending}
          style={{
            background: 'none',
            border: 'none',
            padding: 0,
            marginLeft: '8px',
            whiteSpace: 'nowrap',
            fontSize: '0.68rem',
            fontWeight: 600,
            color: cooldown > 0 || resending ? '#a8a29e' : '#485c24',
            cursor: cooldown > 0 || resending ? 'not-allowed' : 'pointer',
            textDecoration: cooldown > 0 ? 'none' : 'underline',
          }}
        >
          {resending ? 'Sending...' : cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend code'}
        </button>
      </div>
    </div>
  );
}
