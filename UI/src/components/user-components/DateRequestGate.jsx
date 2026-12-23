import React from 'react';
import { CalendarClock, MessageCircle } from 'lucide-react';
import { formatArrivalWindow, formatLocalDate } from '../../utils/formatters';
import { isMenuSubmitted } from '../../utils/menuState';

/**
 * Shown instead of the planner while Chef Missy has date requests switched off and no reservation is loaded:
 * either the client's reserved dates to choose from, or how to ask her for one.
 */
export default function DateRequestGate({ reservedVisits = [], whatsappLink = '', onPick }) {
  const hasReservations = reservedVisits.length > 0;
  return (
    <section
      style={{
        maxWidth: '560px',
        margin: '0 auto',
        padding: '32px 22px',
        borderRadius: '10px',
        border: '1px solid var(--color-border, #ece7de)',
        backgroundColor: '#ffffff',
        textAlign: 'center',
      }}
    >
      <CalendarClock size={34} color="var(--color-primary, #2e3b12)" strokeWidth={1.6} aria-hidden="true" />
      <h2 style={{ margin: '12px 0 6px', fontSize: '1.2rem', color: '#1a1814', fontFamily: 'var(--font-heading)' }}>
        {hasReservations ? 'Choose your reserved date' : 'No date reserved yet'}
      </h2>
      <p style={{ margin: '0 0 18px', fontSize: '0.86rem', lineHeight: 1.55, color: '#4a463e' }}>
        {hasReservations
          ? 'Chef Missy has reserved these dates for you. Choose one to plan its menu.'
          : 'Please contact Chef Missy to agree on a date and time. Once she reserves it for you, you’ll get a notification and can choose your dishes here.'}
      </p>

      {hasReservations && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '18px' }}>
          {reservedVisits.map((v) => (
            <button
              key={v._id}
              type="button"
              onClick={() => onPick(v)}
              style={{
                textAlign: 'left',
                minHeight: '44px',
                padding: '10px 14px',
                borderRadius: '6px',
                border: '1px solid var(--color-border, #dcd5ca)',
                backgroundColor: '#fbf9f5',
                cursor: 'pointer',
                fontFamily: 'inherit',
                fontSize: '0.82rem',
                color: '#1a1814',
              }}
            >
              <strong>{formatLocalDate(v.visitDate, { weekday: 'long', month: 'long', day: 'numeric' })}</strong>
              <span style={{ display: 'block', marginTop: '2px', fontSize: '0.74rem', color: '#595043' }}>
                {v.arrivalWindow ? `${formatArrivalWindow(v.arrivalWindow)} · ` : ''}
                {isMenuSubmitted(v) ? 'Menu submitted' : 'Menu not submitted yet'}
              </span>
            </button>
          ))}
        </div>
      )}

      {whatsappLink ? (
        <a
          href={whatsappLink}
          target="_blank"
          rel="noopener noreferrer"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '8px',
            minHeight: '44px',
            padding: '0 20px',
            borderRadius: '6px',
            textDecoration: 'none',
            fontSize: '0.84rem',
            fontWeight: 600,
            ...(hasReservations
              ? { color: 'var(--color-primary, #2e3b12)', border: '1px solid var(--color-border, #dcd5ca)' }
              : { color: '#ffffff', backgroundColor: 'var(--color-primary, #2e3b12)' }),
          }}
        >
          <MessageCircle size={17} aria-hidden="true" />
          {hasReservations ? 'Ask for an additional date on WhatsApp' : 'Contact Chef Missy on WhatsApp'}
        </a>
      ) : null}
    </section>
  );
}
