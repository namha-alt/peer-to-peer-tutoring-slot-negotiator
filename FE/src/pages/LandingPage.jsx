import React from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function LandingPage() {
  const { user } = useAuth();
  const dashboardPath = user ? (user.role === 'tutor' ? '/tutor' : '/student') : '/login';

  return (
    <>
      <nav className="nav-top">
        <Link to="/" className="brand-logo">
          SlotSync
        </Link>
        <div>
          {user ? (
            <Link to={dashboardPath} className="btn btn-primary">
              Go to Dashboard
            </Link>
          ) : (
            <>
              <Link
                to="/login"
                className="btn btn-secondary"
                style={{ marginRight: 10, border: 'none' }}
              >
                Sign In
              </Link>
              <Link to="/login" className="btn btn-primary">
                Get Started
              </Link>
            </>
          )}
        </div>
      </nav>

      <section className="hero-section">
        <div className="hero-blob hero-blob-2" />
        <div className="hero-blob" style={{ bottom: -100, left: -100 }} />

        <div className="hero-content">
          <h1 className="hero-title">Sync Your Success.</h1>
          <p className="hero-subtitle">
            The seamless peer-to-peer tutoring negotiator. Connect with knowledgeable students,
            book dedicated time slots, and learn together without the friction.
          </p>

          <div className="hero-cta">
            <Link to={dashboardPath} className="btn btn-primary btn-large">
              {user ? 'Open Dashboard' : 'Start Booking Slots'}
            </Link>
            <a href="#features" className="btn btn-secondary btn-large">
              Learn More
            </a>
          </div>

          <div id="features" className="features-grid">
            <div className="feature-card">
              <div className="feature-title">Smart Overlap Engine</div>
              <div style={{ color: 'var(--text-muted)', fontSize: '0.95rem' }}>
                Never double-book again. SlotSync automatically prevents scheduling conflicts for
                both tutors and students.
              </div>
            </div>

            <div className="feature-card">
              <div className="feature-title">Dynamic Group Capacity</div>
              <div style={{ color: 'var(--text-muted)', fontSize: '0.95rem' }}>
                Tutors can teach 1-on-1 or open up slots for group study sessions by dynamically
                adjusting capacity.
              </div>
            </div>

            <div className="feature-card">
              <div className="feature-title">Instant Resolution</div>
              <div style={{ color: 'var(--text-muted)', fontSize: '0.95rem' }}>
                Real-time React interface backed by RESTful APIs. Requests, approvals, and
                schedule updates happen seamlessly.
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
