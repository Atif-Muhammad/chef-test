import React from 'react';
import { useNavigate } from 'react-router-dom';
import { LogOut } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import BookingSettingsCard from '../../components/admin-components/BookingSettingsCard';

export default function Settings() {
  const { logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/admin/login');
  };

  return (
    <div className="admin-page-container" style={{ maxWidth: '900px' }}>
      <div className="admin-title-row" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%', marginBottom: '4px' }}>
        <h1 className="admin-page-title" style={{ margin: 0 }}>
          Settings
        </h1>
        <div className="admin-title-actions">
          <button
            type="button"
            onClick={handleLogout}
            className="admin-action-btn"
            title="Sign Out of Admin"
            aria-label="Sign Out of Admin"
            style={{ backgroundColor: '#dc2626', borderColor: '#dc2626' }}
          >
            <LogOut size={15} />
          </button>
        </div>
      </div>
      <p className="admin-page-subtitle">How clients book, and the WhatsApp number they see.</p>

      <BookingSettingsCard />
    </div>
  );
}
