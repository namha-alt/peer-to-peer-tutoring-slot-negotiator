import React, { useState, useEffect, useCallback, useMemo } from 'react';
import Navbar from '../components/Navbar';
import WeeklyCalendar from '../components/WeeklyCalendar';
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

export default function TutorDashboard() {
  const { user, updateUser } = useAuth();
  const { showToast } = useToast();

  const [mySlots, setMySlots] = useState([]);
  const [myBookings, setMyBookings] = useState([]);
  const [stats, setStats] = useState({ rating: '4.9/5', hoursTaught: 0 });
  const [capacity, setCapacity] = useState(user?.maxCapacity || 1);
  const [weekOffset, setWeekOffset] = useState(0);

  const loadDashboardData = useCallback(async () => {
    try {
      const [slotsRes, bookingsRes, statsRes] = await Promise.all([
        api.getMySlots(),
        api.getMyBookings(),
        api.getUserStats()
      ]);
      setMySlots(slotsRes.data || []);
      setMyBookings(bookingsRes.data || []);
      if (statsRes?.data) {
        setStats(statsRes.data);
      }
    } catch (err) {
      showToast(err.message || 'Failed to load tutor data', 'error');
    }
  }, [showToast]);

  useEffect(() => {
    loadDashboardData();
  }, [loadDashboardData]);

  useEffect(() => {
    if (user?.maxCapacity) {
      setCapacity(user.maxCapacity);
    }
  }, [user?.maxCapacity]);

  const weekDates = useMemo(() => getWeekDates(weekOffset), [weekOffset]);
  const todayStr = getLocalDateStr(new Date());

  const subjectDisplay = useMemo(() => {
    if (Array.isArray(user?.subjects) && user.subjects.length > 0) {
      return user.subjects.join(', ');
    }
    return user?.subjects || 'General';
  }, [user?.subjects]);

  const handleCapacityChange = async (e) => {
    const newVal = parseInt(e.target.value, 10);
    setCapacity(e.target.value);
    if (isNaN(newVal) || newVal < 1 || newVal > 10) return;

    try {
      await api.updateTutorCapacity(newVal);
      updateUser({ maxCapacity: newVal });
      showToast('Capacity updated successfully', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleSlotClick = async (dateStr, hour) => {
    if (dateStr < todayStr) {
      showToast('Cannot set or modify availability for past dates.', 'error');
      return;
    }

    const existingSlot = mySlots.find((s) => s.date === dateStr && s.startHour === hour);
    if (existingSlot) {
      const slotId = existingSlot.id || existingSlot._id;
      const activeBookingsForSlot = myBookings.filter(
        (b) => b.slotId === slotId && ['pending', 'confirmed'].includes(b.status)
      );
      if (activeBookingsForSlot.length > 0) {
        showToast(
          'Cannot remove a slot that has active bookings or pending requests.',
          'error'
        );
        return;
      }
    }

    try {
      const res = await api.toggleSlot(dateStr, hour);
      showToast(res.message || 'Availability updated', 'success');
      await loadDashboardData();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const getSlotProps = useCallback(
    (day, hour, dateStr) => {
      if (dateStr && dateStr < todayStr) {
        return {
          className: 'slot-past',
          label: '',
          onClick: () => handleSlotClick(dateStr, hour)
        };
      }

      const slot = mySlots.find((s) => s.date === dateStr && s.startHour === hour);
      if (!slot) {
        return {
          className: '',
          label: '',
          onClick: () => handleSlotClick(dateStr, hour)
        };
      }

      const slotId = slot.id || slot._id;
      const bookingsForSlot = myBookings.filter(
        (b) => b.slotId === slotId && b.date === dateStr && ['pending', 'confirmed'].includes(b.status)
      );
      const maxCap = Number(capacity) || 1;

      if (bookingsForSlot.length >= maxCap) {
        let label = `Fully Booked (${bookingsForSlot.length}/${maxCap})`;
        if (bookingsForSlot.length === 1) {
          const b = bookingsForSlot[0];
          const statusSuffix = b.status === 'pending' ? ' (Pending)' : '';
          label = `Booked by ${b.studentName || 'Student'}${statusSuffix}`;
        }
        return {
          className: 'status-booked',
          label,
          onClick: () => handleSlotClick(dateStr, hour)
        };
      }

      if (bookingsForSlot.length > 0) {
        return {
          className: 'tutor-available',
          label: `${bookingsForSlot.length}/${maxCap} Booked — Available`,
          onClick: () => handleSlotClick(dateStr, hour)
        };
      }

      return {
        className: 'tutor-available',
        label: `${user?.name} — ${subjectDisplay}`,
        onClick: () => handleSlotClick(dateStr, hour)
      };
    },
    [mySlots, myBookings, capacity, todayStr, user?.name, subjectDisplay]
  );

  // Weekly Stats
  const { availableCount, bookedCount } = useMemo(() => {
    const weekDateStrings = new Set(weekDates.map(getLocalDateStr));
    let available = 0;
    let booked = 0;
    const maxCap = Number(capacity) || 1;

    mySlots.forEach((slot) => {
      if (!weekDateStrings.has(slot.date)) return;
      const slotId = slot.id || slot._id;
      const count = myBookings.filter(
        (b) =>
          b.slotId === slotId &&
          b.date === slot.date &&
          ['pending', 'confirmed'].includes(b.status)
      ).length;
      if (count >= maxCap) booked++;
      else available++;
    });

    return { availableCount: available, bookedCount: booked };
  }, [mySlots, myBookings, weekDates, capacity]);

  const upcomingBookings = useMemo(
    () => myBookings.filter((b) => b.date >= todayStr),
    [myBookings, todayStr]
  );

  const pendingList = useMemo(
    () => upcomingBookings.filter((b) => b.status === 'pending'),
    [upcomingBookings]
  );

  const confirmedList = useMemo(() => {
    return upcomingBookings
      .filter((b) => b.status === 'confirmed')
      .sort((a, b) => {
        if (a.date !== b.date) return a.date.localeCompare(b.date);
        return a.startHour - b.startHour;
      });
  }, [upcomingBookings]);

  const handleBookingDecision = async (booking, status) => {
    const id = booking.id || booking._id;
    if (
      status === 'rejected' &&
      !window.confirm(`Are you sure you want to decline ${booking.studentName}'s request?`)
    ) {
      return;
    }

    try {
      await api.updateBookingStatus(id, status);
      showToast(
        status === 'confirmed'
          ? `Booking with ${booking.studentName} confirmed!`
          : 'Request declined.',
        'success'
      );
      await loadDashboardData();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  return (
    <>
      <Navbar />

      <main className="container">
        <div
          className="mb-md mt-lg"
          style={{
            background: 'var(--bg-color)',
            padding: 'var(--space-md)',
            borderRadius: 'var(--radius-md)',
            boxShadow: 'var(--shadow-sm)',
            border: '1px solid var(--border-color)',
            display: 'flex',
            gap: 'var(--space-lg)',
            alignItems: 'center',
            flexWrap: 'wrap'
          }}
        >
          <div>
            <h2 style={{ margin: 0, fontSize: '1.2rem' }}>
              Welcome back, {user?.name || 'Tutor'}!
            </h2>
          </div>

          <div
            style={{
              display: 'flex',
              gap: 'var(--space-lg)',
              marginLeft: 'auto',
              textAlign: 'center',
              flexWrap: 'wrap'
            }}
          >
            <div>
              <span
                style={{
                  color: 'var(--text-muted)',
                  display: 'block',
                  fontSize: '0.8rem',
                  textTransform: 'uppercase'
                }}
              >
                Rating
              </span>
              <strong style={{ fontSize: '1.1rem' }}>{stats.rating || '4.9/5'}</strong>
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
                Hours Taught
              </span>
              <strong style={{ fontSize: '1.1rem' }}>{stats.hoursTaught ?? 0}</strong>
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
                Subjects
              </span>
              <strong style={{ fontSize: '1.1rem' }}>{subjectDisplay}</strong>
            </div>
          </div>
        </div>

        <div className="dashboard-header">
          <div>
            <h1>Manage Availability</h1>
            <p className="mt-sm">
              Click on empty slots to mark them as available. Click again to remove availability.
            </p>
          </div>
          <div className="dashboard-stats">
            <div className="stat-pill">
              Available: <strong>{availableCount}</strong>
            </div>
            <div className="stat-pill">
              Booked: <strong>{bookedCount}</strong>
            </div>
          </div>
        </div>

        <div
          className="mb-md"
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 'var(--space-md)'
          }}
        >
          <h2>Availability Schedule</h2>
          <div style={{ display: 'flex', gap: 'var(--space-sm)', alignItems: 'center' }}>
            <label
              htmlFor="tutor-capacity-setting"
              style={{ fontSize: '0.9rem', color: 'var(--text-muted)', marginBottom: 0 }}
            >
              Max Students per Slot:
            </label>
            <input
              type="number"
              id="tutor-capacity-setting"
              min="1"
              max="10"
              value={capacity}
              onChange={handleCapacityChange}
              style={{
                width: 70,
                padding: '4px 8px',
                border: '1px solid var(--border-color)',
                borderRadius: 'var(--radius-sm)'
              }}
            />
          </div>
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

        {/* Pending Requests Section */}
        <div className="mb-lg mt-lg">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h2>Pending Student Requests</h2>
            <span className="role-badge badge-pending">{pendingList.length} Pending</span>
          </div>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginTop: 4 }}>
            Review and accept or decline incoming session requests from students.
          </p>

          <div className="mt-md">
            {pendingList.length === 0 ? (
              <div
                className="empty-state"
                style={{
                  padding: 'var(--space-md)',
                  textAlign: 'left',
                  background: 'var(--surface-color)',
                  border: '1px solid var(--border-color)',
                  borderRadius: 'var(--radius-sm)'
                }}
              >
                <p style={{ margin: 0 }}>No pending student requests right now.</p>
              </div>
            ) : (
              pendingList.map((booking) => {
                const id = booking.id || booking._id;
                const attachName = booking.attachmentOriginalName || booking.attachmentName;
                const attachUrl = booking.attachmentUrl || booking.attachmentData;

                return (
                  <div key={id} className="booking-card pending-highlight">
                    <div style={{ flex: 1, minWidth: 250 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <strong style={{ fontSize: '1.05rem', color: 'var(--text-main)' }}>
                          {booking.studentName}
                        </strong>
                        <span style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                          • {formatFullDate(booking.date)}, {formatHour(booking.startHour)} -{' '}
                          {formatHour(booking.endHour)}
                        </span>
                      </div>

                      <div style={{ marginTop: 6, fontSize: '0.95rem' }}>
                        <strong>Topic to Study:</strong>{' '}
                        <span style={{ color: 'var(--primary-color)', fontWeight: 600 }}>
                          {booking.topic || 'General Tutoring'}
                        </span>
                      </div>

                      {booking.specifics && (
                        <div style={{ marginTop: 4, color: 'var(--text-muted)', fontSize: '0.9rem' }}>
                          <strong>Notes from Student:</strong> {booking.specifics}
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
                              View / Download Attached File: {attachName}
                            </a>
                          ) : (
                            <span style={{ color: 'var(--text-muted)' }}>
                              Attached File: {attachName}
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    <div style={{ display: 'flex', gap: 'var(--space-sm)', alignItems: 'center' }}>
                      <button
                        type="button"
                        className="btn btn-sm btn-success"
                        onClick={() => handleBookingDecision(booking, 'confirmed')}
                      >
                        ✓ Accept
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm btn-danger"
                        onClick={() => handleBookingDecision(booking, 'rejected')}
                      >
                        ✕ Decline
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Confirmed Bookings Section */}
        <div className="mb-lg mt-lg">
          <h2>Upcoming Confirmed Sessions</h2>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginTop: 4 }}>
            Only active sessions for today and future dates are shown.
          </p>

          <div className="mt-md">
            {confirmedList.length === 0 ? (
              <div
                className="empty-state"
                style={{
                  padding: 'var(--space-md)',
                  textAlign: 'left',
                  background: 'var(--surface-color)',
                  border: '1px solid var(--border-color)',
                  borderRadius: 'var(--radius-sm)'
                }}
              >
                <p style={{ margin: 0 }}>No upcoming confirmed sessions.</p>
              </div>
            ) : (
              confirmedList.map((booking) => {
                const id = booking.id || booking._id;
                const attachName = booking.attachmentOriginalName || booking.attachmentName;
                const attachUrl = booking.attachmentUrl || booking.attachmentData;

                return (
                  <div key={id} className="booking-card">
                    <div style={{ flex: 1 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <strong style={{ color: 'var(--primary-color)', fontSize: '1.05rem' }}>
                          {booking.studentName}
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

                    <div>
                      <span className="role-badge badge-confirmed">✓ Confirmed</span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </main>
    </>
  );
}
