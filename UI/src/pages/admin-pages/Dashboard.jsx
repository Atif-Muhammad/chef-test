import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import { RotateCw, Eye, ClipboardList, Filter } from 'lucide-react';
import { EyeIcon } from '../../components/shared/Icons';
import CustomDatePicker from '../../components/shared/CustomDatePicker';
import KebabMenu from '../../components/shared/KebabMenu';
import FilterDrawer from '../../components/shared/FilterDrawer';
import { formatArrivalWindow, formatLocalDate, truncateWords } from '../../utils/formatters';
import {
  KpiSkeleton,
  ChartSkeleton,
  PopularDishesSkeleton,
  TableSkeleton,
  DonutSkeleton,
  SystemOverviewSkeleton,
} from '../../components/skeletons';

// Calendar day in Dubai, `offset` days from today
const dubaiDay = (offset = 0) => new Date(Date.now() + (4 + offset * 24) * 3600 * 1000).toISOString().slice(0, 10);
const getDefaultDates = () => ({ from: dubaiDay(-5), to: dubaiDay(5) });
const STATUS_LABEL = { pending: 'Pending Approval', confirmed: 'Confirmed', ready: 'Ready', completed: 'Completed', cancelled: 'Cancelled' };

const cardStyle = {
  backgroundColor: '#ffffff',
  borderRadius: 'var(--border-radius-md, 12px)',
  border: '1px solid var(--color-border)',
  padding: '16px 18px',
  boxShadow: 'var(--shadow-card)',
};

