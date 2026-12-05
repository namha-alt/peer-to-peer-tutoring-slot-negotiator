import React, { useState, useEffect, useCallback, useMemo } from 'react';
import Navbar from '../components/Navbar';
import WeeklyCalendar from '../components/WeeklyCalendar';
import BookingModal from '../components/BookingModal';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { api } from '../services/api';
import {
  getWeekDates,
  getLocalDateStr,
  formatShortDate,
  formatFullDate,
  formatHour
} from '../utils/dateUtils';

export default function StudentDashboard() {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [tutors, setTutors] = useState([]);
  const [availableSlots, setAvailableSlots] = useState([]);
  const [myBookings, setMyBookings] = useState([]);
  const [stats, setStats] = useState({ attendance: '100%', hoursLearned: 0, activeRequests: 0 });

  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState('all');
  const [weekOffset, setWeekOffset] = useState(0);
  const [selectedBookingTarget, setSelectedBookingTarget] = useState(null);

  const loadDashboardData = useCallback(async () => {
    try {
      const [tutorsRes, slotsRes, bookingsRes, statsRes] = await Promise.all([
        api.getTutors(),
        api.getAvailableSlots(),
        api.getMyBookings(),
        api.getUserStats()
      ]);
      setTutors(tutorsRes.data || []);
      setAvailableSlots(slotsRes.data || []);
      setMyBookings(bookingsRes.data || []);
      if (statsRes?.data) {
        setStats(statsRes.data);
      }
    } catch (err) {
      showToast(err.message || 'Failed to load dashboard data', 'error');
    }
  }, [showToast]);

  useEffect(() => {
    loadDashboardData();
  }, [loadDashboardData]);

  const weekDates = useMemo(() => getWeekDates(weekOffset), [weekOffset]);
  const todayStr = getLocalDateStr(new Date());

  const filteredTutors = useMemo(() => {
    const q = searchQuery.toLowerCase();
    return tutors.filter(
      (t) =>
        (t.subject || '').toLowerCase().includes(q) || (t.name || '').toLowerCase().includes(q)
    );
  }, [tutors, searchQuery]);

  const activeBookingsCount = useMemo(
    () => myBookings.filter((b) => ['pending', 'confirmed'].includes(b.status)).length,
    [myBookings]
  );

  const getSlotProps = useCallback(
    (day, hour, dateStr) => {
      if (dateStr && dateStr < todayStr) {
        return { className: 'slot-past', label: '' };
      }

      // Check student's own active booking at this date + hour
      const ownBooking = myBookings.find(
        (b) =>
          b.date === dateStr &&
          b.startHour === hour &&
          ['pending', 'confirmed'].includes(b.status)
      );
      if (ownBooking) {
        return {
          className: 'own-booking',
          label: `With ${ownBooking.tutorName}${ownBooking.status === 'pending' ? ' (Pending)' : ''}`
        };
      }

      // Filter open slots for this tutor filter & exact date/hour
      const matchingSlots = availableSlots.filter((slot) => {
        if (activeFilter !== 'all' && slot.tutorId !== activeFilter) return false;
        if (slot.date !== dateStr || slot.startHour !== hour) return false;
        if (slot.isFull) return false;
        const maxCap = slot.tutorMaxCapacity || 1;
        const bookedCount = slot.bookedCount ?? (slot.activeBookings ? slot.activeBookings.length : 0);
        return bookedCount < maxCap;
      });

      if (matchingSlots.length === 0) {
        return { className: '', label: '' };
      }

      const primarySlot = matchingSlots[0];
      const maxCap = primarySlot.tutorMaxCapacity || 1;
      const bookedCount =
        primarySlot.bookedCount ??
        (primarySlot.activeBookings ? primarySlot.activeBookings.length : 0);

      let label = `${primarySlot.tutorName} — ${primarySlot.tutorSubject}`;
      if (maxCap > 1) {
        label += ` (${bookedCount}/${maxCap})`;
      }
      if (matchingSlots.length > 1) {
        label += ' & others';
      }

      const isSelected =
        selectedBookingTarget &&
        (selectedBookingTarget.slot.id || selectedBookingTarget.slot._id) ===
          (primarySlot.id || primarySlot._id) &&
        selectedBookingTarget.dateStr === dateStr;

      return {
        className: `student-bookable ${isSelected ? 'selected' : ''}`.trim(),
        label,
        onClick: () => setSelectedBookingTarget({ slot: primarySlot, dateStr })
      };
    },
    [availableSlots, myBookings, activeFilter, todayStr, selectedBookingTarget]
  );

  const handleBookingSubmit = async (payload) => {
    try {
      await api.createBooking(payload);
      showToast('Booking request submitted! Waiting for tutor confirmation.', 'success');
      setSelectedBookingTarget(null);
      await loadDashboardData();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleCancelBooking = async (booking) => {
    const id = booking.id || booking._id;
    try {
      await api.cancelBooking(id, 'Cancelled by student');
      showToast('Booking cancelled successfully', 'success');
      await loadDashboardData();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const sortedBookings = useMemo(() => {
    return [...myBookings].sort((a, b) => {
      if (a.date !== b.date) return a.date.localeCompare(b.date);
      return a.startHour - b.startHour;
    });
  }, [myBookings]);

  return (
    <>
      <Navbar />

      <main className="container">
        <div
          className="dashboard-header mb-md"
          style={{ alignItems: 'flex-start' }}
        >
          <div>
            <h1 className="nav-brand">Student Dashboard</h1>
            <p>Welcome back, {user?.name || 'Student'}!</p>
          </div>

          <div className="profile-card">
            <div>
              <span
                style={{
                  color: 'var(--text-muted)',
                  display: 'block',
                  fontSize: '0.8rem',
                  textTransform: 'uppercase'
                }}
              >
                Attendance
              </span>
              <strong>{stats.attendance || '100%'}</strong>
            </div>
            <div>
              <span
                style={{
                  color: 'var(--text-muted)',
                  display: 'block',
                  fontSize: '0.8rem',
                  textTransform: 'uppercase'
                }}
              >
                Hours Learned
              </span>
              <strong>{stats.hoursLearned ?? 0}</strong>
            </div>
          </div>
        </div>

        <div className="dashboard-header">
          <div>
            <h1>Find a Tutor</h1>
            <p className="mt-sm">
              Browse available slots across all tutors. Click a slot to book immediately.
            </p>
          </div>
          <div className="dashboard-stats">
            <div className="stat-pill">
              Active Requests: <strong>{activeBookingsCount} / 5</strong>
            </div>
          </div>
        </div>

        {/* Browse Tutors */}
        <div className="mb-lg">
          <div className="browse-tutors-header">
            <h2>Browse Tutors</h2>
            <div style={{ display: 'flex', gap: 'var(--space-sm)', alignItems: 'center' }}>
              <input
                type="text"
                placeholder="Search by subject..."
                style={{ maxWidth: 200 }}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              <select
                style={{ maxWidth: 220 }}
                value={activeFilter}
                onChange={(e) => setActiveFilter(e.target.value)}
              >
                <option value="all">All Tutors</option>
                {tutors.map((tutor) => (
                  <option key={tutor.id} value={tutor.id}>
                    {tutor.name} ({tutor.subject})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="tutor-cards-container">
            {filteredTutors.length === 0 ? (
              <div
                className="empty-state"
                style={{ gridColumn: '1 / -1', padding: 'var(--space-md)' }}
              >
                No tutors match your search.
              </div>
            ) : (
              filteredTutors.map((tutor) => (
                <div
                  key={tutor.id}
                  className={`tutor-card ${activeFilter === tutor.id ? 'active' : ''}`}
                  onClick={() =>
                    setActiveFilter((prev) => (prev === tutor.id ? 'all' : tutor.id))
                  }
                >
                  <div className="tutor-card-name">{tutor.name}</div>
                  <div className="tutor-card-subject">{tutor.subject}</div>
                  <div className="tutor-card-slots">{tutor.openSlots} open slots</div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Weekly Calendar */}
        <div
          className="mb-md"
          style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
        >
          <h2 style={{ fontSize: '1.5rem' }}>Select a Slot</h2>
          <div style={{ display: 'flex', gap: 'var(--space-sm)', alignItems: 'center' }}>
            <button
              type="button"
              className="btn btn-outline"
              style={{ padding: '4px 12px' }}
              onClick={() => setWeekOffset((w) => w - 1)}
            >
              &lt; Prev
            </button>
            <strong style={{ minWidth: 140, textAlign: 'center' }}>
              {formatShortDate(weekDates[0])} - {formatShortDate(weekDates[6])}
            </strong>
            <button
              type="button"
              className="btn btn-outline"
              style={{ padding: '4px 12px' }}
              onClick={() => setWeekOffset((w) => w + 1)}
            >
              Next &gt;
            </button>
          </div>
        </div>

        <WeeklyCalendar weekDates={weekDates} getSlotProps={getSlotProps} />

        {/* My Bookings & Requests */}
        <div className="mb-lg mt-lg">
          <h2>My Bookings & Requests</h2>
          <div className="mt-md">
            {sortedBookings.length === 0 ? (
              <div className="empty-state">
                <h3>No bookings yet</h3>
                <p>Browse the calendar above to find and request a tutoring slot.</p>
              </div>
            ) : (
              sortedBookings.map((booking) => {
                const id = booking.id || booking._id;
                const attachName = booking.attachmentOriginalName || booking.attachmentName;
                const attachUrl = booking.attachmentUrl || booking.attachmentData;

                let badgeClass = 'badge-pending';
                let badgeLabel = 'Pending Tutor Confirmation';
                if (booking.status === 'confirmed') {
                  badgeClass = 'badge-confirmed';
                  badgeLabel = '✓ Confirmed';
                } else if (booking.status === 'rejected') {
                  badgeClass = 'badge-rejected';
                  badgeLabel = '✕ Declined';
                } else if (booking.status === 'cancelled') {
                  badgeClass = 'badge-cancelled';
                  badgeLabel = 'Cancelled';
                }

                return (
                  <div key={id} className="booking-card">
                    <div style={{ flex: 1 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <strong style={{ color: 'var(--primary-color)', fontSize: '1.05rem' }}>
                          {booking.tutorName}
                        </strong>
                        <span style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                          • {formatFullDate(booking.date)}, {formatHour(booking.startHour)} -{' '}
                          {formatHour(booking.endHour)}
                        </span>
                      </div>

                      <div style={{ marginTop: 6, fontSize: '0.95rem' }}>
                        <strong>Topic:</strong>{' '}
                        <span style={{ color: 'var(--text-main)', fontWeight: 500 }}>
                          {booking.topic || 'General Tutoring'}
                        </span>
                      </div>

                      {booking.specifics && (
                        <div style={{ marginTop: 4, color: 'var(--text-muted)', fontSize: '0.9rem' }}>
                          <strong>Notes:</strong> {booking.specifics}
                        </div>
                      )}

                      {attachName && (
                        <div style={{ marginTop: 6, fontSize: '0.85rem' }}>
                          {attachUrl ? (
                            <a
                              href={attachUrl}
                              download={attachName}
                              style={{
                                color: 'var(--primary-color)',
                                fontWeight: 500,
                                textDecoration: 'underline'
                              }}
                            >
                              Attached: {attachName} (Download)
                            </a>
                          ) : (
                            <span style={{ color: 'var(--text-muted)' }}>
                              Attached: {attachName}
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-sm)' }}>
                      <span className={`role-badge ${badgeClass}`}>{badgeLabel}</span>
                      {['pending', 'confirmed'].includes(booking.status) && (
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          onClick={() => handleCancelBooking(booking)}
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </main>

      <BookingModal
        slot={selectedBookingTarget?.slot}
        dateStr={selectedBookingTarget?.dateStr}
        onClose={() => setSelectedBookingTarget(null)}
        onSubmit={handleBookingSubmit}
      />
    </>
  );
}
