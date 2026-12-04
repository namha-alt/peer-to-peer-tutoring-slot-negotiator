import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

const SUBJECT_OPTIONS = [
  'Mathematics',
  'Physics',
  'Chemistry',
  'Biology',
  'Computer Science',
  'English'
];

export default function LoginPage() {
  const { user, login, register } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [isLogin, setIsLogin] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // Login state
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginErrors, setLoginErrors] = useState({});

  // Signup state
  const [signupName, setSignupName] = useState('');
  const [signupEmail, setSignupEmail] = useState('');
  const [signupPassword, setSignupPassword] = useState('');
  const [signupRole, setSignupRole] = useState('student');
  const [selectedSubjects, setSelectedSubjects] = useState([]);
  const [otherChecked, setOtherChecked] = useState(false);
  const [otherSubject, setOtherSubject] = useState('');
  const [maxCapacity, setMaxCapacity] = useState(1);
  const [signupErrors, setSignupErrors] = useState({});

  useEffect(() => {
    if (user) {
      navigate(user.role === 'tutor' ? '/tutor' : '/student', { replace: true });
    }
  }, [user, navigate]);

  const validateEmail = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

  const toggleSubject = (subject) => {
    setSelectedSubjects((prev) =>
      prev.includes(subject) ? prev.filter((s) => s !== subject) : [...prev, subject]
    );
  };

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    const errors = {};

    if (!validateEmail(loginEmail.trim())) {
      errors.email = 'Please enter a valid email address';
    }
    if (!loginPassword) {
      errors.password = 'Password is required';
    }

    setLoginErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setSubmitting(true);
    try {
      const loggedInUser = await login(loginEmail.trim(), loginPassword);
      showToast('Login successful!');
      navigate(loggedInUser.role === 'tutor' ? '/tutor' : '/student');
    } catch (err) {
      setLoginErrors({ password: err.message });
      showToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSignupSubmit = async (e) => {
    e.preventDefault();
    const errors = {};

    if (signupName.trim().length < 2) {
      errors.name = 'Name must be at least 2 characters';
    }
    if (!validateEmail(signupEmail.trim())) {
      errors.email = 'Please enter a valid email address';
    }
    if (signupPassword.length < 6) {
      errors.password = 'Password must be at least 6 characters';
    }

    const subjects = [...selectedSubjects];
    if (otherChecked && otherSubject.trim()) {
      subjects.push(otherSubject.trim());
    }

    if (signupRole === 'tutor' && subjects.length === 0) {
      errors.subjects = 'Please select at least one subject';
    }

    setSignupErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setSubmitting(true);
    try {
      const createdUser = await register({
        name: signupName.trim(),
        email: signupEmail.trim(),
        password: signupPassword,
        role: signupRole,
        subjects: signupRole === 'tutor' ? subjects : [],
        maxCapacity: signupRole === 'tutor' ? Number(maxCapacity) || 1 : 1
      });
      showToast('Account created successfully!');
      navigate(createdUser.role === 'tutor' ? '/tutor' : '/student');
    } catch (err) {
      setSignupErrors({ email: err.message });
      showToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-wrapper">
      <div className="auth-card">
        <div className="auth-header">
          <h1 className="nav-brand">SlotSync</h1>
          <p>{isLogin ? 'Sign in to your account' : 'Create a new account'}</p>
        </div>

        {isLogin ? (
          <form onSubmit={handleLoginSubmit} noValidate>
            <div className="form-group">
              <label htmlFor="login-email">Email address</label>
              <input
                type="email"
                id="login-email"
                placeholder="you@example.com"
                className={loginErrors.email ? 'input-error' : ''}
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                required
              />
              {loginErrors.email && <span className="error-message">{loginErrors.email}</span>}
            </div>

            <div className="form-group">
              <label htmlFor="login-password">Password</label>
              <input
                type="password"
                id="login-password"
                placeholder="••••••••"
                className={loginErrors.password ? 'input-error' : ''}
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                required
              />
              {loginErrors.password && (
                <span className="error-message">{loginErrors.password}</span>
              )}
            </div>

            <button type="submit" className="btn btn-primary btn-full mt-sm" disabled={submitting}>
              {submitting ? 'Signing In...' : 'Sign In'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleSignupSubmit} noValidate>
            <div className="form-group">
              <label htmlFor="signup-name">Full Name</label>
              <input
                type="text"
                id="signup-name"
                placeholder="John Doe"
                className={signupErrors.name ? 'input-error' : ''}
                value={signupName}
                onChange={(e) => setSignupName(e.target.value)}
                required
              />
              {signupErrors.name && <span className="error-message">{signupErrors.name}</span>}
            </div>

            <div className="form-group">
              <label htmlFor="signup-email">Email address</label>
              <input
                type="email"
                id="signup-email"
                placeholder="you@example.com"
                className={signupErrors.email ? 'input-error' : ''}
                value={signupEmail}
                onChange={(e) => setSignupEmail(e.target.value)}
                required
              />
              {signupErrors.email && <span className="error-message">{signupErrors.email}</span>}
            </div>

            <div className="form-group">
              <label htmlFor="signup-password">Password (min 6 characters)</label>
              <input
                type="password"
                id="signup-password"
                placeholder="••••••••"
                className={signupErrors.password ? 'input-error' : ''}
                value={signupPassword}
                onChange={(e) => setSignupPassword(e.target.value)}
                required
              />
              {signupErrors.password && (
                <span className="error-message">{signupErrors.password}</span>
              )}
            </div>

            <div className="form-group">
              <label htmlFor="signup-role">I am a...</label>
              <select
                id="signup-role"
                value={signupRole}
                onChange={(e) => setSignupRole(e.target.value)}
              >
                <option value="student">Student (Looking for help)</option>
                <option value="tutor">Tutor (Offering help)</option>
              </select>
            </div>

            {signupRole === 'tutor' && (
              <>
                <div className="form-group">
                  <label>Subject/Lecture</label>
                  <div
                    className="mt-sm"
                    style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-sm)' }}
                  >
                    {SUBJECT_OPTIONS.map((subj) => (
                      <label key={subj} className="checkbox-label">
                        <input
                          type="checkbox"
                          checked={selectedSubjects.includes(subj)}
                          onChange={() => toggleSubject(subj)}
                        />
                        {subj}
                      </label>
                    ))}
                    <label className="checkbox-label">
                      <input
                        type="checkbox"
                        checked={otherChecked}
                        onChange={(e) => setOtherChecked(e.target.checked)}
                      />
                      Other (Specify)
                    </label>
                  </div>
                  {signupErrors.subjects && (
                    <span className="error-message">{signupErrors.subjects}</span>
                  )}
                </div>

                {otherChecked && (
                  <div className="form-group">
                    <label htmlFor="signup-subject-other">Specify Subject</label>
                    <input
                      type="text"
                      id="signup-subject-other"
                      placeholder="e.g. History"
                      value={otherSubject}
                      onChange={(e) => setOtherSubject(e.target.value)}
                    />
                  </div>
                )}

                <div className="form-group">
                  <label htmlFor="signup-capacity">Max Students per Slot</label>
                  <input
                    type="number"
                    id="signup-capacity"
                    min="1"
                    max="10"
                    value={maxCapacity}
                    onChange={(e) => setMaxCapacity(e.target.value)}
                  />
                </div>
              </>
            )}

            <button type="submit" className="btn btn-primary btn-full mt-sm" disabled={submitting}>
              {submitting ? 'Creating Account...' : 'Create Account'}
            </button>
          </form>
        )}

        <div className="auth-toggle">
          <p>
            {isLogin ? "Don't have an account? " : 'Already have an account? '}
            <button
              type="button"
              onClick={() => {
                setIsLogin((prev) => !prev);
                setLoginErrors({});
                setSignupErrors({});
              }}
            >
              {isLogin ? 'Sign up' : 'Sign in'}
            </button>
          </p>
        </div>
      </div>
    </div>
  );
}