/** Short list of bookings, each opening its booking. */
function BookingList({ title, visits, loading, failed, empty, showDate }) {
  return (
    <div style={cardStyle}>
      <h3 style={{ fontSize: '0.96rem', color: '#1a1814', margin: '0 0 12px', fontWeight: 700 }}>
        {title} {!loading && !failed && `(${visits.length})`}
      </h3>
      {loading || failed || visits.length === 0 ? (
        <p style={{ margin: 0, fontSize: '0.78rem', color: 'var(--color-text-muted)' }}>
          {loading ? 'Loading...' : failed ? 'Could not load the bookings. Please refresh.' : empty}
        </p>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', maxHeight: '230px', overflowY: 'auto' }}>
          {visits.map((v) => (
            <Link
              key={v._id}
              to={`/admin/selections?visitId=${v._id}`}
              style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', padding: '8px 10px', borderRadius: '6px', border: '1px solid #f0eee8', color: 'inherit', textDecoration: 'none' }}
            >
              <span style={{ minWidth: 0 }}>
                <strong style={{ display: 'block', fontSize: '0.8rem', color: 'var(--color-text)' }}>{v.userId?.name || 'Client'}</strong>
                <span style={{ fontSize: '0.7rem', color: 'var(--color-text-muted)' }}>
                  {showDate ? `${formatLocalDate(v.visitDate)} \u00b7 ` : ''}
                  {formatArrivalWindow(v.arrivalWindow)} {'\u00b7'} {v.dishes?.length || 0} {v.dishes?.length === 1 ? 'dish' : 'dishes'}
                </span>
              </span>
              {showDate ? <span aria-hidden="true">&rsaquo;</span> : <span style={{ fontSize: '0.68rem', fontWeight: 600, color: 'var(--color-primary)' }}>{STATUS_LABEL[v.status]}</span>}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

export default function AdminDashboard() {
  const navigate = useNavigate();
  const [dateFilter, setDateFilter] = useState(getDefaultDates);
  const [filterDrawerOpen, setFilterDrawerOpen] = useState(false);

  // Each dashboard section is its own query keyed on the date filter, so changing dates refetches automatically
  const statsQuery = useQuery({ queryKey: ['/admin/analytics/stats', dateFilter] });
  const trendsQuery = useQuery({ queryKey: ['/admin/analytics/trends', dateFilter] });
  const popularDishesQuery = useQuery({ queryKey: ['/admin/analytics/popular-dishes', dateFilter] });
  const submissionsQuery = useQuery({ queryKey: ['/admin/analytics/recent-submissions', { ...dateFilter, limit: 50 }] });
  const today = dubaiDay();
  const todayQuery = useQuery({ queryKey: ['/admin/visits', { view: 'custom', startDate: today, endDate: today, sort: 'date' }] });
  const pendingQuery = useQuery({ queryKey: ['/admin/visits', { view: 'upcoming', status: 'pending', sort: 'date' }] });
  const todayVisits = (todayQuery.data?.visits || []).filter((v) => v.status !== 'cancelled');
  const pendingVisits = pendingQuery.data?.visits || [];
  const dietaryQuery = useQuery({ queryKey: ['/admin/analytics/dietary-preferences', dateFilter] });

  const stats = statsQuery.data?.stats || {
    dishesCount: 0,
    clientsCount: 0,
    submissionsCount: 0,
    categoriesCount: 0,
    dietaryTagsCount: 0,
    allergensCount: 0,
    pendingVisitsCount: 0,
    confirmedVisitsCount: 0,
    completedVisitsCount: 0,
  };
  const trendPoints = Array.isArray(trendsQuery.data?.trendPoints) ? trendsQuery.data.trendPoints : [];
  const popularDishes = Array.isArray(popularDishesQuery.data?.popularDishes) ? popularDishesQuery.data.popularDishes : [];
  const recentSubmissions = (Array.isArray(submissionsQuery.data?.recentVisits) ? submissionsQuery.data.recentVisits : []).map((v) => ({
    id: v._id,
    clientName: v.userId?.name || 'Client',
    visitDate: formatLocalDate(v.visitDate),
    dishes: `${v.dishes?.length || 0} ${v.dishes?.length === 1 ? 'dish' : 'dishes'}`,
    status: STATUS_LABEL[v.status] || v.status,
  }));
  const dietaryPreferences = Array.isArray(dietaryQuery.data?.dietaryPreferences) ? dietaryQuery.data.dietaryPreferences : [];

  const statsLoading = statsQuery.isLoading;
  const trendsLoading = trendsQuery.isLoading;
  const popularDishesLoading = popularDishesQuery.isLoading;
  const submissionsLoading = submissionsQuery.isLoading;
  const dietaryLoading = dietaryQuery.isLoading;

  // Date changes refetch via query keys; the refresh button refetches the current range
  const fetchAllData = () => {
    statsQuery.refetch();
    trendsQuery.refetch();
    popularDishesQuery.refetch();
    submissionsQuery.refetch();
    todayQuery.refetch();
    pendingQuery.refetch();
    dietaryQuery.refetch();
  };

  // Dynamic Chart Points Calculation
  const maxTrendVal = Math.max(...(trendPoints.length > 0 ? trendPoints.map((p) => p.val) : [0]), 4);
  const chartPoints =
    trendPoints.length > 0
      ? trendPoints.map((p, idx) => ({
          x: 35 + idx * 52,
          y: Math.max(20, Math.round(115 - (p.val / maxTrendVal) * 85)),
          date: p.date,
          val: p.val,
        }))
      : [
          { x: 35, y: 115, date: 'Start', val: 0 },
          { x: 87, y: 115, date: '—', val: 0 },
          { x: 139, y: 115, date: '—', val: 0 },
          { x: 191, y: 115, date: '—', val: 0 },
          { x: 243, y: 115, date: '—', val: 0 },
          { x: 295, y: 115, date: '—', val: 0 },
          { x: 347, y: 115, date: 'End', val: 0 },
        ];

  const linePathD = `M ${chartPoints.map((p) => `${p.x},${p.y}`).join(' L ')}`;
  const areaPathD = `${linePathD} L ${chartPoints[chartPoints.length - 1].x},118 L ${chartPoints[0].x},118 Z`;

  // Dynamic SVG Donut Segments
  const circumference = 2 * Math.PI * 14; // ~87.96
  let currentOffset = 0;
  const donutSegments = dietaryPreferences.map((d) => {
    const dash = (d.pct / 100) * circumference;
    const segment = {
      ...d,
      dashArray: `${dash.toFixed(2)} ${(circumference - dash).toFixed(2)}`,
      dashOffset: (-currentOffset).toFixed(2),
    };
    currentOffset += dash;
    return segment;
  });

  return (
    <div className="admin-page-container">
      {/* Title Row with Action Buttons at the End (justify-between) */}
      <div className="admin-title-row" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%', marginBottom: '4px' }}>
        <h1 className="admin-page-title" style={{ margin: 0 }}>
          Admin Dashboard
        </h1>

        <div className="admin-title-actions" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
          <button
            type="button"
            onClick={() => setFilterDrawerOpen(true)}
            title="Filter by Date Range"
            className={`admin-action-btn-outline ${
              dateFilter.from !== getDefaultDates().from || dateFilter.to !== getDefaultDates().to
                ? 'has-filters'
                : ''
            }`}
            aria-label="Filter by Date Range"
            style={
              dateFilter.from !== getDefaultDates().from || dateFilter.to !== getDefaultDates().to
                ? { backgroundColor: '#f0fdf4', borderColor: '#bbf7d0', color: '#15803d' }
                : {}
            }
          >
            <Filter size={14} />
          </button>
          <button
            type="button"
            onClick={() => fetchAllData(dateFilter)}
            title="Refresh dashboard stats"
            className="admin-action-btn-outline"
            aria-label="Refresh dashboard stats"
          >
            <RotateCw size={14} color="#6b665c" className={statsLoading ? 'animate-spin' : ''} />
          </button>
        </div>
      </div>
      <p className="admin-page-subtitle">
        Today&rsquo;s bookings, menus waiting for your approval, and everything {formatLocalDate(dateFilter.from)} to {formatLocalDate(dateFilter.to)}.
      </p>

      {/* Date Range Filter Drawer */}
      <FilterDrawer
        isOpen={filterDrawerOpen}
        onClose={() => setFilterDrawerOpen(false)}
        title="Dashboard Dates"
        onReset={() => {
          const d = getDefaultDates();
          setDateFilter(d);
        }}
        activeFiltersCount={
          dateFilter.from !== getDefaultDates().from || dateFilter.to !== getDefaultDates().to ? 1 : 0
        }
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div>
            <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: 600, color: '#4a453e', marginBottom: '6px' }}>
              From Date
            </label>
            <CustomDatePicker
              id="filter-from"
              value={dateFilter.from}
              onChange={(e) => {
                const next = { ...dateFilter, from: e.target.value };
                setDateFilter(next);
              }}
              style={{ width: '100%', height: '36px', fontSize: '0.76rem' }}
              wrapperStyle={{ width: '100%' }}
            />
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: 600, color: '#4a453e', marginBottom: '6px' }}>
              To Date
            </label>
            <CustomDatePicker
              id="filter-to"
              value={dateFilter.to}
              onChange={(e) => {
                const next = { ...dateFilter, to: e.target.value };
                setDateFilter(next);
              }}
              style={{ width: '100%', height: '36px', fontSize: '0.76rem' }}
              wrapperStyle={{ width: '100%' }}
            />
          </div>

          {/* Quick Date Presets */}
          <div>
            <label style={{ display: 'block', fontSize: '0.70rem', color: '#716c62', marginBottom: '6px' }}>
              Quick Presets
            </label>
            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
              {[
                { label: '5 days before & after', from: -5, to: 5 },
                { label: 'Next 30 Days', from: 0, to: 30 },
                { label: 'Past 30 Days', from: -30, to: 0 },
                { label: 'Past 90 Days', from: -90, to: 0 },
              ].map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => {
                    setDateFilter({ from: dubaiDay(preset.from), to: dubaiDay(preset.to) });
                  }}
                  style={{
                    padding: '4px 8px',
                    borderRadius: '4px',
                    border: '1px solid var(--color-border, #ece7de)',
                    backgroundColor: '#ffffff',
                    fontSize: '0.68rem',
                    color: '#4a453e',
                    cursor: 'pointer',
                  }}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </FilterDrawer>

      {/* What needs the chef now */}
      <div className="admin-dashboard-row">
        <BookingList title="Today's Bookings" visits={todayVisits} loading={todayQuery.isLoading} failed={todayQuery.isError} empty="No bookings today." />
        <BookingList title="Pending Approval" visits={pendingVisits} loading={pendingQuery.isLoading} failed={pendingQuery.isError} empty="Nothing is waiting for your approval." showDate />
        {/* Quick Actions (Thunder icon removed, "+" removed from Add New Dish) */}
        <div
          style={{
            backgroundColor: '#ffffff',
            borderRadius: 'var(--border-radius-md, 12px)',
            border: '1px solid var(--color-border)',
            padding: '16px 18px',
            boxShadow: 'var(--shadow-card)',
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          <h3 style={{ fontSize: '0.96rem', color: '#1a1814', margin: '0 0 12px', fontWeight: 700 }}>
            Quick Actions
          </h3>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', flex: 1, justifyContent: 'space-around' }}>
            <Link
              to="/admin/dishes/new"
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '8px 12px',
                borderRadius: '8px',
                backgroundColor: 'var(--color-primary)',
                color: '#ffffff',
                fontSize: '0.80rem',
                fontWeight: 600,
                boxShadow: 'var(--shadow-subtle)',
              }}
            >
              <span>Add New Dish</span>
              <span>&rsaquo;</span>
            </Link>

            <Link
              to="/admin/dishes"
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '8px 12px',
                borderRadius: '8px',
                border: '1px solid var(--color-border)',
                backgroundColor: '#ffffff',
                color: 'var(--color-text)',
                fontSize: '0.80rem',
                fontWeight: 500,
                boxShadow: 'var(--shadow-subtle)',
              }}
            >
              <span>Manage Dishes</span>
              <span>&rsaquo;</span>
            </Link>

            <Link
              to="/admin/selections"
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '8px 12px',
                borderRadius: '8px',
                border: '1px solid var(--color-border)',
                backgroundColor: '#ffffff',
                color: 'var(--color-text)',
                fontSize: '0.80rem',
                fontWeight: 500,
                boxShadow: 'var(--shadow-subtle)',
              }}
            >
              <span>Client Selections</span>
              <span>&rsaquo;</span>
            </Link>

            <Link
              to="/admin/clients"
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '8px 12px',
                borderRadius: '8px',
                border: '1px solid var(--color-border)',
                backgroundColor: '#ffffff',
                color: 'var(--color-text)',
                fontSize: '0.80rem',
                fontWeight: 500,
                boxShadow: 'var(--shadow-subtle)',
              }}
            >
              <span>Manage Clients</span>
              <span>&rsaquo;</span>
            </Link>
          </div>
        </div>
      </div>

      {/* Bookings in the chosen dates */}
      <div className="admin-dashboard-row">
        {/* Recent Menu Submissions Table */}
        {submissionsLoading ? (
          <TableSkeleton />
        ) : (
          <div
            style={{
              backgroundColor: '#ffffff',
              borderRadius: 'var(--border-radius-md, 12px)',
              border: '1px solid var(--color-border)',
              padding: '16px 18px',
              boxShadow: 'var(--shadow-card)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
              <h3 style={{ fontSize: '0.96rem', color: '#1a1814', margin: 0, fontWeight: 700 }}>Bookings</h3>
              <Link to="/admin/selections" style={{ fontSize: '0.76rem', color: 'var(--color-primary)', fontWeight: 600 }}>
                View All
              </Link>
            </div>

            <div className="admin-table-scroll">
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.78rem' }}>
                <thead>
                  <tr style={{ color: '#8c857b', borderBottom: '1px solid #f0eee8', textAlign: 'left' }}>
                    <th style={{ padding: '6px 6px 8px', fontWeight: 600 }}>Client & Date</th>
                    <th style={{ padding: '6px 6px 8px', fontWeight: 600 }}>Dishes & Status</th>
                    <th style={{ padding: '6px 4px 8px', fontWeight: 600, width: '36px', textAlign: 'right' }}></th>
                  </tr>
                </thead>
                <tbody>
                  {recentSubmissions.length > 0 ? (
                    recentSubmissions.map((row) => (
                      <tr key={row.id} style={{ borderBottom: '1px solid #f8f6f2' }}>
                        <td style={{ padding: '7px 6px' }}>
                          <span style={{ fontWeight: 600, color: 'var(--color-text)', display: 'block', fontSize: '0.76rem' }}>
                            {row.clientName}
                          </span>
                          <span style={{ fontSize: '0.67rem', color: 'var(--color-text-muted)' }}>
                            {row.visitDate}
                          </span>
                        </td>
                        <td style={{ padding: '7px 6px' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '5px', flexWrap: 'wrap' }}>
                            <span
                              style={{
                                display: 'inline-block',
                                padding: '1px 6px',
                                borderRadius: '10px',
                                fontSize: '0.65rem',
                                fontWeight: 600,
                                backgroundColor: row.status === 'Confirmed' ? '#e8f0fe' : '#e6f4ea',
                                color: row.status === 'Confirmed' ? '#1a73e8' : '#137333',
                              }}
                            >
                              {row.status}
                            </span>
                            <span
                              style={{ fontSize: '0.68rem', color: 'var(--color-text-muted)' }}
                              title={String(row.dishes || '')}
                            >
                              {truncateWords(String(row.dishes || ''), 4)}
                            </span>
                          </div>
                        </td>
                        <td style={{ padding: '7px 4px', textAlign: 'right' }}>
                          <KebabMenu
                            ariaLabel={`Actions for ${row.clientName}`}
                            items={[
                              {
                                label: 'View Selections',
                                icon: <Eye size={13} />,
                                onClick: () => navigate(`/admin/selections?visit=${row.id}`),
                              },
                              {
                                label: 'Shopping List',
                                icon: <ClipboardList size={13} />,
                                onClick: () => navigate(`/admin/shopping-list/${row.id}`),
                              },
                            ]}
                          />
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan="3" style={{ padding: '24px 0', textAlign: 'center', color: 'var(--color-text-muted)' }}>
                        No bookings in these dates.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Trend Chart */}
        {trendsLoading ? (
          <ChartSkeleton />
        ) : (
          <div
            style={{
              backgroundColor: '#ffffff',
              borderRadius: 'var(--border-radius-md, 12px)',
              border: '1px solid var(--color-border)',
              padding: '16px 18px',
              boxShadow: 'var(--shadow-card)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
              <h3 style={{ fontSize: '0.96rem', color: '#1a1814', margin: 0, fontWeight: 700 }}>Bookings by Menu Date</h3>
              <span style={{ fontSize: '0.74rem', color: 'var(--color-text-muted)' }}>In these dates</span>
            </div>

            <div style={{ position: 'relative', width: '100%', height: '130px' }}>
              <svg viewBox="0 0 380 130" style={{ width: '100%', height: '100%', overflow: 'visible' }}>
                <defs>
                  <linearGradient id="areaGradientCompact" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#2e3b12" stopOpacity="0.25" />
                    <stop offset="90%" stopColor="#2e3b12" stopOpacity="0.0" />
                  </linearGradient>
                </defs>

                <line x1="30" y1="25" x2="365" y2="25" stroke="#f0eee8" strokeWidth="1" />
                <line x1="30" y1="55" x2="365" y2="55" stroke="#f0eee8" strokeWidth="1" />
                <line x1="30" y1="85" x2="365" y2="85" stroke="#f0eee8" strokeWidth="1" />
                <line x1="30" y1="115" x2="365" y2="115" stroke="#f0eee8" strokeWidth="1" />

                <text x="18" y="28" fill="#a8a298" fontSize="8" textAnchor="end">
                  {maxTrendVal}
                </text>
                <text x="18" y="58" fill="#a8a298" fontSize="8" textAnchor="end">
                  {Math.round(maxTrendVal * 0.66)}
                </text>
                <text x="18" y="88" fill="#a8a298" fontSize="8" textAnchor="end">
                  {Math.round(maxTrendVal * 0.33)}
                </text>
                <text x="18" y="118" fill="#a8a298" fontSize="8" textAnchor="end">
                  0
                </text>

                <path d={areaPathD} fill="url(#areaGradientCompact)" />
                <path d={linePathD} fill="none" stroke="#2e3b12" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />

                {chartPoints.map((p, idx) => (
                  <g key={idx}>
                    <circle cx={p.x} cy={p.y} r="3" fill="#2e3b12" stroke="#ffffff" strokeWidth="1.5" />
                    <text x={p.x} y="126" fill="#8c857b" fontSize="7.4" textAnchor="middle">
                      {p.date}
                    </text>
                  </g>
                ))}
              </svg>
            </div>
          </div>
        )}

        {/* Donut Chart: Dietary Preferences */}
        {dietaryLoading ? (
          <DonutSkeleton />
        ) : (
          <div
            style={{
              backgroundColor: '#ffffff',
              borderRadius: 'var(--border-radius-md, 12px)',
              border: '1px solid var(--color-border)',
              padding: '16px 18px',
              boxShadow: 'var(--shadow-card)',
              display: 'flex',
              flexDirection: 'column',
            }}
          >
            <h3 style={{ fontSize: '0.96rem', color: '#1a1814', margin: '0 0 12px', fontWeight: 700 }}>Dietary Preferences</h3>

            {dietaryPreferences.length > 0 ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flex: 1 }}>
                <div style={{ width: '90px', height: '90px', position: 'relative', flexShrink: 0 }}>
                  <svg viewBox="0 0 36 36" style={{ width: '100%', height: '100%', transform: 'rotate(-90deg)' }}>
                    <circle cx="18" cy="18" r="14" fill="none" stroke="#f4efe6" strokeWidth="5.5" />
                    {donutSegments.map((seg, idx) => (
                      <circle
                        key={idx}
                        cx="18"
                        cy="18"
                        r="14"
                        fill="none"
                        stroke={seg.color}
                        strokeWidth="5.5"
                        strokeDasharray={seg.dashArray}
                        strokeDashoffset={seg.dashOffset}
                      />
                    ))}
                  </svg>
                  <div
                    style={{
                      position: 'absolute',
                      top: 0,
                      left: 0,
                      right: 0,
                      bottom: 0,
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <span style={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--color-text)', lineHeight: 1 }}>
                      {stats.clientsCount}
                    </span>
                    <span style={{ fontSize: '0.62rem', color: 'var(--color-text-muted)' }}>Clients</span>
                  </div>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '3px', flex: 1, fontSize: '0.68rem' }}>
                  {dietaryPreferences.map((d) => (
                    <div key={d.label} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                        <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: d.color }} />
                        <span style={{ color: 'var(--color-text)' }}>{d.label}</span>
                      </div>
                      <span style={{ color: 'var(--color-text-muted)', fontWeight: 600 }}>{d.pct}%</span>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', textAlign: 'center', padding: '16px 0' }}>
                <p style={{ fontSize: '0.74rem', color: 'var(--color-text-muted)', margin: 0 }}>
                  No client dietary preferences declared yet.
                </p>
              </div>
            )}
          </div>
        )}
      </div>

      {/* KPI Cards */}
      <div className="admin-kpi-grid">
        {statsLoading ? (
          <KpiSkeleton />
        ) : (
          <>
            {/* KPI 1: Dishes */}
            <div
              style={{
                backgroundColor: '#ffffff',
                borderRadius: 'var(--border-radius-md, 12px)',
                border: '1px solid var(--color-border)',
                padding: '16px 18px',
                boxShadow: 'var(--shadow-card)',
                display: 'flex',
                alignItems: 'center',
                gap: '14px',
              }}
            >
              <div
                style={{
                  width: '40px',
                  height: '40px',
                  borderRadius: '50%',
                  backgroundColor: '#f1f6ec',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--color-primary)" strokeWidth="2">
                  <path d="M18 2v20M14 2v20M6 2v6a4 4 0 0 0 4 4v10M6 2a4 4 0 0 1 4 4v2"></path>
                </svg>
              </div>
              <div>
                <span style={{ fontSize: '0.74rem', color: 'var(--color-text-muted)', display: 'block' }}>Total Dishes</span>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px', marginTop: '2px' }}>
                  <span style={{ fontSize: '1.45rem', fontWeight: 700, color: 'var(--color-text)', lineHeight: 1 }}>
                    {stats.dishesCount}
                  </span>
                  <span style={{ fontSize: '0.70rem', fontWeight: 600, color: 'var(--color-primary)' }}>
                    {stats.activeDishesCount ?? 0} Active
                  </span>
                </div>
              </div>
            </div>

            {/* KPI 2: Clients */}
            <div
              style={{
                backgroundColor: '#ffffff',
                borderRadius: 'var(--border-radius-md, 12px)',
                border: '1px solid var(--color-border)',
                padding: '16px 18px',
                boxShadow: 'var(--shadow-card)',
                display: 'flex',
                alignItems: 'center',
                gap: '14px',
              }}
            >
              <div
                style={{
                  width: '40px',
                  height: '40px',
                  borderRadius: '50%',
                  backgroundColor: '#f1f6ec',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--color-primary)" strokeWidth="2">
                  <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path>
                  <circle cx="9" cy="7" r="4"></circle>
                </svg>
              </div>
              <div>
                <span style={{ fontSize: '0.74rem', color: 'var(--color-text-muted)', display: 'block' }}>Total Clients</span>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px', marginTop: '2px' }}>
                  <span style={{ fontSize: '1.45rem', fontWeight: 700, color: 'var(--color-text)', lineHeight: 1 }}>
                    {stats.clientsCount}
                  </span>
                  <span style={{ fontSize: '0.70rem', fontWeight: 600, color: '#15803d' }}>Registered</span>
                </div>
              </div>
            </div>

            {/* KPI 3: Submissions */}
            <div
              style={{
                backgroundColor: '#ffffff',
                borderRadius: 'var(--border-radius-md, 12px)',
                border: '1px solid var(--color-border)',
                padding: '16px 18px',
                boxShadow: 'var(--shadow-card)',
                display: 'flex',
                alignItems: 'center',
                gap: '14px',
              }}
            >
              <div
                style={{
                  width: '40px',
                  height: '40px',
                  borderRadius: '50%',
                  backgroundColor: '#f1f6ec',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--color-primary)" strokeWidth="2">
                  <rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect>
                  <line x1="16" y1="2" x2="16" y2="6"></line>
                  <line x1="8" y1="2" x2="8" y2="6"></line>
                </svg>
              </div>
              <div>
                <span style={{ fontSize: '0.74rem', color: 'var(--color-text-muted)', display: 'block' }}>Bookings in These Dates</span>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px', marginTop: '2px' }}>
                  <span style={{ fontSize: '1.45rem', fontWeight: 700, color: 'var(--color-text)', lineHeight: 1 }}>
                    {stats.submissionsCount}
                  </span>
                  <span
                    style={{
                      fontSize: '0.70rem',
                      fontWeight: 600,
                      color: stats.pendingVisitsCount > 0 ? '#d97706' : stats.submissionsCount === 0 ? '#716c62' : '#15803d',
                    }}
                  >
                    {stats.submissionsCount === 0 ? 'No bookings' : stats.pendingVisitsCount > 0 ? `${stats.pendingVisitsCount} Pending` : 'All Confirmed'}
                  </span>
                </div>
              </div>
            </div>
          </>
        )}
      </div>

      <div className="admin-dashboard-row">
        {/* Popular Dishes Card (Aligned top-to-bottom) */}
        {popularDishesLoading ? (
          <PopularDishesSkeleton />
        ) : (
          <div
            style={{
              backgroundColor: '#ffffff',
              borderRadius: 'var(--border-radius-md, 12px)',
              border: '1px solid var(--color-border)',
              padding: '16px 18px',
              boxShadow: 'var(--shadow-card)',
              display: 'flex',
              flexDirection: 'column',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
              <h3 style={{ fontSize: '0.96rem', color: '#1a1814', margin: 0, fontWeight: 700 }}>Popular Dishes</h3>
              <Link to="/admin/dishes" style={{ fontSize: '0.76rem', color: 'var(--color-primary)', fontWeight: 600 }}>
                View All
              </Link>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', flex: 1, justifyContent: 'flex-start' }}>
              {popularDishes.length > 0 ? (
                popularDishes.map((dish) => (
                  <div key={dish.id} style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <div style={{ width: '34px', height: '34px', borderRadius: '6px', overflow: 'hidden', flexShrink: 0, backgroundColor: '#f5eee3' }}>
                      <img
                        src={dish.img}
                        alt={dish.name}
                        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                        onError={(e) => {
                          e.target.src = '/assets/dish-placeholder.svg';
                        }}
                      />
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <span
                        style={{
                          display: 'block',
                          fontSize: '0.80rem',
                          fontWeight: 600,
                          color: 'var(--color-text)',
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                      >
                        {dish.name}
                      </span>
                      <span style={{ fontSize: '0.70rem', color: 'var(--color-text-muted)' }}>
                        &hearts; {dish.favCount} {dish.favCount === 1 ? 'favourite' : 'favourites'}
                      </span>
                    </div>
                  </div>
                ))
              ) : (
                <div style={{ textAlign: 'center', padding: '20px 0', color: 'var(--color-text-muted)', fontSize: '0.78rem' }}>
                  No dishes in catalogue yet.
                </div>
              )}
            </div>
          </div>
        )}

        {/* System Overview (Gear icon removed) */}
        {statsLoading ? (
          <SystemOverviewSkeleton />
        ) : (
          <div
            style={{
              backgroundColor: '#ffffff',
              borderRadius: 'var(--border-radius-md, 12px)',
              border: '1px solid var(--color-border)',
              padding: '16px 18px',
              boxShadow: 'var(--shadow-card)',
              display: 'flex',
              flexDirection: 'column',
            }}
          >
            <h3 style={{ fontSize: '0.96rem', color: '#1a1814', margin: '0 0 12px', fontWeight: 700 }}>
              System Overview
            </h3>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', flex: 1, justifyContent: 'space-around', fontSize: '0.75rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--color-text-muted)' }}>Active Clients</span>
                <strong style={{ color: 'var(--color-text)' }}>{stats.clientsCount}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--color-text-muted)' }}>Total Dishes</span>
                <strong style={{ color: 'var(--color-text)' }}>{stats.dishesCount}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--color-text-muted)' }}>Categories</span>
                <strong style={{ color: 'var(--color-text)' }}>{stats.categoriesCount}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--color-text-muted)' }}>Dietary Tags</span>
                <strong style={{ color: 'var(--color-text)' }}>{stats.dietaryTagsCount}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--color-text-muted)' }}>Allergens</span>
                <strong style={{ color: 'var(--color-text)' }}>{stats.allergensCount}</strong>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
