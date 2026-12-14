import React, { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useLocation, Navigate, Link } from 'react-router-dom';
import api from '../../config/shared/api';
import Card from '../../components/shared/Card';
import FormInput from '../../components/shared/FormInput';
import Button from '../../components/shared/Button';
import { useAuth } from '../../context/AuthContext';

export default function ResetPassword() {
  // Email + verified code arrive from the Forgot Password page (router state, never the URL)
  const { state } = useLocation();
  const { setUser } = useAuth();

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const resetMutation = useMutation({
    mutationFn: (body) => api.post('/auth/reset-password', body),
  });
  const loading = resetMutation.isPending;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (password !== confirmPassword) {
      return setError('Passwords do not match.');
    }
    if (password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
      return setError('Password must be at least 8 characters with a number and a letter.');
    }

    try {
      const res = await resetMutation.mutateAsync({
        email: state.email,
        code: state.code,
        newPassword: password,
      });

      if (res.data?.user) {
        setUser(res.data.user);
      }
      setSuccess(true);
    } catch (err) {
      setError(err.message || 'Your reset code is invalid or expired.');
    }
  };

  // Opened directly (no verified code): start the reset flow from the beginning
  if (!state?.email || !state?.code) {
    return <Navigate to="/forgot-password" replace />;
  }

  return (
    <div style={{ display: 'flex', justifyContent: 'center', padding: '16px 12px' }}>
      <Card style={{ width: '100%', maxWidth: '360px', padding: '14px 16px' }}>
        <div style={{ textAlign: 'center', marginBottom: 'var(--spacing-md)' }}>
          <h2 style={{ fontSize: '1.25rem', color: 'var(--color-primary)', margin: 0 }}>Set New Password</h2>
          <p style={{ color: 'var(--color-text-muted)', fontSize: '0.76rem', marginTop: '2px' }}>
            Choose a strong password for your client account
          </p>
        </div>

        {error && (
          <div
            style={{
              padding: '8px 12px',
              backgroundColor: 'var(--color-danger-bg)',
              color: 'var(--color-danger)',
              borderRadius: 'var(--border-radius-sm)',
              fontSize: '0.76rem',
              marginBottom: 'var(--spacing-sm)',
            }}
          >
            {error}{' '}
            {/code/i.test(error) && (
              <Link to="/forgot-password" style={{ color: 'inherit', fontWeight: 600 }}>
                Request a new code
              </Link>
            )}
          </div>
        )}

        {success ? (
          <div>
            <div
              style={{
                padding: '10px 14px',
                backgroundColor: 'var(--color-success-bg)',
                color: 'var(--color-success)',
                borderRadius: 'var(--border-radius-sm)',
                fontSize: '0.78rem',
                marginBottom: 'var(--spacing-md)',
              }}
            >
              Password updated successfully! You are now logged in.
            </div>
            <Link to="/catalogue">
              <Button variant="primary" style={{ width: '100%' }}>
                Proceed to Menu Catalogue &rarr;
              </Button>
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit}>
            <FormInput
              label="New Password"
              id="password"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
            />

            <FormInput
              label="Confirm New Password"
              id="confirmPassword"
              type="password"
              required
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="••••••••"
            />

            <Button type="submit" variant="primary" style={{ width: '100%' }} disabled={loading}>
              {loading ? 'Updating...' : 'Update Password'}
            </Button>
          </form>
        )}
      </Card>
    </div>
  );
}
