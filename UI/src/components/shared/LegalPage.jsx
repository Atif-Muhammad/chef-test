import React from 'react';
import { Link } from 'react-router-dom';

// Shared layout for the public Privacy Policy and Terms & Conditions pages.
// sections: [{ heading, paragraphs: [string], list?: [string] }]
export default function LegalPage({ title, updated, intro, sections }) {
  return (
    <div style={{ minHeight: '100vh', backgroundColor: '#fbf9f5', padding: '40px 16px' }}>
      <article
        style={{
          maxWidth: '760px',
          margin: '0 auto',
          backgroundColor: '#ffffff',
          border: '1px solid #e8dfcf',
          borderRadius: '12px',
          padding: '32px 28px',
          color: '#3f3a33',
          lineHeight: 1.6,
          fontSize: '0.9rem',
        }}
      >
        <Link to="/register" style={{ fontSize: '0.78rem', color: '#485c24', fontWeight: 600, textDecoration: 'none' }}>
          &larr; Back to sign up
        </Link>
        <h1
          style={{
            fontFamily: "'Playfair Display', Georgia, serif",
            fontSize: '2rem',
            fontWeight: 600,
            color: '#2c3917',
            margin: '14px 0 4px',
          }}
        >
          {title}
        </h1>
        <p style={{ fontSize: '0.76rem', color: '#7a7366', margin: '0 0 20px' }}>Last updated: {updated}</p>
        <p>{intro}</p>

        {sections.map((section, i) => (
          <section key={section.heading}>
            <h2 style={{ fontSize: '1.05rem', color: '#2c3917', margin: '26px 0 6px' }}>
              {i + 1}. {section.heading}
            </h2>
            {section.paragraphs?.map((p) => (
              <p key={p} style={{ margin: '0 0 8px' }}>
                {p}
              </p>
            ))}
            {section.list && (
              <ul style={{ margin: '0 0 8px', paddingLeft: '20px' }}>
                {section.list.map((item) => (
                  <li key={item} style={{ marginBottom: '4px' }}>
                    {item}
                  </li>
                ))}
              </ul>
            )}
          </section>
        ))}
      </article>
    </div>
  );
}
