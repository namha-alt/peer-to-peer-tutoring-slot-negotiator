import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  if (!user) return null;

  return (
    <nav className="navbar">
      <div className="container nav-content">
        <Link to="/" className="nav-brand">
          SlotSync
        </Link>
        <div className="nav-user">
          <span className="role-badge">{user.role}</span>
          <span style={{ fontWeight: 500 }}>{user.name}</span>
          <button
            type="button"
            className="btn btn-outline"
            onClick={handleLogout}
            style={{ padding: '6px 12px', fontSize: '0.85rem' }}
          >
            Logout
          </button>
        </div>
      </div>
    </nav>
  );
}
