import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../../context/AuthContext';
import {
  ShieldCheck,
  ChefHat,
  Leaf,
  Clock,
  ArrowRight,
  Menu as MenuIcon,
  X as CloseIcon,
  User,
  LogIn,
  LogOut,
  ChevronDown,
  Sparkles,
  Heart,
  UserPlus,
  Calendar,
  MessageCircle,
  Users,
} from 'lucide-react';

// Public contact links shown in the footer. WhatsApp comes from Chef Missy's Booking settings (admin, Client
// Selections) and is hidden until she saves a number.
// TODO before launch: confirm the Instagram page with the client.
const CONTACT_LINKS = {
  instagram: 'https://www.instagram.com/privatechefmissy',
};

const InstagramIcon = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
    <rect x="3" y="3" width="18" height="18" rx="5" />
    <circle cx="12" cy="12" r="4" />
    <circle cx="17.5" cy="6.5" r="0.6" fill="currentColor" stroke="none" />
  </svg>
);

export default function PublicWebsite() {
  const whatsappHref = useQuery({ queryKey: ['/auth/config'], staleTime: Infinity }).data?.whatsappLink || '';
  const { user, logout } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [openFaq, setOpenFaq] = useState(null);

  // The page is intentionally static (client request): no scroll-triggered reveals, no moving images,
  // no scroll hijacking. Section "revealed" classes are applied from the first render.

  const toggleFaq = (index) => {
    setOpenFaq(openFaq === index ? null : index);
  };

  // Client-approved FAQ (Main Website PDF, WhatsApp version)
  const faqs = [
    {
      q: 'How does Chef Missy’s service work?',
      a: 'We agree on a date and plan your menu together. I prepare your dishes and pack them for you to enjoy at home.',
    },
    {
      q: 'Can you accommodate food allergies or dietary needs?',
      a: 'Please contact me before booking so we can discuss your needs. I may be unable to accommodate severe allergies.',
    },
    {
      q: 'Can family members choose different dishes?',
      a: 'Yes. Mix mains, sides, soups, desserts and children’s dishes. Use Special Requests for dishes outside the menu, ingredients to avoid or items you’d like packed separately.',
    },
    {
      q: 'How long can I keep the meals?',
      a: 'Storage times vary by dish and ingredients. I’ll provide guidance on storing and reheating each dish.',
    },
    {
      q: 'Do I need to commit to weekly bookings?',
      a: 'No long-term commitment is required. You can request regular or occasional bookings, subject to availability.',
    },
    {
      q: 'How do I make my first booking?',
      a: 'Contact me on WhatsApp to check availability and agree on a date. Then create your profile, choose your dishes and submit your menu for review.',
    },
    {
      q: 'Who buys the ingredients?',
      a: 'Once your menu is approved, you can view your shopping list in your account. You can buy the ingredients yourself or ask me to shop for an additional fee. Groceries are charged separately.',
    },
    {
      q: 'What is included?',
      a: 'We plan your menu together. I cook and pack up to seven dishes, including up to two marked “Extra Prep Time”. Choose 2 to 6 servings per dish. For more than 6 servings, please contact me.',
    },
    {
      q: 'How much does it cost?',
      a: 'Please share your location and your family’s needs on WhatsApp. I’ll confirm the service fee before you book. The fee excludes groceries and the optional shopping service.',
    },
    {
      q: 'Which areas of Dubai do you cover?',
      a: 'Send me your area or building name on WhatsApp so I can check availability for your location.',
    },
    {
      q: 'Can I change or cancel my booking?',
      a: 'Rescheduling requests must be made at least 24 hours in advance and are subject to availability. If no alternative slot is available, we will skip that week without a service charge. Any groceries already purchased will remain chargeable.',
    },
  ];

  const navSections = [
    { id: 'service', label: 'The Service', isPrimary: true },
    { id: 'how-it-works', label: 'How It Works', isPrimary: false },
    { id: 'faq', label: 'Questions', isPrimary: false },
  ];

  const prefersReducedMotion = () =>
    typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const scrollToTop = () => {
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
  };

  const scrollToSection = (sectionId, closeMobile = false) => {
    if (closeMobile) setMobileMenuOpen(false);
    const target = document.getElementById(sectionId);
    if (!target) return;
    target.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });
  };

  return (
    <div style={{ backgroundColor: '#ffffff', color: '#1a1814', minHeight: '100vh', overflowX: 'hidden', fontFamily: "var(--font-sans, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif)" }}>
      
      {/* =========================================================================
          Top Header Navigation (Floating Capsule per hero-design.png)
          ========================================================================= */}
      <div
        className="public-navbar-wrapper"
        style={{
          position: 'sticky',
          top: '12px',
          zIndex: 100,
          padding: '0 20px',
          margin: '0 auto',
          maxWidth: '1280px',
        }}
      >
        <header
          className="public-navbar-header"
          style={{
            backgroundColor: 'rgba(252, 249, 243, 0.39)',
            backdropFilter: 'blur(16px)',
            WebkitBackdropFilter: 'blur(16px)',
            borderRadius: '9999px',
            border: '1px solid rgba(220, 213, 202, 0.8)',
            boxShadow: '0 6px 24px rgba(0, 0, 0, 0.06)',
            padding: '3px 14px',
            minHeight: '48px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '10px',
            position: 'relative',
            zIndex: 2,
          }}
        >
          {/* Logo & Identity */}
          <Link
            to="/"
            onClick={(e) => {
              e.preventDefault();
              scrollToTop();
            }}
            className="navbar-brand-link"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              textDecoration: 'none',
              color: 'inherit',
              paddingLeft: '2px',
            }}
          >
            <div
              className="navbar-brand-logo-wrap"
              style={{
                width: '44px',
                height: '44px',
                borderRadius: '50%',
                overflow: 'hidden',
                clipPath: 'circle(50%)',
                backgroundColor: '#ffffff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0 2px 8px rgba(0, 0, 0, 0.08)',
                border: '1.5px solid #d9d2c5',
                flexShrink: 0,
              }}
            >
              <img
                src="/assets/logo-crest.png"
                alt="Chef Missy"
                className="navbar-brand-logo-img"
                style={{
                  width: '38px',
                  height: '38px',
                  objectFit: 'contain',
                  display: 'block',
                  mixBlendMode: 'multiply',
                }}
              />
            </div>
            <div>
              <span
                className="navbar-brand-title"
                style={{
                  fontFamily: "var(--font-heading, 'Playfair Display', Georgia, serif)",
                  fontSize: '1.02rem',
                  fontWeight: 700,
                  color: '#1c301d',
                  display: 'block',
                  lineHeight: 1.15,
                }}
              >
                Chef Missy
              </span>
              <span
                className="navbar-brand-subtitle"
                style={{
                  fontSize: '0.52rem',
                  letterSpacing: '1.4px',
                  color: '#716c62',
                  fontWeight: 600,
                  textTransform: 'uppercase',
                  display: 'block',
                }}
              >
                Private Chef Service
              </span>
            </div>
          </Link>

          {/* Thin vertical separator */}
          <div className="public-nav-divider" style={{ width: '1px', height: '18px', backgroundColor: '#dcd5ca', margin: '0 2px' }} />

          {/* Desktop Nav Links */}
          <nav className="public-desktop-nav" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            {navSections.map(({ id, label, isPrimary }) => (
              <button
                key={id}
                type="button"
                onClick={() => scrollToSection(id)}
                style={{
                  fontSize: '0.76rem',
                  color: isPrimary ? '#ffffff' : '#1c301d',
                  backgroundColor: isPrimary ? '#1e3320' : 'transparent',
                  padding: isPrimary ? '4px 12px' : '4px 9px',
                  borderRadius: isPrimary ? '9999px' : '6px',
                  border: 'none',
                  fontFamily: 'inherit',
                  fontWeight: 500,
                  cursor: 'pointer',
                }}
              >
                {label}
              </button>
            ))}
          </nav>

          {/* Action Buttons */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            {user ? (
              <div className="public-desktop-actions" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Link
                  to={user.role === 'admin' ? '/admin' : '/home'}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                    padding: '5px 13px',
                    backgroundColor: '#1e3320',
                    color: '#ffffff',
                    borderRadius: '9999px',
                    fontSize: '0.76rem',
                    fontWeight: 600,
                    textDecoration: 'none',
                  }}
                >
                  <User size={13} />
                  <span>Dashboard</span>
                  <ArrowRight size={13} />
                </Link>
                <button
                  type="button"
                  onClick={logout}
                  title="Sign out"
                  style={{
                    padding: '5px 8px',
                    backgroundColor: '#ffffff',
                    border: '1px solid #dcd5ca',
                    borderRadius: '9999px',
                    color: '#716c62',
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <LogOut size={13} />
                </button>
              </div>
            ) : (
              <div className="public-desktop-actions" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Link
                  to="/login"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                    padding: '5px 13px',
                    backgroundColor: '#f5f3ec',
                    color: '#1c301d',
                    border: '1px solid #dcd5ca',
                    borderRadius: '9999px',
                    fontSize: '0.76rem',
                    fontWeight: 600,
                    textDecoration: 'none',
                  }}
                >
                  <User size={12} />
                  <span>Sign In</span>
                </Link>

                <Link
                  to="/register"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                    padding: '5px 15px',
                    backgroundColor: '#1e3320',
                    color: '#ffffff',
                    border: '1px solid #1e3320',
                    borderRadius: '9999px',
                    fontSize: '0.76rem',
                    fontWeight: 600,
                    textDecoration: 'none',
                    boxShadow: '0 2px 10px rgba(30, 51, 32, 0.25)',
                  }}
                >
                  <span>Create Account</span>
                  <ArrowRight size={12} />
                </Link>
              </div>
            )}

            {/* Mobile Menu Button */}
            <button
              type="button"
              className="public-mobile-button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-expanded={mobileMenuOpen}
              style={{
                display: 'none',
                background: 'none',
                border: '1px solid #dcd5ca',
                borderRadius: '9999px',
                padding: '6px',
                color: '#1e3320',
                cursor: 'pointer',
              }}
              aria-label="Toggle Navigation"
            >
              {mobileMenuOpen ? <CloseIcon size={18} /> : <MenuIcon size={18} />}
            </button>
          </div>
        </header>

        {/* Mobile Navigation Overlay Dropdown (floats cleanly without shifting Hero; unfolds from top) */}
        <div
          aria-hidden={!mobileMenuOpen}
          className={`public-mobile-dropdown ${mobileMenuOpen ? 'is-open' : ''}`}
          style={{
            padding: '16px 20px',
            backgroundColor: 'rgba(255, 255, 255, 0.98)',
            backdropFilter: 'blur(16px)',
            WebkitBackdropFilter: 'blur(16px)',
            borderRadius: '16px',
            border: '1px solid #ece7de',
            boxShadow: '0 14px 32px rgba(20, 30, 12, 0.14)',
            display: 'flex',
            flexDirection: 'column',
            gap: '12px',
          }}
        >
          {navSections.map(({ id, label }) => (
            <button
              key={id}
              type="button"
              tabIndex={mobileMenuOpen ? 0 : -1}
              onClick={() => scrollToSection(id, true)}
              style={{
                fontSize: '0.9rem',
                color: '#1a1814',
                background: 'none',
                border: 'none',
                padding: '4px 0',
                textAlign: 'left',
                fontFamily: 'inherit',
                fontWeight: 500,
                cursor: 'pointer',
              }}
            >
              {label}
            </button>
          ))}
          <div style={{ paddingTop: '10px', borderTop: '1px solid #f0ede6', display: 'flex', gap: '8px' }}>
            {user ? (
              <>
                <Link
                  to={user.role === 'admin' ? '/admin' : '/home'}
                  tabIndex={mobileMenuOpen ? 0 : -1}
                  onClick={() => setMobileMenuOpen(false)}
                  style={{
                    flex: 1,
                    textAlign: 'center',
                    padding: '9px 12px',
                    borderRadius: '9999px',
                    backgroundColor: '#1e3320',
                    color: '#ffffff',
                    fontSize: '0.84rem',
                    fontWeight: 600,
                    textDecoration: 'none',
                  }}
                >
                  Dashboard
                </Link>
                <button
                  type="button"
                  tabIndex={mobileMenuOpen ? 0 : -1}
                  onClick={() => {
                    setMobileMenuOpen(false);
                    logout();
                  }}
                  style={{
                    padding: '9px 14px',
                    borderRadius: '9999px',
                    border: '1px solid #dcd5ca',
                    backgroundColor: '#ffffff',
                    color: '#1e3320',
                    fontSize: '0.84rem',
                    fontWeight: 600,
                    fontFamily: 'inherit',
                    cursor: 'pointer',
                  }}
                >
                  Sign Out
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  tabIndex={mobileMenuOpen ? 0 : -1}
                  onClick={() => setMobileMenuOpen(false)}
                  style={{
                    flex: 1,
                    textAlign: 'center',
                    padding: '9px',
                    borderRadius: '9999px',
                    border: '1px solid #dcd5ca',
                    backgroundColor: '#ffffff',
                    color: '#1e3320',
                    fontSize: '0.84rem',
                    fontWeight: 600,
                    textDecoration: 'none',
                  }}
                >
                  Sign In
                </Link>
                <Link
                  to="/register"
                  tabIndex={mobileMenuOpen ? 0 : -1}
                  onClick={() => setMobileMenuOpen(false)}
                  style={{
                    flex: 1,
                    textAlign: 'center',
                    padding: '9px',
                    borderRadius: '9999px',
                    backgroundColor: '#1e3320',
                    color: '#ffffff',
                    fontSize: '0.84rem',
                    fontWeight: 600,
                    textDecoration: 'none',
                  }}
                >
                  Create Account
                </Link>
              </>
            )}
          </div>
        </div>
      </div>

      {/* =========================================================================
          Hero: copy on the left, chef photo with curved edge on the right, rounded ribbon below
          ========================================================================= */}
      <section className="hv-hero">
        <img src="/assets/leaf.png" alt="" aria-hidden="true" className="hv-leaf hv-leaf-left" />

        <div className="hv-photo" aria-hidden="false">
          <span className="hv-photo-crescent" aria-hidden="true" />
          <span className="hv-photo-gold" aria-hidden="true" />
          <div className="hv-photo-clip">
            <img
              src="/assets/main-character.jpeg"
              alt="Chef Missy preparing fresh meals"
              loading="eager"
            />
          </div>
        </div>

        <div className="hv-inner">
          <div className="hv-copy">
            <div className="hv-kicker">
              <span>Private Chef Service</span>
              <span className="hv-kicker-line" aria-hidden="true" />
            </div>

            <h1 className="hv-heading">
              Less time cooking.
              <br />
              More time{' '}
              <span className="hv-fresh">
                together
                <svg viewBox="0 0 120 14" preserveAspectRatio="none" aria-hidden="true">
                  <path d="M3 9 C 30 3, 70 2, 117 6" />
                </svg>
              </span>
              {'.'}
            </h1>

            <p className="hv-body">
              I prepare meals to suit your family’s tastes, routines and dietary needs. Choose the
              dishes you love and tell me how you like them.
            </p>

            <div className="hv-actions">
              <button type="button" className="hv-btn-primary" onClick={() => scrollToSection('how-it-works')}>
                <span>How It Works</span>
                <ArrowRight size={16} />
              </button>
              {whatsappHref && (
                <a href={whatsappHref} target="_blank" rel="noopener noreferrer" className="hv-btn-link">
                  Contact Me on WhatsApp
                </a>
              )}
            </div>
          </div>
        </div>

        <div className="hv-ribbon-wrap">
          <div className="hv-ribbon">
            <img src="/assets/leaf.png" alt="" aria-hidden="true" className="hv-ribbon-leaf hv-ribbon-leaf-l" />
            <img src="/assets/leaf.png" alt="" aria-hidden="true" className="hv-ribbon-leaf hv-ribbon-leaf-r" />
            {[
              { Icon: ShieldCheck, title: 'Professional Chef', sub: 'Expert culinary care' },
              { Icon: Users, title: 'Personalised Menus', sub: 'Your family’s tastes' },
              { Icon: Heart, title: 'Made with Care', sub: 'Your family’s wellbeing' },
            ].map(({ Icon, title, sub }) => (
              <div key={title} className="hv-ribbon-item">
                <Icon size={22} strokeWidth={1.5} />
                <span>
                  <strong>{title}</strong>
                  <small>{sub}</small>
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* =========================================================================
          Our Commitment: headline on the left, framed family photo on a green block on the right
          ========================================================================= */}
      <section className="cm-section">
        {/* soft pale wave shapes on the white background */}
        <svg className="cm-waves" viewBox="0 0 1440 640" preserveAspectRatio="none" aria-hidden="true">
          <path d="M0 120 C 260 40, 520 60, 760 0 L 0 0 Z" fill="#f3f1e9" />
          <path d="M1440 0 L 1440 120 C 1300 70, 1160 90, 1000 40 C 940 22, 900 8, 880 0 Z" fill="#eef0e6" />
        </svg>
        {/* bottom wave: mirrored at the top of the next section so the two blend with no hard edge */}
        <svg className="cm-wave-bottom" viewBox="0 0 1440 170" preserveAspectRatio="none" aria-hidden="true">
          <path d="M0 170 L 0 0 C 240 50, 520 130, 900 90 C 1120 68, 1300 120, 1440 90 L 1440 170 Z" fill="#f4f2ea" />
        </svg>
        <img src="/assets/leaf.png" alt="" aria-hidden="true" className="cm-leaf cm-leaf-bl" />

        <div className="cm-layout">
          <div className="cm-copy">
            <div className="cm-kicker">
              <span>Our Commitment</span>
              <span className="cm-kicker-line" aria-hidden="true" />
            </div>
            <h2 className="cm-heading">
              Delicious meals. More time for mums.
              <br />
              More smiles for the whole{' '}
              <span className="cm-italic">
                family
                <svg viewBox="0 0 160 16" preserveAspectRatio="none" aria-hidden="true">
                  <path d="M2 12 C 40 4, 100 2, 158 7" />
                </svg>
              </span>
              .
            </h2>
            <p className="cm-caption">Chef Missy’s original recipes bring something special to your everyday meals.</p>
            <p className="cm-caption">
              I thoughtfully prepare a week’s worth of delicious meals for busy families in Dubai, giving you more time to enjoy
              together.
            </p>
          </div>

          <div className="cm-visual">
            <span className="cm-green-block" aria-hidden="true" />
            <figure className="cm-frame">
              <img
                src="/assets/family.jpeg"
                alt="A family sharing dishes served from glass containers at the table"
                loading="lazy"
              />
            </figure>
            <img src="/assets/leaf.png" alt="" aria-hidden="true" className="cm-leaf cm-leaf-tr" />
          </div>
        </div>
      </section>

      {/* =========================================================================
          The Service Pillars: Problem to Solution
          ========================================================================= */}
      <section
        id="service"
        className="service-section service-revealed"
        style={{
          padding: '56px 24px 64px',
          backgroundColor: '#ffffff',
          position: 'relative',
          overflow: 'hidden',
          isolation: 'isolate',
        }}
      >
        {/* Expanding circle stage: starts as olive dot (30% -> 100%), opens into botanical cream canvas */}
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            inset: 0,
            background: 'linear-gradient(180deg, #faf7ef 0%, #f5f0e2 52%, #f8f4ea 100%)',
            pointerEvents: 'none',
            zIndex: 1,
          }}
        >
          {/* Mirror of the previous section's bottom wave (same colour and height, flipped) */}
          <svg className="service-wave-top" viewBox="0 0 1440 170" preserveAspectRatio="none" aria-hidden="true">
            <path d="M0 0 L 0 170 C 240 120, 520 40, 900 80 C 1120 102, 1300 50, 1440 80 L 1440 0 Z" fill="#f4f2ea" />
          </svg>
          {/* Ambient soft blurred botanical leaf shadows matching reference */}
          <img
            src="/assets/leaf.png"
            alt=""
            style={{
              position: 'absolute',
              top: '-18px',
              left: '50px',
              width: '270px',
              transform: 'rotate(24deg)',
              opacity: 0.08,
              filter: 'blur(7px) brightness(0.2)',
              pointerEvents: 'none',
              userSelect: 'none',
            }}
          />
          <img
            src="/assets/leaf.png"
            alt=""
            style={{
              position: 'absolute',
              top: '130px',
              left: '-20px',
              width: '215px',
              transform: 'rotate(54deg)',
              opacity: 0.06,
              filter: 'blur(9px) brightness(0.2)',
              pointerEvents: 'none',
              userSelect: 'none',
            }}
          />
          <img
            src="/assets/leaf.png"
            alt=""
            style={{
              position: 'absolute',
              bottom: '80px',
              right: '-32px',
              width: '320px',
              transform: 'rotate(-18deg) scaleX(-1)',
              opacity: 0.09,
              filter: 'blur(6px) brightness(0.25)',
              pointerEvents: 'none',
              userSelect: 'none',
            }}
          />

          {/* Top-right dark olive wave + cream shade crescent (anchored top-right so tall mobile never stretches behind centered copy) */}
          <svg
            viewBox="0 0 476 298"
            preserveAspectRatio="none"
            className="service-corner-curves-svg service-top-curve-svg"
            style={{
              position: 'absolute',
              top: 0,
              right: 0,
              width: '33.0556%',
              height: 'clamp(56px, 20.7vw, 298px)',
              display: 'block',
              pointerEvents: 'none',
            }}
          >
            <defs>
              <linearGradient id="serviceTopShadeGrad" x1="15%" y1="0%" x2="90%" y2="100%">
                <stop offset="0%" stopColor="#efe7d6" stopOpacity="0.58" />
                <stop offset="55%" stopColor="#e6dac4" stopOpacity="0.88" />
                <stop offset="100%" stopColor="#ddd0b8" stopOpacity="0.62" />
              </linearGradient>
              <linearGradient id="serviceTopGreenGrad" x1="15%" y1="0%" x2="90%" y2="100%">
                <stop offset="0%" stopColor="#26401c" />
                <stop offset="55%" stopColor="#2d4821" />
                <stop offset="100%" stopColor="#1e3416" />
              </linearGradient>
              <filter id="serviceCurveShadow" x="-15%" y="-15%" width="130%" height="140%">
                <feDropShadow dx="-2" dy="6" stdDeviation="8" floodColor="#182411" floodOpacity="0.16" />
              </filter>
            </defs>

            {/* Top-Right Cream Shade Arc Crescent */}
            <path
              d="M 41 0 C 104 142, 224 278, 476 298 L 476 0 Z"
              fill="url(#serviceTopShadeGrad)"
            />

            {/* Top-Right Deep Olive Curved Shape */}
            <path
              d="M 0 0 C 90 62, 170 162, 282 164 C 358 165, 420 152, 476 156 L 476 0 Z"
              fill="url(#serviceTopGreenGrad)"
              filter="url(#serviceCurveShadow)"
            />
          </svg>

          {/* Bottom-left deep olive hill (matches Section 4 inverted seam height & width at all viewports) */}
          <svg
            viewBox="0 0 428 168"
            preserveAspectRatio="none"
            className="service-corner-curves-svg service-bottom-curve-svg"
            style={{
              position: 'absolute',
              bottom: 0,
              left: 0,
              width: '29.7222%',
              height: 'clamp(48px, 11.67vw, 168px)',
              display: 'block',
              pointerEvents: 'none',
            }}
          >
            <defs>
              <linearGradient id="serviceBottomGreenGrad" x1="0%" y1="0%" x2="85%" y2="100%">
                <stop offset="0%" stopColor="#3b542a" />
                <stop offset="45%" stopColor="#2b431f" />
                <stop offset="100%" stopColor="#1e3316" />
              </linearGradient>
            </defs>
            <path
              d="M 0 0 C 134 30, 314 92, 428 168 L 0 168 Z"
              fill="url(#serviceBottomGreenGrad)"
            />
            <path
              d="M 0 44 C 94 76, 166 120, 234 168 L 0 168 Z"
              fill="#ffffff"
              opacity="0.06"
            />
          </svg>

          {/* Olive fill wash: makes growing/shrinking dot solid olive #485c24, parts cleanly when 100% visible */}
          <div
            className="service-olive-wash"
            style={{
              position: 'absolute',
              inset: 0,
              backgroundColor: '#485c24',
              pointerEvents: 'none',
            }}
          />
        </div>

        {/* Crisp Corner Foliage Branches (Top-Left, Top-Right, Bottom-Right overlapping Card 3 corner) */}
        <img
          src="/assets/leaf.png"
          alt=""
          aria-hidden="true"
          className="service-corner-branch service-corner-branch-tl"
          style={{
            position: 'absolute',
            top: '-22px',
            left: '-38px',
            width: '240px',
            pointerEvents: 'none',
            userSelect: 'none',
            zIndex: 3,
            filter: 'brightness(0.88) contrast(1.12) saturate(0.86) drop-shadow(0 12px 20px rgba(24, 34, 14, 0.22))',
          }}
        />
        <img
          src="/assets/leaf.png"
          alt=""
          aria-hidden="true"
          className="service-corner-branch service-corner-branch-tr"
          style={{
            position: 'absolute',
            top: '-30px',
            right: '-28px',
            width: '255px',
            pointerEvents: 'none',
            userSelect: 'none',
            zIndex: 3,
            filter: 'brightness(0.88) contrast(1.12) saturate(0.86) drop-shadow(0 12px 22px rgba(16, 26, 10, 0.34))',
          }}
        />
        <img
          src="/assets/leaf.png"
          alt=""
          aria-hidden="true"
          className="service-corner-branch service-corner-branch-br"
          style={{
            position: 'absolute',
            bottom: '8px',
            right: '-42px',
            width: '230px',
            pointerEvents: 'none',
            userSelect: 'none',
            zIndex: 4,
            filter: 'brightness(0.88) contrast(1.12) saturate(0.86) drop-shadow(0 14px 24px rgba(20, 30, 12, 0.28))',
          }}
        />

        <div
          style={{
            maxWidth: '1160px',
            margin: '0 auto',
            position: 'relative',
            zIndex: 3,
          }}
        >
          <div style={{ textAlign: 'center', marginBottom: '36px' }}>
            {/* Eyebrow flanked by tapered horizontal lines */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '14px',
                marginBottom: '12px',
              }}
            >
              <span
                aria-hidden="true"
                className="service-divider-line service-divider-line-left"
                style={{
                  width: '92px',
                  height: '1px',
                  background: 'linear-gradient(90deg, transparent, #62744a)',
                }}
              />
              <span className="service-reveal-line-mask">
                <span
                  className="service-eyebrow service-reveal-step service-step-0"
                  style={{ fontSize: '0.75rem', letterSpacing: '1.8px', color: '#2b3b19', fontWeight: 600, textTransform: 'uppercase' }}
                >
                  The Private Chef Difference
                </span>
              </span>
              <span
                aria-hidden="true"
                className="service-divider-line service-divider-line-right"
                style={{
                  width: '92px',
                  height: '1px',
                  background: 'linear-gradient(90deg, #62744a, transparent)',
                }}
              />
            </div>

            <h2
              className="service-heading"
              style={{
                fontFamily: "var(--font-heading, 'Playfair Display', Georgia, serif)",
                fontSize: 'clamp(1.95rem, 3.1vw, 2.55rem)',
                lineHeight: 1.2,
                color: '#172010',
                margin: '0 0 14px',
                fontWeight: 600,
              }}
            >
              <span className="service-reveal-line-mask">
                <span className="service-reveal-step service-step-1">
                  Home cooking that <span style={{ color: '#455c24', fontStyle: 'italic', fontWeight: 500 }}>fits your family</span>
                </span>
              </span>
            </h2>

            {/* Centered olive sprig divider */}
            <div
              className="service-reveal-step service-step-6"
              aria-hidden="true"
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '12px',
                marginTop: '18px',
              }}
            >
              <span
                className="service-sprig-line"
                style={{
                  width: '88px',
                  height: '1px',
                  background: 'linear-gradient(90deg, transparent, rgba(160, 146, 108, 0.7))',
                }}
              />
              <img
                src="/assets/leaf.png"
                alt=""
                style={{
                  width: '28px',
                  height: 'auto',
                  transform: 'rotate(12deg)',
                  filter: 'brightness(0.85) contrast(1.1) saturate(0.9)',
                  display: 'block',
                }}
              />
              <span
                className="service-sprig-line"
                style={{
                  width: '88px',
                  height: '1px',
                  background: 'linear-gradient(90deg, rgba(160, 146, 108, 0.7), transparent)',
                }}
              />
            </div>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(3, 1fr)',
              gap: '24px',
            }}
            className="public-pillars-grid"
          >
            {[
              {
                Icon: Leaf,
                title: 'Your ingredients',
                desc: 'You can shop using the list I provide, or let me take care of the grocery shopping for you.',
                note: '* Additional charges apply.',
                img: '/assets/service-card-farm.jpg',
                imgWidth: '94%',
                imgBottom: '-4px',
                imgRight: '-2px',
                cardStep: 7,
                titleStep: 8,
                descStep: 9,
              },
              {
                Icon: Heart,
                title: 'Meals for the whole family',
                desc: 'Choose dishes for adults and children, with portions and flavours that suit your family. Let me know if you’d like anything prepared or packed separately.',
                img: '/assets/service-card-portions.jpg',
                imgWidth: '88%',
                imgBottom: '-26px',
                imgRight: '-12px',
                cardStep: 8,
                titleStep: 9,
                descStep: 10,
              },
              {
                Icon: ShieldCheck,
                title: 'Food allergies and preferences',
                desc: 'Please share any allergies or dietary needs before booking. I’ll discuss them with you. I may be unable to accommodate severe allergies.',
                img: '/assets/service-card-allergen.jpg',
                imgWidth: '92%',
                imgBottom: '-2px',
                imgRight: '-2px',
                cardStep: 9,
                titleStep: 10,
                descStep: 11,
              },
            ].map(({ Icon, title, desc, note, img, imgWidth, imgBottom, imgRight, cardStep, titleStep, descStep }) => (
              <div
                key={title}
                className={`service-pillar-card service-reveal-card service-reveal-step service-step-${cardStep}`}
                style={{
                  background: 'linear-gradient(165deg, #fdfcf8 0%, #f8f4ea 100%)',
                  borderRadius: '14px',
                  padding: '28px 26px 104px',
                  border: '1px solid rgba(208, 200, 180, 0.85)',
                  boxShadow: '0 12px 28px rgba(34, 42, 22, 0.08), 0 2px 6px rgba(34, 42, 22, 0.04)',
                  position: 'relative',
                  overflow: 'hidden',
                }}
              >
                {/* Faint top-right botanical leaf watermark inside card */}
                <img
                  src="/assets/leaf.png"
                  alt=""
                  aria-hidden="true"
                  style={{
                    position: 'absolute',
                    top: '-16px',
                    right: '-24px',
                    width: '150px',
                    opacity: 0.14,
                    transform: 'rotate(-18deg)',
                    filter: 'saturate(0.6) brightness(1.02)',
                    pointerEvents: 'none',
                    userSelect: 'none',
                  }}
                />

                {/* Generated photorealistic culinary corner image */}
                <img
                  src={img}
                  alt=""
                  aria-hidden="true"
                  loading="eager"
                  decoding="sync"
                  className="service-pillar-photo"
                  style={{
                    position: 'absolute',
                    right: imgRight,
                    bottom: imgBottom,
                    width: imgWidth,
                    height: 'auto',
                    pointerEvents: 'none',
                    userSelect: 'none',
                    zIndex: 0,
                    mixBlendMode: 'multiply',
                    WebkitMaskImage: 'radial-gradient(ellipse 84% 78% at 82% 88%, #000 42%, rgba(0,0,0,0.8) 62%, transparent 90%)',
                    maskImage: 'radial-gradient(ellipse 84% 78% at 82% 88%, #000 42%, rgba(0,0,0,0.8) 62%, transparent 90%)',
                  }}
                />

                <div style={{ position: 'relative', zIndex: 1 }}>
                  <div
                    className="service-pillar-icon"
                    style={{
                      width: '44px',
                      height: '44px',
                      borderRadius: '11px',
                      backgroundColor: '#e7ebda',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: '#2b411c',
                      marginBottom: '20px',
                    }}
                  >
                    <Icon size={21} strokeWidth={1.7} />
                  </div>
                  <div className="service-reveal-line-mask" style={{ marginBottom: '6px' }}>
                    <h3
                      className={`service-pillar-title service-reveal-step service-step-${titleStep}`}
                      style={{
                        fontFamily: "var(--font-heading, 'Playfair Display', Georgia, serif)",
                        fontSize: '1.22rem',
                        color: '#192212',
                        margin: 0,
                        fontWeight: 600,
                      }}
                    >
                      {title}
                    </h3>
                  </div>
                  <div className="service-reveal-line-mask">
                    <p
                      className={`service-pillar-desc service-reveal-step service-step-${descStep}`}
                      style={{ fontSize: '0.845rem', color: '#5b564c', lineHeight: 1.52, margin: 0 }}
                    >
                      {desc}
                      {note && <small style={{ display: 'block', marginTop: '6px', fontSize: '0.74rem' }}>{note}</small>}
                    </p>
                  </div>
                </div>

                {/* Bottom-left short olive accent bar */}
                <span
                  aria-hidden="true"
                  className="service-pillar-bar"
                  style={{
                    position: 'absolute',
                    left: '26px',
                    bottom: '28px',
                    width: '66px',
                    height: '1.5px',
                    backgroundColor: '#6f8150',
                    opacity: 0.65,
                    zIndex: 1,
                  }}
                />
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* =========================================================================
          How It Works: 3 Steps
          ========================================================================= */}
      <section
        id="how-it-works"
        className="how-section steps-revealed"
        style={{
          padding: '60px 24px 68px',
          background: 'linear-gradient(180deg, #f8f4ea 0%, #f6f2e5 55%, #f9f6ed 100%)',
          borderBottom: '1px solid #ece7de',
          position: 'relative',
          overflow: 'hidden',
          isolation: 'isolate',
        }}
      >
        {/* Soft blurred ambient leaf shadows */}
        <img
          src="/assets/leaf.png"
          alt=""
          aria-hidden="true"
          style={{
            position: 'absolute',
            top: '90px',
            left: '28px',
            width: '230px',
            transform: 'rotate(42deg)',
            opacity: 0.06,
            filter: 'blur(7px) brightness(0.25)',
            pointerEvents: 'none',
            userSelect: 'none',
            zIndex: 0,
          }}
        />
        <img
          src="/assets/leaf.png"
          alt=""
          aria-hidden="true"
          style={{
            position: 'absolute',
            top: '20px',
            right: '60px',
            width: '210px',
            transform: 'rotate(-24deg) scaleX(-1)',
            opacity: 0.05,
            filter: 'blur(8px) brightness(0.25)',
            pointerEvents: 'none',
            userSelect: 'none',
            zIndex: 0,
          }}
        />

        {/* Top-left deep olive inverted curve (mirrors Section 3 bottom-left seam seamlessly) */}
        <svg
          viewBox="0 0 428 168"
          preserveAspectRatio="none"
          className="how-corner-curves-svg how-top-curve-svg"
          aria-hidden="true"
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            width: '29.7222%',
            height: 'clamp(48px, 11.67vw, 168px)',
            display: 'block',
            pointerEvents: 'none',
            zIndex: 0,
          }}
        >
          <defs>
            <linearGradient id="howTopGreenGrad" x1="0%" y1="100%" x2="85%" y2="0%">
              <stop offset="0%" stopColor="#3b542a" />
              <stop offset="45%" stopColor="#2b431f" />
              <stop offset="100%" stopColor="#1e3316" />
            </linearGradient>
          </defs>
          <path
            d="M 0 0 L 428 0 C 314 76, 134 138, 0 168 Z"
            fill="url(#howTopGreenGrad)"
          />
          <path
            d="M 0 0 L 234 0 C 166 48, 94 92, 0 124 Z"
            fill="#ffffff"
            opacity="0.06"
          />
        </svg>

        {/* Bottom-right soft warm cream hill */}
        <svg
          viewBox="0 0 700 126"
          preserveAspectRatio="none"
          className="how-corner-curves-svg how-bottom-cream-svg"
          aria-hidden="true"
          style={{
            position: 'absolute',
            bottom: 0,
            right: 0,
            width: '48.6111%',
            height: 'clamp(50px, 8.75vw, 126px)',
            display: 'block',
            pointerEvents: 'none',
            zIndex: 0,
          }}
        >
          <defs>
            <linearGradient id="howBottomCreamGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#efe8d6" stopOpacity="0.65" />
              <stop offset="100%" stopColor="#e5dbc3" stopOpacity="0.52" />
            </linearGradient>
          </defs>
          <path
            d="M 0 126 C 210 24, 480 0, 700 26 L 700 126 Z"
            fill="url(#howBottomCreamGrad)"
          />
        </svg>

        {/* Bottom-left deep olive curve & accent line */}
        <svg
          viewBox="0 0 496 168"
          preserveAspectRatio="none"
          className="how-corner-curves-svg how-bottom-left-svg"
          aria-hidden="true"
          style={{
            position: 'absolute',
            bottom: 0,
            left: 0,
            width: '34.4444%',
            height: 'clamp(56px, 11.67vw, 168px)',
            display: 'block',
            pointerEvents: 'none',
            zIndex: 0,
          }}
        >
          <defs>
            <linearGradient id="howBottomGreenGrad" x1="0%" y1="0%" x2="90%" y2="100%">
              <stop offset="0%" stopColor="#354d26" />
              <stop offset="55%" stopColor="#263d1b" />
              <stop offset="100%" stopColor="#1b2d13" />
            </linearGradient>
          </defs>
          <path
            d="M 0 14 C 48 22, 92 38, 125 62 L 0 62 Z"
            fill="#e3d8c1"
            opacity="0.65"
          />
          <path
            d="M 0 12 C 142 0, 314 96, 496 168"
            fill="none"
            stroke="#738354"
            strokeWidth="1.25"
            opacity="0.65"
          />
          <path
            d="M 0 34 C 136 22, 294 112, 464 168 L 0 168 Z"
            fill="url(#howBottomGreenGrad)"
          />
        </svg>

        {/* Crisp corner foliage branches (/assets/leaf.png) */}
        <img
          src="/assets/leaf.png"
          alt=""
          aria-hidden="true"
          className="how-corner-branch how-corner-branch-tl"
          style={{
            position: 'absolute',
            top: '28px',
            left: '-40px',
            width: '215px',
            pointerEvents: 'none',
            userSelect: 'none',
            zIndex: 1,
            filter: 'brightness(0.88) contrast(1.12) saturate(0.86) drop-shadow(0 12px 20px rgba(24, 34, 14, 0.2))',
          }}
        />
        <img
          src="/assets/leaf.png"
          alt=""
          aria-hidden="true"
          className="how-corner-branch how-corner-branch-tr"
          style={{
            position: 'absolute',
            top: '8px',
            right: '-42px',
            width: '230px',
            pointerEvents: 'none',
            userSelect: 'none',
            zIndex: 1,
            filter: 'brightness(0.88) contrast(1.12) saturate(0.86) drop-shadow(0 12px 20px rgba(24, 34, 14, 0.22))',
          }}
        />
        <img
          src="/assets/leaf.png"
          alt=""
          aria-hidden="true"
          className="how-corner-branch how-corner-branch-br"
          style={{
            position: 'absolute',
            bottom: '-34px',
            right: '-24px',
            width: '245px',
            pointerEvents: 'none',
            userSelect: 'none',
            zIndex: 2,
            filter: 'brightness(0.88) contrast(1.12) saturate(0.86) drop-shadow(0 14px 22px rgba(24, 34, 14, 0.24))',
          }}
        />

        <div style={{ maxWidth: '1120px', margin: '0 auto', position: 'relative', zIndex: 2 }}>
          {/* Header Block: Chef Hat flanked by lines -> SERVICE OVERVIEW -> Headline -> Subtitle -> Short dash */}
          <div style={{ textAlign: 'center', marginBottom: '68px' }}>
            <div
              className="how-reveal-step how-step-0"
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '18px',
                marginBottom: '10px',
              }}
            >
              <span
                aria-hidden="true"
                className="how-divider-line how-divider-line-left"
                style={{
                  width: '132px',
                  height: '1px',
                  background: 'linear-gradient(90deg, transparent, #6f7d57)',
                }}
              />
              <ChefHat size={27} strokeWidth={1.6} color="#2d401e" />
              <span
                aria-hidden="true"
                className="how-divider-line how-divider-line-right"
                style={{
                  width: '132px',
                  height: '1px',
                  background: 'linear-gradient(90deg, #6f7d57, transparent)',
                }}
              />
            </div>

            <span
              className="how-eyebrow how-reveal-step how-step-1"
              style={{
                display: 'block',
                fontSize: '0.78rem',
                letterSpacing: '3px',
                color: '#384923',
                fontWeight: 600,
                textTransform: 'uppercase',
              }}
            >
              Service Overview
            </span>

            <h2
              className="how-heading how-reveal-step how-step-2"
              style={{
                fontFamily: "var(--font-heading, 'Playfair Display', Georgia, serif)",
                fontSize: 'clamp(1.95rem, 3.2vw, 2.6rem)',
                lineHeight: 1.22,
                color: '#182012',
                margin: '10px 0 12px',
                fontWeight: 500,
                textWrap: 'balance',
              }}
            >
              How your{' '}
              <span style={{ fontStyle: 'italic', color: '#455c24', fontWeight: 500 }}>
                meal prep
              </span>{' '}
              works
            </h2>

            <p
              className="how-subtitle how-reveal-step how-step-3"
              style={{
                fontSize: '0.9375rem',
                color: '#5a554c',
                maxWidth: '540px',
                margin: '0 auto',
                lineHeight: 1.5,
                textWrap: 'pretty',
              }}
            >
              Three simple steps, from your family’s preferences to freshly prepared meals.
            </p>

            <span
              aria-hidden="true"
              className="how-reveal-step how-step-3"
              style={{
                display: 'block',
                width: '48px',
                height: '1.5px',
                backgroundColor: '#566838',
                opacity: 0.72,
                margin: '16px auto 0',
              }}
            />
          </div>

          {/* 3 Scalloped Step Cards + Connecting Arches */}
          <div style={{ position: 'relative' }}>
            {/* Dual curved arches connecting Badge 1 -> Badge 2 -> Badge 3 */}
            <svg
              viewBox="0 0 1120 72"
              preserveAspectRatio="none"
              className="how-steps-arches-svg"
              aria-hidden="true"
              style={{
                position: 'absolute',
                top: '-34px',
                left: 0,
                width: '100%',
                height: '72px',
                pointerEvents: 'none',
                zIndex: 0,
                overflow: 'visible',
              }}
            >
              <path
                d="M 177 26 Q 368 -4 560 26"
                fill="none"
                stroke="#788858"
                strokeWidth="1.2"
                className="how-arch-path"
              />
              <path
                d="M 560 26 Q 752 -4 943 26"
                fill="none"
                stroke="#788858"
                strokeWidth="1.2"
                className="how-arch-path how-arch-2"
              />
            </svg>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(3, 1fr)',
                gap: '28px',
                position: 'relative',
                zIndex: 1,
              }}
              className="public-steps-grid"
            >
              {[
                {
                  num: '1',
                  title: 'Tell me about your family',
                  desc: 'Contact me on WhatsApp to check availability, then create your profile and share your family’s preferences and dietary needs.',
                  stepIdx: 4,
                  icon: <UserPlus size={29} strokeWidth={1.6} color="#2d401e" />,
                },
                {
                  num: '2',
                  title: 'Plan your menu',
                  desc: 'Select your preferred date at least 48 hours in advance. Choose up to seven dishes, add any special requests and submit your menu for my review.',
                  stepIdx: 5,
                  icon: <Calendar size={28} strokeWidth={1.6} color="#2d401e" />,
                },
                {
                  num: '3',
                  title: 'I’ll come to your home',
                  desc: 'Once your menu is approved, your shopping list will be available in your account. I’ll visit your home to prepare and pack your meals.',
                  stepIdx: 6,
                  icon: (
                    <svg
                      width="30"
                      height="30"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="#2d401e"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <circle cx="12" cy="12" r="9" />
                      <path d="M7.8 8v2.2a1.45 1.45 0 0 0 2.9 0V8" />
                      <path d="M9.25 8v8.5" />
                      <path d="M14.75 8v8.5" />
                      <path d="M14.75 8c1.25 0 1.75 1.2 1.75 2.7 0 1.1-.6 1.8-1.75 1.8" />
                    </svg>
                  ),
                },
              ].map(({ num, title, desc, stepIdx, icon }) => (
                <div
                  key={num}
                  className={`how-step-card how-reveal-step how-step-${stepIdx}`}
                  style={{
                    backgroundColor: '#fdfcf8',
                    borderRadius: '14px',
                    padding: '32px 26px 34px',
                    border: '1px solid rgba(208, 200, 180, 0.85)',
                    borderBottom: '2px solid rgba(68, 88, 34, 0.45)',
                    boxShadow: '0 10px 26px rgba(34, 42, 22, 0.08), 0 2px 6px rgba(34, 42, 22, 0.04)',
                    position: 'relative',
                    textAlign: 'center',
                  }}
                >
                  {/* Smooth scalloped curved top crown around step badge */}
                  <svg
                    viewBox="0 0 216 24"
                    aria-hidden="true"
                    style={{
                      position: 'absolute',
                      top: '-22px',
                      left: '50%',
                      transform: 'translateX(-50%)',
                      width: '216px',
                      height: '24px',
                      pointerEvents: 'none',
                      zIndex: 1,
                    }}
                  >
                    <path
                      d="M 0 23 C 46 23, 66 2, 108 2 C 150 2, 170 23, 216 23 L 216 25 L 0 25 Z"
                      fill="#fdfcf8"
                    />
                    <path
                      d="M 0 23 C 46 23, 66 2, 108 2 C 150 2, 170 23, 216 23"
                      fill="none"
                      stroke="rgba(208, 200, 180, 0.85)"
                      strokeWidth="1.2"
                    />
                  </svg>

                  {/* Circular solid olive step number badge straddling crown */}
                  <div
                    style={{
                      position: 'absolute',
                      top: '-26px',
                      left: '50%',
                      transform: 'translateX(-50%)',
                      width: '36px',
                      height: '36px',
                      borderRadius: '50%',
                      backgroundColor: '#2d411c',
                      color: '#ffffff',
                      fontFamily: "var(--font-heading, 'Playfair Display', Georgia, serif)",
                      fontSize: '1.05rem',
                      fontWeight: 600,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      boxShadow: '0 4px 10px rgba(26, 38, 16, 0.22)',
                      zIndex: 3,
                    }}
                  >
                    {num}
                  </div>

                  {/* Soft warm cream circle icon pedestal */}
                  <div
                    className="how-pedestal"
                    style={{
                      width: '74px',
                      height: '74px',
                      borderRadius: '50%',
                      backgroundColor: '#efe9d8',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      margin: '4px auto 20px',
                      position: 'relative',
                      zIndex: 2,
                    }}
                  >
                    {icon}
                  </div>

                  <h4
                    className="how-step-title"
                    style={{
                      fontFamily: "var(--font-heading, 'Playfair Display', Georgia, serif)",
                      fontSize: '1.22rem',
                      color: '#192112',
                      margin: '0 0 10px',
                      fontWeight: 600,
                    }}
                  >
                    {title}
                  </h4>
                  <p className="how-step-desc" style={{ fontSize: '0.84rem', color: '#5b564c', lineHeight: 1.55, margin: 0 }}>
                    {desc}
                  </p>
                </div>
              ))}
            </div>

            {/* Preparation times: framed photo on a green block (mirrors Our Commitment) + text */}
            <div className="how-visit-note">
              <div className="how-visit-visual">
                <span className="how-visit-green" aria-hidden="true" />
                <figure className="how-visit-frame">
                  <img
                    src="/assets/main-char-2.jpeg"
                    alt="Chef Missy portioning freshly cooked dishes into glass containers"
                    loading="lazy"
                  />
                </figure>
              </div>
              <div className="how-visit-copy">
                <div className="cm-kicker">
                  <span>Good to Know</span>
                  <span className="cm-kicker-line" aria-hidden="true" />
                </div>
                <h3 className="how-visit-heading">
                  Preparation{' '}
                  <span className="cm-italic">
                    times
                    <svg viewBox="0 0 160 16" preserveAspectRatio="none" aria-hidden="true">
                      <path d="M2 12 C 40 4, 100 2, 158 7" />
                    </svg>
                  </span>
                </h3>
                <p className="how-visit-caption">
                  Most meals are prepared in the morning, from 10:00 AM. Afternoon slots from 3:00 PM can be arranged
                  in advance, subject to availability.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =========================================================================
          FAQ Section: Objection Handling
          ========================================================================= */}
      <section id="faq" className="faq-section" style={{ padding: '56px 24px', backgroundColor: '#ffffff', borderBottom: '1px solid #ece7de' }}>
        <div style={{ maxWidth: '820px', margin: '0 auto' }}>
          <div className="faq-header" style={{ textAlign: 'center', marginBottom: '48px' }}>
            <span className="faq-eyebrow" style={{ fontSize: '0.75rem', letterSpacing: '1.5px', color: '#716c62', fontWeight: 600, textTransform: 'uppercase' }}>
              Clear Answers
            </span>
            <h2
              className="faq-heading"
              style={{
                fontFamily: "var(--font-heading, 'Playfair Display', Georgia, serif)",
                fontSize: 'clamp(1.55rem, 3.2vw, 2.25rem)',
                color: '#2c3917',
                margin: '8px 0 12px',
                fontWeight: 600,
                textWrap: 'balance',
              }}
            >
              Frequently asked questions
            </h2>
            <p className="faq-subtitle" style={{ fontSize: '0.9375rem', color: '#5c564c', margin: 0, textWrap: 'pretty' }}>
              Answers to common questions about menus, ingredients and bookings.
            </p>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {faqs.map((faq, index) => {
              const isOpen = openFaq === index;
              return (
                <div
                  key={index}
                  className="faq-item"
                  style={{
                    border: '1px solid #ece7de',
                    borderRadius: '8px',
                    backgroundColor: isOpen ? '#faf8f4' : '#ffffff',
                    transition: 'background-color 200ms cubic-bezier(0.23, 1, 0.32, 1), border-color 200ms cubic-bezier(0.23, 1, 0.32, 1)',
                  }}
                >
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => toggleFaq(index)}
                    className="faq-trigger"
                    style={{
                      width: '100%',
                      padding: '18px 20px',
                      background: 'none',
                      border: 'none',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      textAlign: 'left',
                      cursor: 'pointer',
                      gap: '16px',
                      fontFamily: 'inherit',
                    }}
                  >
                    <span className="faq-question-text" style={{ fontSize: '0.9375rem', color: '#1a1814', fontWeight: 600, lineHeight: 1.4 }}>
                      {faq.q}
                    </span>
                    <ChevronDown
                      size={18}
                      color="#716c62"
                      className="faq-chevron"
                      style={{
                        transform: isOpen ? 'rotate(180deg)' : 'rotate(0deg)',
                        transition: 'transform 220ms cubic-bezier(0.23, 1, 0.32, 1)',
                        flexShrink: 0,
                      }}
                    />
                  </button>
                  <div className={`faq-answer-collapse ${isOpen ? 'is-open' : ''}`} aria-hidden={!isOpen}>
                    <div style={{ overflow: 'hidden' }}>
                      <div className="faq-answer-inner" style={{ padding: '0 20px 20px', fontSize: '0.875rem', color: '#5c564c', lineHeight: 1.6 }}>
                        {faq.a}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* =========================================================================
          Final Call to Action: Risk Reversal & Access
          ========================================================================= */}
      <section className="cta-section" style={{ padding: '56px 24px', backgroundColor: '#faf8f4', textAlign: 'center' }}>
        <div style={{ maxWidth: '680px', margin: '0 auto' }}>
          <h2
            className="cta-heading"
            style={{
              fontFamily: "var(--font-heading, 'Playfair Display', Georgia, serif)",
              fontSize: 'clamp(1.55rem, 3.2vw, 2.25rem)',
              color: '#2c3917',
              margin: '0 0 16px',
              fontWeight: 600,
              textWrap: 'balance',
            }}
          >
            Ready to plan your family’s menu?
          </h2>
          <p className="cta-subtitle" style={{ fontSize: '1rem', color: '#5c564c', lineHeight: 1.6, margin: '0 0 32px', textWrap: 'pretty' }}>
            Create an account to explore the menu, save your favourites and share your family’s preferences.
          </p>

          <div className="cta-actions" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '12px', flexWrap: 'wrap' }}>
            <Link
              to={user ? (user.role === 'admin' ? '/admin' : '/cart') : '/register'}
              className="cta-primary-btn"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                padding: '10px 24px',
                backgroundColor: '#485c24',
                color: '#ffffff',
                borderRadius: '6px',
                fontSize: '0.875rem',
                fontWeight: 600,
                textDecoration: 'none',
                boxShadow: '0 4px 14px rgba(72, 92, 36, 0.25)',
              }}
            >
              <span>{user ? (user.role === 'admin' ? 'Open Chef Portal' : 'Plan Your Menu') : 'Create Account'}</span>
              <ArrowRight size={15} />
            </Link>

            <Link
              to="/login"
              className="cta-secondary-btn"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '6px',
                padding: '10px 20px',
                backgroundColor: '#ffffff',
                color: '#485c24',
                borderRadius: '6px',
                border: '1px solid #dcd5ca',
                fontSize: '0.875rem',
                fontWeight: 600,
                textDecoration: 'none',
              }}
            >
              <span>Client Sign In</span>
            </Link>
          </div>
        </div>
      </section>

      {/* =========================================================================
          Footer
          ========================================================================= */}
      <footer
        className="footer-section"
        style={{
          background: 'linear-gradient(165deg, #253615 0%, #1d2b10 60%, #17230d 100%)',
          borderTop: '2px solid rgba(197, 160, 89, 0.3)',
          color: '#dbe4cc',
          padding: '56px 24px 36px',
          fontFamily: "var(--font-family-sans, 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif)",
          position: 'relative',
          overflow: 'hidden',
        }}
      >
        <img
          src="/assets/leaf.png"
          alt=""
          aria-hidden="true"
          className="footer-ambient-leaf"
          style={{
            position: 'absolute',
            bottom: '-24px',
            right: '-34px',
            width: '215px',
            transform: 'rotate(-14deg) scaleX(-1)',
            opacity: 0.08,
            filter: 'brightness(0.35) contrast(1.1)',
            pointerEvents: 'none',
            userSelect: 'none',
          }}
        />
        <div style={{ maxWidth: '1160px', margin: '0 auto', position: 'relative', zIndex: 1 }}>
          <div
            className="footer-top-row"
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '24px',
              paddingBottom: '36px',
              borderBottom: '1px solid rgba(255, 255, 255, 0.14)',
            }}
          >
            {/* Column 1: Brand Crest & Title */}
            <div className="footer-col footer-brand-col">
              <button
                type="button"
                onClick={scrollToTop}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '14px',
                  background: 'none',
                  border: 'none',
                  padding: 0,
                  textAlign: 'left',
                  cursor: 'pointer',
                }}
              >
                <div
                  className="footer-medallion"
                  style={{
                    width: '56px',
                    height: '56px',
                    borderRadius: '50%',
                    overflow: 'hidden',
                    clipPath: 'circle(50%)',
                    backgroundColor: '#fcfaf4',
                    border: '1.5px solid rgba(197, 160, 89, 0.55)',
                    boxShadow: '0 4px 14px rgba(0, 0, 0, 0.28)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  <img
                    src="/assets/logo-crest.png"
                    alt="Chef Missy Logo"
                    className="footer-medallion-img"
                    style={{
                      width: '48px',
                      height: '48px',
                      borderRadius: '50%',
                      objectFit: 'contain',
                      display: 'block',
                      mixBlendMode: 'multiply',
                    }}
                  />
                </div>
                <div>
                  <h3
                    className="footer-brand-title"
                    style={{
                      fontFamily: "var(--font-heading, 'Cormorant Garamond', Georgia, serif)",
                      fontSize: '1.68rem',
                      lineHeight: 1.05,
                      letterSpacing: '0.015em',
                      color: '#faf6ec',
                      margin: 0,
                      fontWeight: 600,
                    }}
                  >
                    Chef Missy
                  </h3>
                  <span
                    className="footer-brand-subtitle"
                    style={{
                      display: 'block',
                      marginTop: '5px',
                      fontSize: '0.6875rem',
                      fontWeight: 600,
                      color: '#c9d4b8',
                      letterSpacing: '2.2px',
                      textTransform: 'uppercase',
                    }}
                  >
                    Private Chef Service
                  </span>
                </div>
              </button>
            </div>

            {/* Column 2: Section Navigation */}
            <nav
              aria-label="Footer Section Navigation"
              className="footer-col footer-nav-col"
              style={{
                display: 'flex',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '22px',
              }}
            >
              {navSections.map(({ id, label }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => scrollToSection(id)}
                  className="footer-link"
                >
                  {label}
                </button>
              ))}
              <span
                className="footer-links-divider"
                aria-hidden="true"
                style={{
                  width: '1px',
                  height: '14px',
                  backgroundColor: 'rgba(255, 255, 255, 0.18)',
                }}
              />
            </nav>

            {/* Column 3: Account & Chef Portal */}
            <div
              className="footer-col footer-actions-col"
              style={{
                display: 'flex',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '22px',
              }}
            >
              <Link to="/login" className="footer-link">
                Sign In
              </Link>
              <Link to="/register" className="footer-link">
                Create Account
              </Link>
              <Link to="/admin/login" className="footer-portal-btn">
                <span>Chef Portal</span>
                <ArrowRight size={14} strokeWidth={2.1} />
              </Link>
            </div>
          </div>

          {/* Contact */}
          <div className="footer-contact-row">
            {whatsappHref && (
              <a href={whatsappHref} target="_blank" rel="noopener noreferrer" className="footer-contact-link">
                <MessageCircle size={16} strokeWidth={1.8} />
                <span>WhatsApp</span>
              </a>
            )}
            <a href={CONTACT_LINKS.instagram} target="_blank" rel="noopener noreferrer" className="footer-contact-link">
              <InstagramIcon size={16} />
              <span>Instagram</span>
            </a>
          </div>

          <div
            className="footer-bottom-row"
            style={{
              paddingTop: '24px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '12px',
              fontSize: '0.8125rem',
              color: '#b5c2a3',
              letterSpacing: '0.01em',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '6px 18px' }}>
              <span>&copy; {new Date().getFullYear()} Private Chef Missy. All rights reserved.</span>
              <Link to="/service-terms" className="footer-legal-link">
                Service Terms
              </Link>
              <Link to="/privacy-policy" className="footer-legal-link">
                Privacy Policy
              </Link>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
              <span>Professional</span>
              <span aria-hidden="true" style={{ color: '#c5a059' }}>&middot;</span>
              <span>Personalised</span>
              <span aria-hidden="true" style={{ color: '#c5a059' }}>&middot;</span>
              <span>Made with Care</span>
            </div>
          </div>
        </div>
      </footer>

      {/* Responsive & Stepper Reveal Styles */}
      <style>{`
        .service-olive-wash {
          opacity: 1;
          transition: opacity 220ms cubic-bezier(0.23, 1, 0.32, 1);
          transition-delay: 0ms;
          will-change: opacity;
        }
        .service-revealed .service-olive-wash {
          opacity: 0;
          transition-duration: 620ms;
          transition-delay: 80ms;
        }
        .service-corner-branch {
          opacity: 0;
          transition: opacity 220ms cubic-bezier(0.23, 1, 0.32, 1), transform 220ms cubic-bezier(0.23, 1, 0.32, 1);
          transition-delay: 0ms;
          will-change: opacity, transform;
        }
        .service-corner-branch-tl { transform: translate3d(-24px, -16px, 0) rotate(18deg); }
        .service-corner-branch-tr { transform: translate3d(24px, -16px, 0) rotate(-14deg) scaleX(-1); }
        .service-corner-branch-br { transform: translate3d(24px, 24px, 0) rotate(18deg) scaleX(-1); }
        .service-revealed .service-corner-branch {
          opacity: 1;
          transition-duration: 680ms;
          transition-delay: 320ms;
        }
        .service-revealed .service-corner-branch-tl { transform: translate3d(0, 0, 0) rotate(18deg); }
        .service-revealed .service-corner-branch-tr { transform: translate3d(0, 0, 0) rotate(-14deg) scaleX(-1); }
        .service-revealed .service-corner-branch-br { transform: translate3d(0, 0, 0) rotate(18deg) scaleX(-1); }
        .service-divider-line {
          opacity: 0;
          transform: scaleX(0);
          transition: opacity 200ms cubic-bezier(0.23, 1, 0.32, 1), transform 200ms cubic-bezier(0.23, 1, 0.32, 1);
          transition-delay: 0ms;
          will-change: opacity, transform;
        }
        .service-divider-line-left { transform-origin: right center; }
        .service-divider-line-right { transform-origin: left center; }
        .service-revealed .service-divider-line {
          opacity: 1;
          transform: scaleX(1);
          transition-duration: 520ms;
          transition-delay: 980ms;
        }
        .service-reveal-line-mask {
          display: block;
          overflow: hidden;
          padding-bottom: 4px;
          margin-bottom: -4px;
        }
        .service-reveal-step {
          display: block;
          opacity: 0;
          transform: translate3d(0, 28px, 0);
          transition: opacity 200ms cubic-bezier(0.23, 1, 0.32, 1), transform 200ms cubic-bezier(0.23, 1, 0.32, 1);
          transition-delay: 0ms;
          will-change: opacity, transform;
        }
        .service-reveal-card.service-reveal-step {
          transform: translate3d(0, 22px, 0);
        }
        .service-revealed .service-reveal-step {
          opacity: 1;
          transform: translate3d(0, 0, 0);
          transition-duration: 540ms;
        }
        .service-revealed .service-reveal-card,
        .service-revealed .service-reveal-card:hover {
          transform: translate3d(0, 0, 0);
        }
        .service-revealed .service-step-0 { transition-delay: 950ms; }
        .service-revealed .service-step-1 { transition-delay: 1040ms; }
        .service-revealed .service-step-2 { transition-delay: 1130ms; }
        .service-revealed .service-step-4 { transition-delay: 1310ms; }
        .service-revealed .service-step-5 { transition-delay: 1400ms; }
        .service-revealed .service-step-6 { transition-delay: 1480ms; }
        .service-revealed .service-step-7 { transition-delay: 1560ms; }
        .service-revealed .service-step-8 { transition-delay: 1640ms; }
        .service-revealed .service-step-9 { transition-delay: 1720ms; }
        .service-revealed .service-step-10 { transition-delay: 1800ms; }
        .service-revealed .service-step-11 { transition-delay: 1880ms; }
        .how-corner-branch {
          opacity: 0;
          transition: opacity 220ms cubic-bezier(0.23, 1, 0.32, 1), transform 220ms cubic-bezier(0.23, 1, 0.32, 1);
          transition-delay: 0ms;
          will-change: opacity, transform;
        }
        .how-corner-branch-tl { transform: translate3d(-20px, -14px, 0) rotate(16deg) scaleY(-1); }
        .how-corner-branch-tr { transform: translate3d(20px, -14px, 0) rotate(-18deg) scaleX(-1) scaleY(-1); }
        .how-corner-branch-br { transform: translate3d(20px, 20px, 0) rotate(-6deg) scaleX(-1); }
        .steps-revealed .how-corner-branch {
          opacity: 1;
          transition-duration: 620ms;
          transition-delay: 60ms;
        }
        .steps-revealed .how-corner-branch-tl { transform: translate3d(0, 0, 0) rotate(16deg) scaleY(-1); }
        .steps-revealed .how-corner-branch-tr { transform: translate3d(0, 0, 0) rotate(-18deg) scaleX(-1) scaleY(-1); }
        .steps-revealed .how-corner-branch-br { transform: translate3d(0, 0, 0) rotate(-6deg) scaleX(-1); }
        .how-divider-line {
          opacity: 0;
          transform: scaleX(0);
          transition: opacity 200ms cubic-bezier(0.23, 1, 0.32, 1), transform 200ms cubic-bezier(0.23, 1, 0.32, 1);
          will-change: opacity, transform;
        }
        .how-divider-line-left { transform-origin: right center; }
        .how-divider-line-right { transform-origin: left center; }
        .steps-revealed .how-divider-line {
          opacity: 1;
          transform: scaleX(1);
          transition-duration: 500ms;
          transition-delay: 80ms;
        }
        .how-arch-path {
          stroke-dasharray: 420;
          stroke-dashoffset: 420;
          opacity: 0;
          transition: stroke-dashoffset 220ms cubic-bezier(0.23, 1, 0.32, 1), opacity 200ms cubic-bezier(0.23, 1, 0.32, 1);
        }
        .steps-revealed .how-arch-path {
          stroke-dashoffset: 0;
          opacity: 0.78;
          transition-duration: 680ms;
          transition-delay: 260ms;
        }
        .steps-revealed .how-arch-path.how-arch-2 {
          transition-delay: 380ms;
        }
        .how-reveal-step {
          opacity: 0;
          transform: translate3d(0, 22px, 0);
          transition: opacity 200ms cubic-bezier(0.23, 1, 0.32, 1), transform 200ms cubic-bezier(0.23, 1, 0.32, 1);
          transition-delay: 0ms;
          will-change: opacity, transform;
        }
        .steps-revealed .how-reveal-step {
          opacity: 1;
          transform: translate3d(0, 0, 0);
          transition-duration: 520ms;
        }
        .steps-revealed .how-step-card,
        .steps-revealed .how-step-card:hover {
          transform: translate3d(0, 0, 0);
        }
        .steps-revealed .how-step-0 { transition-delay: 40ms; }
        .steps-revealed .how-step-1 { transition-delay: 110ms; }
        .steps-revealed .how-step-2 { transition-delay: 180ms; }
        .steps-revealed .how-step-3 { transition-delay: 250ms; }
        .steps-revealed .how-step-4 { transition-delay: 320ms; }
        .steps-revealed .how-step-5 { transition-delay: 420ms; }
        .steps-revealed .how-step-6 { transition-delay: 520ms; }
        /* Mobile Overlay Dropdown: slides & unfolds cleanly from top without pushing Hero */
        .public-mobile-dropdown {
          position: absolute;
          top: calc(100% + 8px);
          left: 20px;
          right: 20px;
          z-index: 95;
          opacity: 0;
          visibility: hidden;
          pointer-events: none;
          transform-origin: top center;
          transform: translate3d(0, -14px, 0) scaleY(0.94);
          clip-path: inset(0 0 100% 0 round 16px);
          transition:
            transform 260ms cubic-bezier(0.23, 1, 0.32, 1),
            opacity 210ms cubic-bezier(0.23, 1, 0.32, 1),
            clip-path 260ms cubic-bezier(0.23, 1, 0.32, 1),
            visibility 0s linear 260ms;
          will-change: transform, opacity, clip-path;
        }
        .public-mobile-dropdown.is-open {
          opacity: 1;
          visibility: visible;
          pointer-events: auto;
          transform: translate3d(0, 0, 0) scaleY(1);
          clip-path: inset(0 0 0 0 round 16px);
          transition:
            transform 260ms cubic-bezier(0.23, 1, 0.32, 1),
            opacity 210ms cubic-bezier(0.23, 1, 0.32, 1),
            clip-path 260ms cubic-bezier(0.23, 1, 0.32, 1),
            visibility 0s linear 0s;
        }
        /* FAQ Smooth Click-to-Reveal Accordion */
        .faq-answer-collapse {
          display: grid;
          grid-template-rows: 0fr;
          opacity: 0;
          transition:
            grid-template-rows 250ms cubic-bezier(0.23, 1, 0.32, 1),
            opacity 200ms cubic-bezier(0.23, 1, 0.32, 1);
        }
        .faq-answer-collapse.is-open {
          grid-template-rows: 1fr;
          opacity: 1;
        }
        @media (prefers-reduced-motion: reduce) {
          .service-olive-wash {
            opacity: 0 !important;
            transition: none !important;
          }
          .public-mobile-dropdown,
          .faq-answer-collapse,
          .faq-chevron {
            transition: none !important;
          }
          .service-corner-branch,
          .service-divider-line,
          .service-reveal-step,
          .how-corner-branch,
          .how-divider-line,
          .how-reveal-step,
          .how-arch-path {
            opacity: 1 !important;
            transition: none !important;
          }
          .service-divider-line,
          .service-reveal-step,
          .how-divider-line,
          .how-reveal-step {
            transform: none !important;
          }
          .how-arch-path {
            stroke-dashoffset: 0 !important;
          }
        }
        @media (min-width: 1025px) {
          .hero-main-layout {
            display: grid !important;
            grid-template-columns: 1.15fr 1fr !important;
            align-items: center !important;
            gap: 40px !important;
          }
          .hero-center-plate-container {
            display: flex !important;
            justify-content: center !important;
            align-items: center !important;
          }
          .tagline-section-layout {
            display: grid !important;
            grid-template-columns: 1.15fr 1fr !important;
            align-items: center !important;
            gap: 48px !important;
          }
          .tagline-text-col {
            text-align: left !important;
          }
          .hero-kicker-line {
            display: none !important;
          }
          .footer-brand-col {
            margin-right: auto;
          }
          .public-mobile-dropdown {
            display: none !important;
          }
        }
        @media (max-width: 1024px) {
          .public-desktop-nav,
          .public-nav-divider,
          .public-desktop-actions {
            display: none !important;
          }
          .public-mobile-button {
            display: inline-flex !important;
            align-items: center;
            justify-content: center;
          }
          .navbar-brand-logo-wrap {
            width: 36px !important;
            height: 36px !important;
          }
          .navbar-brand-logo-img {
            width: 30px !important;
            height: 30px !important;
          }
          .navbar-brand-title {
            font-size: 0.92rem !important;
          }
          .navbar-brand-subtitle {
            font-size: 0.45rem !important;
            letter-spacing: 1px !important;
          }
          .hero-green-curve-container {
            display: none !important;
          }
          .hero-green-curve-mobile {
            display: block !important;
            height: 44% !important;
          }
          .hero-container {
            padding: 26px 22px 28px !important;
          }
          .hero-main-layout {
            display: flex !important;
            flex-direction: column !important;
            align-items: center !important;
            text-align: left !important;
            gap: 28px !important;
          }
          .hero-left-column {
            width: 100% !important;
            max-width: 560px !important;
            align-items: flex-start !important;
            text-align: left !important;
          }
          .hero-body-copy {
            max-width: 100% !important;
            margin-bottom: 24px !important;
          }
          .hero-left-proof-row {
            width: 100% !important;
            max-width: 100% !important;
            justify-content: space-between !important;
            gap: 10px !important;
          }
          .hero-proof-item {
            flex: 1 1 0 !important;
            min-width: 0 !important;
            flex-direction: column !important;
            align-items: center !important;
            text-align: center !important;
            gap: 6px !important;
          }
          .hero-proof-divider {
            height: 38px !important;
            flex-shrink: 0 !important;
          }
          .hero-rotating-plate {
            width: 330px !important;
            height: 330px !important;
          }
          .hero-leaf-top-right {
            width: 230px !important;
            top: -30px !important;
            right: -24px !important;
          }
          .hero-leaf-bottom-right {
            width: 225px !important;
            bottom: 112px !important;
            right: -36px !important;
            z-index: 2 !important;
          }
          .hero-leaf-left {
            width: 190px !important;
            bottom: 120px !important;
            left: -62px !important;
            opacity: 0.36 !important;
          }
          .hero-bottom-ribbon {
            padding: 18px 16px !important;
          }
          .hero-bottom-ribbon-grid {
            grid-template-columns: repeat(3, 1fr) !important;
            gap: 8px !important;
          }
          .hero-ribbon-item {
            flex-direction: column !important;
            text-align: center !important;
            gap: 6px !important;
            padding: 0 6px !important;
          }
          /* Section 2 follows Hero mobile layout */
          .tagline-section {
            padding: 68px 22px !important;
          }
          .tagline-section-layout {
            display: flex !important;
            flex-direction: column !important;
            align-items: center !important;
            gap: 32px !important;
            min-height: auto !important;
          }
          .tagline-text-col {
            width: 100% !important;
            max-width: 560px !important;
            text-align: left !important;
          }
          .plate-landing-target {
            min-height: 330px !important;
            width: 100% !important;
          }
          .tagline-ovals-svg {
            width: 108% !important;
            max-width: 440px !important;
          }
          /* Section 3 & Section 4 vertical cards on smaller/medium/mobile screens */
          .service-section {
            padding: 92px 20px 80px !important;
          }
          .service-top-curve-svg {
            width: clamp(140px, 24vw, 230px) !important;
            height: clamp(58px, 10vw, 92px) !important;
          }
          .service-bottom-curve-svg,
          .how-top-curve-svg {
            width: clamp(150px, 28vw, 250px) !important;
            height: clamp(54px, 10vw, 88px) !important;
          }
          .public-pillars-grid {
            grid-template-columns: 1fr !important;
            gap: 18px !important;
            max-width: 520px !important;
            margin: 0 auto !important;
          }
          .service-pillar-card {
            padding: 24px 22px 96px !important;
          }
          .service-pillar-photo {
            width: 68% !important;
            max-width: 265px !important;
          }
          .how-section {
            padding: 90px 20px 84px !important;
          }
          .public-steps-grid {
            grid-template-columns: 1fr !important;
            gap: 46px !important;
            max-width: 520px !important;
            margin: 0 auto !important;
          }
          .how-steps-arches-svg {
            display: none !important;
          }
          .faq-section {
            padding: 64px 20px !important;
          }
          .faq-header {
            margin-bottom: 36px !important;
          }
          .cta-section {
            padding: 64px 20px !important;
          }
          /* Footer stacks 3 columns cleanly into 3 rows */
          .footer-section {
            padding: 46px 20px 30px !important;
          }
          .footer-top-row {
            flex-direction: column !important;
            align-items: flex-start !important;
            gap: 20px !important;
            padding-bottom: 28px !important;
          }
          .footer-links-divider {
            display: none !important;
          }
          .footer-brand-title {
            font-size: 1.44rem !important;
          }
          .footer-brand-subtitle {
            font-size: 0.625rem !important;
            letter-spacing: 1.9px !important;
          }
          .footer-link {
            font-size: 0.82rem !important;
          }
          .footer-portal-btn {
            font-size: 0.78rem !important;
            padding: 7px 14px !important;
          }
          .footer-bottom-row {
            font-size: 0.76rem !important;
          }
        }
        @media (max-width: 768px) {
          .hero-section {
            padding-top: 68px !important;
          }
          .hero-container {
            padding: 18px 18px 22px !important;
          }
          .hero-kicker-text {
            font-size: 0.68rem !important;
            letter-spacing: 2px !important;
          }
          .hero-main-heading {
            font-size: clamp(1.92rem, 8.2vw, 2.5rem) !important;
            margin-bottom: 14px !important;
          }
          .hero-body-copy {
            font-size: 0.86rem !important;
            line-height: 1.56 !important;
            margin-bottom: 20px !important;
          }
          .hero-left-proof-row {
            padding-top: 16px !important;
            gap: 6px !important;
          }
          .hero-proof-icon {
            width: 28px !important;
            height: 28px !important;
          }
          .hero-proof-title {
            font-size: clamp(0.66rem, 2.7vw, 0.78rem) !important;
            white-space: normal !important;
            line-height: 1.25 !important;
          }
          .hero-proof-sub {
            font-size: 0.61rem !important;
            line-height: 1.25 !important;
          }
          .hero-sprig-behind {
            width: 118px !important;
            top: -10px !important;
            left: -18px !important;
          }
          .hero-rotating-plate {
            width: clamp(248px, 70vw, 310px) !important;
            height: clamp(248px, 70vw, 310px) !important;
          }
          .hero-green-curve-mobile {
            height: 39% !important;
          }
          .hero-ribbon-title {
            font-size: 0.78rem !important;
          }
          .hero-ribbon-sub {
            font-size: 0.66rem !important;
          }
          .hero-ribbon-icon {
            width: 22px !important;
            height: 22px !important;
          }
          .tagline-section {
            padding: 56px 18px !important;
          }
          .tagline-kicker {
            font-size: 0.68rem !important;
            margin-bottom: 14px !important;
          }
          .public-tagline-text {
            font-size: clamp(1.48rem, 5.5vw, 1.9rem) !important;
          }
          .tagline-caption {
            font-size: 0.82rem !important;
          }
          .plate-landing-target {
            min-height: clamp(256px, 72vw, 318px) !important;
          }
          .tagline-ovals-svg {
            width: 116% !important;
            max-width: 390px !important;
          }
          .service-section {
            padding: 74px 16px 72px !important;
          }
          .service-top-curve-svg {
            width: clamp(112px, 29vw, 175px) !important;
            height: clamp(50px, 12vw, 76px) !important;
          }
          .service-bottom-curve-svg,
          .how-top-curve-svg {
            width: clamp(132px, 34vw, 195px) !important;
            height: clamp(48px, 11.67vw, 68px) !important;
          }
          .service-eyebrow {
            font-size: 0.68rem !important;
            letter-spacing: 1.5px !important;
          }
          .service-heading {
            font-size: clamp(1.38rem, 5vw, 1.95rem) !important;
          }
          .service-pillar-card {
            padding: 22px 20px 88px !important;
          }
          .service-pillar-icon {
            width: 40px !important;
            height: 40px !important;
            margin-bottom: 14px !important;
          }
          .service-pillar-title {
            font-size: 1.12rem !important;
          }
          .service-pillar-desc {
            font-size: 0.815rem !important;
          }
          .service-pillar-bar {
            left: 20px !important;
            bottom: 22px !important;
            width: 54px !important;
          }
          .service-pillar-photo {
            width: 66% !important;
            max-width: 235px !important;
          }
          .service-corner-branch {
            width: 98px !important;
          }
          .service-corner-branch-tl {
            top: -12px !important;
            left: -24px !important;
          }
          .service-corner-branch-tr {
            top: -16px !important;
            right: -20px !important;
          }
          .service-corner-branch-br {
            bottom: 4px !important;
            right: -24px !important;
          }
          .service-divider-line {
            width: 40px !important;
          }
          .service-corner-curves-svg {
            opacity: 0.9;
          }
          .how-section {
            padding: 76px 16px 76px !important;
          }
          .how-eyebrow {
            font-size: 0.68rem !important;
            letter-spacing: 2.2px !important;
          }
          .how-heading {
            font-size: clamp(1.42rem, 5vw, 1.95rem) !important;
          }
          .how-subtitle {
            font-size: 0.86rem !important;
          }
          .how-step-card {
            padding: 28px 20px 28px !important;
          }
          .how-pedestal {
            width: 64px !important;
            height: 64px !important;
            margin-bottom: 16px !important;
          }
          .how-step-title {
            font-size: 1.12rem !important;
          }
          .how-step-desc {
            font-size: 0.815rem !important;
          }
          .how-corner-branch {
            width: 98px !important;
          }
          .how-corner-branch-tl {
            top: 12px !important;
            left: -24px !important;
          }
          .how-corner-branch-tr {
            top: 4px !important;
            right: -24px !important;
          }
          .how-divider-line {
            width: 48px !important;
          }
          .faq-section {
            padding: 50px 16px !important;
          }
          .faq-header {
            margin-bottom: 30px !important;
          }
          .faq-eyebrow {
            font-size: 0.68rem !important;
          }
          .faq-heading {
            font-size: clamp(1.45rem, 5.2vw, 1.85rem) !important;
          }
          .faq-subtitle {
            font-size: 0.84rem !important;
          }
          .faq-trigger {
            padding: 15px 16px !important;
            gap: 12px !important;
          }
          .faq-question-text {
            font-size: 0.875rem !important;
          }
          .faq-answer-inner {
            padding: 0 16px 16px !important;
            font-size: 0.82rem !important;
            line-height: 1.55 !important;
          }
          .cta-section {
            padding: 48px 16px !important;
          }
          .cta-heading {
            font-size: clamp(1.45rem, 5.2vw, 1.9rem) !important;
          }
          .cta-subtitle {
            font-size: 0.875rem !important;
            margin-bottom: 24px !important;
          }
          .cta-primary-btn,
          .cta-secondary-btn {
            font-size: 0.825rem !important;
            padding: 10px 18px !important;
          }
          .footer-section {
            padding: 40px 16px 28px !important;
          }
          .footer-ambient-leaf {
            width: 160px !important;
          }
          .footer-medallion {
            width: 46px !important;
            height: 46px !important;
          }
          .footer-medallion-img {
            width: 40px !important;
            height: 40px !important;
          }
          .footer-brand-title {
            font-size: 1.28rem !important;
          }
          .footer-brand-subtitle {
            font-size: 0.58rem !important;
            letter-spacing: 1.6px !important;
          }
          .footer-nav-col,
          .footer-actions-col {
            gap: 14px 18px !important;
          }
          .footer-link {
            font-size: 0.78rem !important;
          }
          .footer-portal-btn {
            font-size: 0.74rem !important;
            padding: 6px 13px !important;
          }
          .footer-bottom-row {
            padding-top: 18px !important;
            flex-direction: column !important;
            align-items: flex-start !important;
            gap: 8px !important;
            font-size: 0.72rem !important;
          }
        }
        @media (max-width: 520px) {
          .public-navbar-wrapper {
            padding: 0 12px !important;
          }
          .public-navbar-header {
            padding: 3px 10px !important;
            min-height: 44px !important;
          }
          .public-mobile-dropdown {
            left: 12px !important;
            right: 12px !important;
          }
          .navbar-brand-title {
            font-size: 0.86rem !important;
          }
          .navbar-brand-subtitle {
            font-size: 0.42rem !important;
            letter-spacing: 0.85px !important;
          }
          .hero-rotating-plate {
            width: clamp(232px, 68vw, 275px) !important;
            height: clamp(232px, 68vw, 275px) !important;
          }
          .plate-landing-target {
            min-height: clamp(240px, 70vw, 285px) !important;
          }
          .hero-leaf-top-right {
            width: 180px !important;
            top: -24px !important;
            right: -24px !important;
          }
          .hero-leaf-bottom-right {
            width: 175px !important;
            bottom: 100px !important;
            right: -34px !important;
          }
          .hero-bottom-ribbon {
            padding: 14px 8px !important;
          }
          .hero-ribbon-title {
            font-size: 0.72rem !important;
          }
          .hero-ribbon-sub {
            font-size: 0.6rem !important;
          }
          .service-section {
            padding: 68px 16px 68px !important;
          }
          .how-section {
            padding: 70px 16px 72px !important;
          }
          .service-top-curve-svg {
            width: 108px !important;
            height: 48px !important;
          }
          .service-bottom-curve-svg,
          .how-top-curve-svg {
            width: 128px !important;
            height: 46px !important;
          }
          .service-corner-branch,
          .how-corner-branch {
            width: 84px !important;
          }
          .service-divider-line,
          .how-divider-line {
            width: 28px !important;
          }
          .service-sprig-line {
            width: 52px !important;
          }
          .cta-actions {
            flex-direction: column !important;
            width: 100% !important;
          }
          .cta-primary-btn,
          .cta-secondary-btn {
            width: 100% !important;
            max-width: 280px !important;
          }
        }
        .footer-link {
          background: none;
          border: none;
          padding: 0;
          font-family: inherit;
          cursor: pointer;
          color: #eef3e6;
          font-size: 0.875rem;
          font-weight: 500;
          letter-spacing: 0.01em;
          text-decoration: none;
          transition: color 180ms cubic-bezier(0.23, 1, 0.32, 1);
        }
        .footer-link:hover {
          color: #e0be78;
        }
        .footer-portal-btn {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          padding: 8px 16px;
          border-radius: 9999px;
          border: 1px solid rgba(197, 160, 89, 0.5);
          background-color: rgba(197, 160, 89, 0.1);
          color: #e4c37e;
          font-size: 0.8125rem;
          font-weight: 600;
          letter-spacing: 0.02em;
          text-decoration: none;
          transition: background-color 180ms cubic-bezier(0.23, 1, 0.32, 1), border-color 180ms cubic-bezier(0.23, 1, 0.32, 1), color 180ms cubic-bezier(0.23, 1, 0.32, 1);
        }
        .footer-portal-btn:hover {
          background-color: rgba(197, 160, 89, 0.2);
          border-color: rgba(228, 195, 126, 0.78);
          color: #f4dca6;
        }
        /* ===== Hero (matches approved mockup) ===== */
        .hv-hero {
          position: relative;
          margin-top: -64px;
          /* cream background runs up behind the floating navbar; content and photo start below it */
          padding-top: 96px;
          background: linear-gradient(100deg, #f7f4ec 0%, #f3f1e8 48%, #edf0e5 100%);
          overflow: hidden;
          display: flex;
          flex-direction: column;
          min-height: min(680px, calc(100vh - 16px));
        }
        .hv-leaf {
          position: absolute;
          pointer-events: none;
          user-select: none;
        }
        .hv-leaf-left {
          left: -112px;
          top: 150px;
          width: 160px;
          transform: rotate(28deg);
          opacity: 0.85;
          z-index: 1;
          filter: brightness(0.92) saturate(0.85);
        }
        .hv-inner {
          position: relative;
          z-index: 3;
          max-width: 1280px;
          width: 100%;
          margin: 0 auto;
          padding: 24px 24px 28px;
          flex: 1;
          display: flex;
          align-items: center;
          box-sizing: border-box;
        }
        .hv-copy {
          max-width: 520px;
          padding-left: clamp(0px, 3vw, 40px);
        }
        .hv-kicker {
          display: flex;
          align-items: center;
          gap: 14px;
          font-size: 0.74rem;
          letter-spacing: 3px;
          font-weight: 600;
          text-transform: uppercase;
          color: #2c3917;
          margin-bottom: 14px;
        }
        .hv-kicker-line {
          width: 52px;
          height: 1px;
          background: #9aa58a;
        }
        .hv-heading {
          font-family: var(--font-heading, 'Playfair Display', Georgia, serif);
          font-size: clamp(2.1rem, 3.3vw, 3.15rem);
          font-weight: 500;
          line-height: 1.06;
          letter-spacing: -0.01em;
          color: #1d3a24;
          margin: 0 0 16px;
        }
        .hv-fresh {
          position: relative;
          display: inline-block;
          font-style: italic;
        }
        .hv-fresh svg {
          position: absolute;
          left: -4%;
          bottom: -0.16em;
          width: 108%;
          height: 0.3em;
          overflow: visible;
        }
        .hv-fresh path {
          fill: none;
          stroke: #c9a45c;
          stroke-width: 3.2;
          stroke-linecap: round;
        }
        .hv-body {
          font-size: 0.92rem;
          line-height: 1.6;
          color: #5c564c;
          max-width: 430px;
          margin: 0 0 26px;
        }
        .hv-actions {
          display: flex;
          align-items: center;
          gap: 26px;
          flex-wrap: wrap;
        }
        .hv-btn-primary {
          display: inline-flex;
          align-items: center;
          gap: 10px;
          padding: 11px 22px;
          border: none;
          border-radius: 999px;
          background: #1f3a28;
          color: #ffffff;
          font-size: 0.84rem;
          font-weight: 600;
          cursor: pointer;
          box-shadow: 0 10px 22px -10px rgba(20, 40, 24, 0.6);
        }
        .hv-btn-primary:hover {
          background: #17301f;
        }
        .hv-btn-link {
          background: none;
          border: none;
          padding: 4px 0;
          font-size: 0.84rem;
          font-weight: 600;
          color: #1f3a28;
          cursor: pointer;
          text-decoration: underline;
          text-decoration-thickness: 1.5px;
          text-underline-offset: 7px;
        }
        /* Photo with a large curved left edge, thin gold arc and sage crescent behind */
        .hv-photo {
          position: absolute;
          top: 92px;
          right: 0;
          bottom: 40px;
          width: 48%;
          z-index: 2;
        }
        .hv-photo-clip,
        .hv-photo-gold,
        .hv-photo-crescent {
          position: absolute;
          border-radius: 50% 0 0 50% / 64% 0 0 64%;
        }
        .hv-photo-crescent {
          inset: -12px -20px -40px -78px;
          background: linear-gradient(165deg, #e6e9dc 0%, #dfe4d2 100%);
          opacity: 0.85;
        }
        .hv-photo-gold {
          inset: -18px 0 -10px -20px;
          border-left: 2px solid #c9a45c;
          opacity: 0.9;
        }
        .hv-photo-clip {
          inset: 0;
          overflow: hidden;
          box-shadow: -18px 0 40px -24px rgba(30, 40, 20, 0.35);
        }
        .hv-photo-clip img {
          width: 100%;
          height: 100%;
          object-fit: cover;
          object-position: 62% 30%;
          display: block;
        }
        /* Rounded dark ribbon */
        .hv-ribbon-wrap {
          position: relative;
          z-index: 4;
          padding: 0 12px 12px;
        }
        .hv-ribbon {
          position: relative;
          overflow: hidden;
          max-width: 1400px;
          margin: 0 auto;
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          align-items: center;
          padding: 14px 28px;
          border-radius: 24px;
          background: linear-gradient(90deg, #1e3a27 0%, #18321f 50%, #1e3a27 100%);
          box-shadow: 0 14px 30px -16px rgba(10, 24, 12, 0.6);
        }
        .hv-ribbon-leaf {
          position: absolute;
          top: 50%;
          width: 120px;
          opacity: 0.16;
          pointer-events: none;
          filter: brightness(1.6) saturate(0.4);
        }
        .hv-ribbon-leaf-l {
          left: -36px;
          transform: translateY(-50%) rotate(-24deg);
        }
        .hv-ribbon-leaf-r {
          right: -36px;
          transform: translateY(-50%) rotate(24deg) scaleX(-1);
        }
        .hv-ribbon-item {
          position: relative;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 12px;
          color: #eef1e6;
          padding: 4px 12px;
        }
        .hv-ribbon-item + .hv-ribbon-item {
          border-left: 1px solid rgba(255, 255, 255, 0.22);
        }
        .hv-ribbon-item strong {
          display: block;
          font-size: 0.9rem;
          font-weight: 600;
          color: #ffffff;
        }
        .hv-ribbon-item small {
          display: block;
          margin-top: 1px;
          font-size: 0.68rem;
          color: #b9c7ad;
        }
        @media (max-width: 1180px) {
          .hv-photo {
            width: 44%;
          }
          .hv-copy {
            max-width: 500px;
            padding-left: 0;
          }
        }
        /* Tablet & phone: photo below the copy, ribbon stacks */
        @media (max-width: 960px) {
          .hv-hero {
            min-height: 0;
          }
          .hv-inner {
            order: 1;
            padding: 28px 20px 24px;
          }
          .hv-copy {
            max-width: 640px;
          }
          .hv-photo {
            order: 2;
            position: relative;
            inset: auto;
            width: auto;
            height: clamp(210px, 50vw, 360px);
            margin: 0 16px 20px;
          }
          .hv-photo-crescent,
          .hv-photo-gold {
            display: none;
          }
          .hv-photo-clip {
            border-radius: 28px;
            box-shadow: 0 18px 40px -22px rgba(30, 40, 20, 0.45);
          }
          .hv-ribbon-wrap {
            order: 3;
          }
          .hv-leaf-left {
            width: 150px;
            top: 70px;
            left: -60px;
            opacity: 0.5;
          }
        }
        @media (max-width: 640px) {
          .hv-heading {
            font-size: clamp(1.85rem, 8vw, 2.3rem);
          }
          .hv-body {
            font-size: 0.86rem;
          }
          .hv-actions {
            gap: 18px;
          }
          .hv-leaf-left {
            display: none;
          }
          .hv-ribbon {
            padding: 12px 8px;
            border-radius: 20px;
          }
          .hv-ribbon-item {
            flex-direction: column;
            text-align: center;
            gap: 6px;
            padding: 2px 6px;
          }
          .hv-ribbon-item strong {
            font-size: 0.74rem;
          }
          .hv-ribbon-item small {
            font-size: 0.6rem;
          }
        }
        /* ===== Our Commitment (matches approved mockup, white background) ===== */
        .cm-section {
          position: relative;
          overflow: hidden;
          background: #ffffff;
          padding: 72px 24px;
        }
        .cm-waves {
          position: absolute;
          inset: 0;
          width: 100%;
          height: 100%;
          pointer-events: none;
          z-index: 0;
        }
        .cm-wave-bottom,
        .service-wave-top {
          position: absolute;
          left: 0;
          width: 100%;
          height: 130px;
          pointer-events: none;
          display: block;
        }
        .cm-wave-bottom {
          bottom: 0;
          z-index: 0;
        }
        .service-wave-top {
          top: 0;
          z-index: 0;
        }
        .cm-leaf {
          position: absolute;
          pointer-events: none;
          user-select: none;
          filter: brightness(0.92) saturate(0.85);
        }
        .cm-leaf-bl {
          left: -60px;
          bottom: 20px;
          width: 190px;
          transform: rotate(-32deg);
          z-index: 1;
        }
        .cm-layout {
          position: relative;
          z-index: 2;
          max-width: 1200px;
          margin: 0 auto;
          display: grid;
          grid-template-columns: minmax(0, 1fr) minmax(0, 1.15fr);
          align-items: center;
          gap: 48px;
        }
        .cm-copy {
          padding-left: clamp(0px, 3vw, 40px);
        }
        .cm-kicker {
          display: flex;
          align-items: center;
          gap: 14px;
          font-size: 0.74rem;
          letter-spacing: 3px;
          font-weight: 600;
          text-transform: uppercase;
          color: #2c3917;
          margin-bottom: 16px;
        }
        .cm-kicker-line {
          width: 110px;
          height: 1px;
          background: #c9a45c;
          opacity: 0.7;
        }
        .cm-heading {
          font-family: var(--font-heading, 'Playfair Display', Georgia, serif);
          font-size: clamp(1.9rem, 3vw, 2.7rem);
          text-wrap: balance;
          font-weight: 500;
          line-height: 1.2;
          color: #1d3a24;
          margin: 0 0 18px;
        }
        .cm-italic {
          position: relative;
          display: inline-block;
          font-style: italic;
        }
        .cm-italic svg {
          position: absolute;
          left: -6%;
          bottom: -0.18em;
          width: 118%;
          height: 0.3em;
          overflow: visible;
        }
        .cm-italic path {
          fill: none;
          stroke: #c9a45c;
          stroke-width: 3;
          stroke-linecap: round;
        }
        .cm-caption {
          font-family: var(--font-heading, 'Playfair Display', Georgia, serif);
          font-size: 1.22rem;
          line-height: 1.6;
          color: #5c564c;
          margin: 0;
          max-width: 440px;
        }
        .cm-caption + .cm-caption {
          margin-top: 12px;
        }
        .cm-visual {
          position: relative;
          padding: 34px 0 34px 0;
        }
        .cm-green-block {
          position: absolute;
          top: 0;
          bottom: 0;
          left: 28%;
          right: -100vw; /* runs to the screen edge; the section clips it */
          border-radius: 28px 0 0 28px;
          background: linear-gradient(160deg, #24432c 0%, #1b3622 100%);
        }
        .cm-frame {
          position: relative;
          margin: 0;
          width: 92%;
          aspect-ratio: 16 / 10;
          border-radius: 22px;
          overflow: hidden;
          border: 4px solid #fbf8f1;
          outline: 1.5px solid #d6bd85;
          outline-offset: 0;
          box-shadow: 0 24px 50px -22px rgba(20, 34, 18, 0.55);
          background: #efe9dc;
        }
        .cm-frame img {
          width: 100%;
          height: 100%;
          object-fit: cover;
          display: block;
        }
        .cm-leaf-tr {
          top: -38px;
          right: -30px;
          width: 230px;
          transform: rotate(160deg) scaleY(-1);
          z-index: 3;
        }
        @media (max-width: 960px) {
          .cm-section {
            padding: 56px 20px;
          }
          .cm-layout {
            grid-template-columns: minmax(0, 1fr);
            gap: 28px;
          }
          .cm-copy {
            padding-left: 0;
          }
          .cm-visual {
            padding: 22px 0;
          }
          .cm-frame {
            width: 94%;
          }
          .cm-leaf-tr {
            width: 160px;
            top: -26px;
            right: -20px;
          }
          .cm-leaf-bl {
            display: none;
          }
        }
        @media (max-width: 640px) {
          .cm-heading {
            font-size: clamp(1.8rem, 8vw, 2.3rem);
          }
          .cm-green-block {
            left: 22%;
            right: -100vw;
            border-radius: 22px 0 0 22px;
          }
          .cm-frame {
            border-radius: 18px;
            border-width: 3px;
          }
        }
        /* Static client photos (replace the old travelling plate) */
        .hero-photo-frame {
          width: min(560px, 100%);
          aspect-ratio: 5 / 4;
          border-radius: 28px;
          overflow: hidden;
          border: 6px solid #f7f4ec;
          box-shadow: 0 30px 70px -18px rgba(0, 0, 0, 0.45), 0 12px 28px -8px rgba(0, 0, 0, 0.22);
          background: #e9e2d4;
        }
        .tagline-photo-frame {
          width: 100%;
          max-width: 500px;
          justify-self: center;
          aspect-ratio: 16 / 10;
          border-radius: 24px;
          overflow: hidden;
          box-shadow: 0 22px 50px -20px rgba(34, 42, 22, 0.35);
          background: #efe9dc;
        }
        .footer-contact-row {
          display: flex;
          flex-wrap: wrap;
          gap: 10px 24px;
          padding: 4px 0 20px;
        }
        .footer-contact-link {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          color: #d9c48f;
          font-size: 0.86rem;
          font-weight: 500;
          text-decoration: none;
        }
        .footer-contact-link:hover,
        .footer-legal-link:hover {
          color: #ffffff;
        }
        .footer-legal-link {
          color: #e6ecdc;
          text-decoration: none;
        }
        .how-visit-note {
          display: grid;
          grid-template-columns: minmax(0, 1.1fr) minmax(0, 1fr);
          gap: 56px;
          align-items: center;
          max-width: 1080px;
          margin: 56px auto 0;
          position: relative;
          z-index: 2;
          text-align: left;
        }
        .how-visit-visual {
          position: relative;
          padding: 30px 0;
          display: flex;
          justify-content: flex-end;
        }
        .how-visit-green {
          position: absolute;
          top: 0;
          bottom: 0;
          right: 28%;
          left: -100vw; /* runs to the screen edge; the section clips it */
          border-radius: 0 28px 28px 0;
          background: linear-gradient(200deg, #24432c 0%, #1b3622 100%);
        }
        .how-visit-frame {
          position: relative;
          margin: 0;
          width: 92%;
          aspect-ratio: 16 / 10;
          border-radius: 22px;
          overflow: hidden;
          border: 4px solid #fbf8f1;
          outline: 1.5px solid #d6bd85;
          box-shadow: 0 24px 50px -22px rgba(20, 34, 18, 0.55);
          background: #efe9dc;
        }
        .how-visit-frame img {
          width: 100%;
          height: 100%;
          object-fit: cover;
          object-position: 60% 40%;
          display: block;
        }
        .how-visit-heading {
          font-family: var(--font-heading, 'Playfair Display', Georgia, serif);
          font-size: clamp(1.9rem, 3.2vw, 2.9rem);
          font-weight: 500;
          line-height: 1.12;
          color: #1d3a24;
          margin: 0 0 16px;
        }
        .how-visit-caption {
          font-family: var(--font-heading, 'Playfair Display', Georgia, serif);
          font-size: 1.22rem;
          line-height: 1.55;
          color: #5c564c;
          margin: 0;
          max-width: 420px;
        }
        @media (max-width: 860px) {
          .how-visit-note {
            grid-template-columns: minmax(0, 1fr);
            gap: 24px;
            margin-top: 40px;
          }
          .how-visit-visual {
            padding: 22px 0;
          }
          .how-visit-green {
            right: 22%;
            border-radius: 0 22px 22px 0;
          }
          .how-visit-frame {
            width: 94%;
            border-radius: 18px;
            border-width: 3px;
          }
          .how-visit-caption {
            font-size: 1.1rem;
          }
        }
        @media (max-width: 1024px) {
          .hero-photo-col {
            display: flex !important;
            justify-content: center !important;
            margin-top: 28px;
          }
          .hero-photo-frame {
            width: min(520px, 100%);
            border-width: 4px;
            border-radius: 22px;
          }
          .tagline-photo-frame {
            margin-top: 8px;
          }
        }
      `}</style>
    </div>
  );
}
