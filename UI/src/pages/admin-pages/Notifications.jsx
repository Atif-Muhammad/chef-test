import React, { useState } from 'react';
import { keepPreviousData, useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { Bell, Check, CheckCheck, Clock, Calendar, ArrowRight, ExternalLink, RefreshCw } from 'lucide-react';
import api from '../../config/shared/api';

export default function AdminNotifications() {
  const navigate = useNavigate();
  const [filter, setFilter] = useState('all'); // 'all' | 'unread'

  const queryClient = useQueryClient();
  const notificationsQuery = useQuery({
    queryKey: ['/notifications', { limit: 50, unreadOnly: filter === 'unread' }],
    placeholderData: keepPreviousData,
  });
  const notifications = notificationsQuery.data?.notifications || [];
  const unreadCount = notificationsQuery.data?.unreadCount || 0;
  const totalCount = notificationsQuery.data?.total || 0; // same on both tabs
  const loading = notificationsQuery.isLoading;
  const fetchNotifications = () => notificationsQuery.refetch();

  // Invalidating the '/notifications' prefix also refreshes the sidebar unread badge
  const refreshNotifications = () => queryClient.invalidateQueries({ queryKey: ['/notifications'] });
  const markAllReadMutation = useMutation({
    mutationFn: () => api.patch('/notifications/read-all'),
    onSuccess: refreshNotifications,
  });
  const markReadMutation = useMutation({
    mutationFn: (id) => api.patch(`/notifications/${id}/read`),
    onSuccess: refreshNotifications,
  });
  const actionLoading = markAllReadMutation.isPending;

  const handleMarkAllRead = async () => {
    if (unreadCount === 0 || actionLoading) return;
    try {
      await markAllReadMutation.mutateAsync();
    } catch (err) {
      console.error('Failed to mark all as read:', err);
    }
  };

  const handleCardClick = async (notif) => {
    if (!notif.isRead) {
      try {
        await markReadMutation.mutateAsync(notif._id);
      } catch (err) {
        console.error('Failed to mark notification as read:', err);
      }
    }
    if (notif.link) {
      navigate(notif.link);
    }
  };

  const formatTimestamp = (dateStr) => {
    if (!dateStr) return '';
    try {
      const d = new Date(dateStr);
      const now = new Date();
      const diffMs = now - d;
      const diffMins = Math.floor(diffMs / 60000);
      const diffHours = Math.floor(diffMs / 3600000);
      const diffDays = Math.floor(diffMs / 86400000);

      if (diffMins < 1) return 'Just now';
      if (diffMins < 60) return `${diffMins}m ago`;
      if (diffHours < 24) return `${diffHours}h ago`;
      if (diffDays === 1) return 'Yesterday';
      if (diffDays < 7) return `${diffDays}d ago`;

      return d.toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
        year: d.getFullYear() !== now.getFullYear() ? 'numeric' : undefined,
      });
    } catch {
      return '';
    }
  };

  const displayedNotifications = filter === 'unread'
    ? notifications.filter((n) => !n.isRead)
    : notifications;

  return (
    <div style={{ maxWidth: '100%', margin: '0', padding: '0 2px 16px' }}>
      {/* Title Row with Action Buttons at the End (justify-between) */}
      <div className="admin-title-row" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%', marginBottom: '4px' }}>
        <h1
          className="admin-page-title"
          style={{
            margin: 0,
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px',
          }}
        >
          <span>Notifications</span>
          {unreadCount > 0 && (
            <span
              style={{
                fontSize: '0.64rem',
                backgroundColor: '#fee2e2',
                color: '#b91c1c',
                border: '1px solid #fecaca',
                padding: '1px 6px',
                borderRadius: '10px',
                fontWeight: 700,
              }}
            >
              {unreadCount} unread
            </span>
          )}
        </h1>

        <div className="admin-title-actions" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
          <button
            type="button"
            onClick={fetchNotifications}
            title="Refresh notifications"
            className="admin-action-btn-outline"
            aria-label="Refresh notifications"
          >
            <RefreshCw size={14} className={loading ? 'spin' : ''} />
          </button>
        </div>
      </div>
      <p className="admin-page-subtitle">
        Stay updated on menu submissions, appointment confirmations and changes to dietary preferences.
      </p>

      {/* Filter Tabs */}
      <div
        style={{
          display: 'flex',
          gap: '6px',
          borderBottom: '1px solid var(--color-border, #ece7de)',
          marginBottom: '10px',
          paddingBottom: '1px',
        }}
      >
        <button
          type="button"
          onClick={() => setFilter('all')}
          style={{
            padding: '5px 10px',
            borderRadius: '4px 4px 0 0',
            border: 'none',
            borderBottom: filter === 'all' ? '2px solid var(--color-primary, #2e3b12)' : '2px solid transparent',
            backgroundColor: 'transparent',
            color: filter === 'all' ? 'var(--color-primary, #2e3b12)' : '#716c62',
            fontSize: '0.74rem',
            fontWeight: filter === 'all' ? 700 : 500,
            cursor: 'pointer',
            transition: 'all 0.15s ease',
          }}
        >
          All ({totalCount})
        </button>
        <button
          type="button"
          onClick={() => setFilter('unread')}
          style={{
            padding: '5px 10px',
            borderRadius: '4px 4px 0 0',
            border: 'none',
            borderBottom: filter === 'unread' ? '2px solid var(--color-primary, #2e3b12)' : '2px solid transparent',
            backgroundColor: 'transparent',
            color: filter === 'unread' ? 'var(--color-primary, #2e3b12)' : '#716c62',
            fontSize: '0.74rem',
            fontWeight: filter === 'unread' ? 700 : 500,
            cursor: 'pointer',
            transition: 'all 0.15s ease',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '5px',
          }}
        >
          <span>Unread</span>
          {unreadCount > 0 && (
            <span
              style={{
                fontSize: '0.60rem',
                backgroundColor: '#dc2626',
                color: '#ffffff',
                padding: '0 5px',
                borderRadius: '8px',
                fontWeight: 700,
              }}
            >
              {unreadCount}
            </span>
          )}
        </button>
        {unreadCount > 0 && (
          <button
            type="button"
            onClick={handleMarkAllRead}
            disabled={actionLoading}
            style={{
              marginLeft: 'auto',
              padding: '5px 4px',
              border: 'none',
              backgroundColor: 'transparent',
              color: 'var(--color-primary, #2e3b12)',
              fontSize: '0.74rem',
              fontWeight: 600,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px',
              whiteSpace: 'nowrap',
              opacity: actionLoading ? 0.6 : 1,
            }}
          >
            <CheckCheck size={13} /> Mark All as Read
          </button>
        )}
      </div>

      {/* Notifications List */}
      {loading ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              style={{
                backgroundColor: '#ffffff',
                borderRadius: '4px',
                border: '1px solid var(--color-border, #ece7de)',
                padding: '10px 12px',
                display: 'flex',
                flexDirection: 'column',
                gap: '6px',
              }}
            >
              <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                <div style={{ width: '100px', height: '16px', backgroundColor: '#f0eee8', borderRadius: '3px' }} />
                <div style={{ width: '70px', height: '12px', backgroundColor: '#f5f3ed', borderRadius: '3px' }} />
              </div>
              <div style={{ width: '50%', height: '14px', backgroundColor: '#ede8df', borderRadius: '3px' }} />
              <div style={{ width: '85%', height: '11px', backgroundColor: '#f5f3ed', borderRadius: '3px' }} />
            </div>
          ))}
        </div>
      ) : displayedNotifications.length === 0 ? (
        <div
          style={{
            backgroundColor: '#ffffff',
            borderRadius: '4px',
            border: '1px solid var(--color-border, #ece7de)',
            padding: '24px 16px',
            textAlign: 'center',
            boxShadow: 'none',
          }}
        >
          <div
            style={{
              width: '38px',
              height: '38px',
              borderRadius: '50%',
              backgroundColor: '#f7f5ed',
              border: '1px solid #ede8df',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              margin: '0 auto 8px',
              color: 'var(--color-primary, #2e3b12)',
            }}
          >
            <Bell size={17} />
          </div>
          <h3 style={{ fontSize: '0.88rem', color: '#1a1814', margin: '0 0 4px', fontWeight: 600 }}>
            {filter === 'unread' ? 'No Unread Notifications' : 'No Notifications Yet'}
          </h3>
          <p style={{ fontSize: '0.74rem', color: 'var(--color-text-muted, #716c62)', margin: 0, maxWidth: '400px', marginLeft: 'auto', marginRight: 'auto' }}>
            {filter === 'unread'
              ? 'All notifications have been read. Switch to "All" to browse previous alerts.'
              : 'New notifications will appear here when clients submit or change a menu or update their dietary requirements.'}
          </p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          {displayedNotifications.map((notif) => {
            const isUnread = !notif.isRead;
            return (
              <div
                key={notif._id}
                onClick={() => handleCardClick(notif)}
                style={{
                  backgroundColor: isUnread ? '#fcfbf8' : '#ffffff',
                  borderRadius: '4px',
                  border: isUnread ? '1px solid #cbd5e1' : '1px solid var(--color-border, #ece7de)',
                  borderLeft: isUnread ? '3px solid var(--color-primary, #2e3b12)' : '1px solid var(--color-border, #ece7de)',
                  padding: '8px 12px',
                  cursor: 'pointer',
                  transition: 'all 0.15s ease',
                  position: 'relative',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.backgroundColor = '#f7f4ec';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.backgroundColor = isUnread ? '#fcfbf8' : '#ffffff';
                }}
              >
                {/* Header row: Preview badge, timestamp, unread dot */}
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '8px',
                    marginBottom: '4px',
                    flexWrap: 'wrap',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                    {/* Date / Time Preview Highlight Badge */}
                    {(notif.previewDate || notif.previewTime) && (
                      <span
                        style={{
                          fontSize: '0.66rem',
                          fontWeight: 700,
                          color: '#065f46',
                          backgroundColor: '#ecfdf5',
                          border: '1px solid #a7f3d0',
                          padding: '1.5px 6px',
                          borderRadius: '3px',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '3px',
                        }}
                      >
                        <Calendar size={10} color="#065f46" />
                        <span>{notif.previewDate}</span>
                        {notif.previewTime && <span>• {notif.previewTime}</span>}
                      </span>
                    )}

                    {isUnread && (
                      <span
                        style={{
                          fontSize: '0.60rem',
                          fontWeight: 700,
                          color: '#b91c1c',
                          backgroundColor: '#fee2e2',
                          border: '1px solid #fca5a5',
                          padding: '0.5px 5px',
                          borderRadius: '3px',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '3px',
                        }}
                      >
                        <span style={{ width: '4px', height: '4px', borderRadius: '50%', backgroundColor: '#dc2626' }} />
                        Unread
                      </span>
                    )}
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '4px', color: '#8c857b', fontSize: '0.68rem' }}>
                    <Clock size={10} />
                    <span>{formatTimestamp(notif.createdAt)}</span>
                  </div>
                </div>

                {/* Notification Title & Body */}
                <div style={{ marginBottom: notif.link ? '4px' : '0' }}>
                  <h4
                    style={{
                      fontSize: '0.82rem',
                      color: isUnread ? '#1a1814' : '#332f28',
                      fontWeight: isUnread ? 700 : 600,
                      margin: '0 0 2px',
                    }}
                  >
                    {notif.title}
                  </h4>
                  <p
                    style={{
                      fontSize: '0.74rem',
                      color: '#57534e',
                      lineHeight: 1.4,
                      margin: 0,
                    }}
                  >
                    {notif.message}
                  </p>
                </div>

                {/* Footer deep-link navigation hint */}
                {notif.link && (
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'flex-end',
                      alignItems: 'center',
                      gap: '3px',
                      fontSize: '0.70rem',
                      fontWeight: 600,
                      color: 'var(--color-primary, #2e3b12)',
                    }}
                  >
                    <span>View Details</span>
                    <ArrowRight size={11} />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
