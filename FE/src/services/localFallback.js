import { getLocalDateStr } from '../utils/dateUtils';

const STORAGE_KEY = 'SlotSync_data';
const SESSION_KEY = 'SlotSync_session';

const defaultData = {
  users: [],
  slots: [],
  bookings: []
};

function hashString(str) {
  let hash = 0;
  if (!str || str.length === 0) return hash.toString();
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash = hash & hash;
  }
  return hash.toString();
}

function getDb() {
  const raw = localStorage.getItem(STORAGE_KEY);
  return raw ? JSON.parse(raw) : { users: [], slots: [], bookings: [] };
}

function saveDb(data) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

function generateId() {
  return Math.random().toString(36).substring(2, 11) + Date.now().toString(36);
}

function intervalsOverlap(startA, endA, startB, endB) {
  return startA < endB && endA > startB;
}

function getActiveUser() {
  const raw = localStorage.getItem(SESSION_KEY);
  if (!raw) throw new Error('Not authorized. Please sign in.');
  return JSON.parse(raw);
}

/**
 * Offline localStorage fallback mirroring CE1 data.js + CE2 response structures.
 * Used automatically if the Express backend server is not running locally.
 */
export const localFallbackApi = {
  register({ name, email, password, role, subjects = [], maxCapacity = 1 }) {
    const data = getDb();
    const normalizedEmail = email.toLowerCase().trim();
    if (data.users.find((u) => u.email === normalizedEmail)) {
      throw new Error('An account with this email is already registered');
    }
    const formattedSubjects =
      role === 'tutor'
        ? Array.isArray(subjects) && subjects.length > 0
          ? subjects
          : ['General']
        : [];
    const user = {
      id: generateId(),
      name: name.trim(),
      email: normalizedEmail,
      passwordHash: hashString(password),
      role,
      subjects: formattedSubjects,
      maxCapacity: role === 'tutor' ? Number(maxCapacity) || 1 : 1,
      rating: '4.9/5'
    };
    data.users.push(user);
    saveDb(data);
    const token = `local_${user.id}`;
    return {
      success: true,
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        subjects: user.subjects,
        maxCapacity: user.maxCapacity,
        rating: user.rating
      }
    };
  },

  login({ email, password }) {
    const data = getDb();
    const user = data.users.find((u) => u.email === email.toLowerCase().trim());
    if (!user || user.passwordHash !== hashString(password)) {
      throw new Error('Invalid email or password');
    }
    const token = `local_${user.id}`;
    return {
      success: true,
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        subjects: user.subjects || [],
        maxCapacity: user.maxCapacity || 1,
        rating: user.rating || '4.9/5'
      }
    };
  },

  getMe() {
    const session = getActiveUser();
    const data = getDb();
    const user = data.users.find((u) => u.id === session.id);
    if (!user) throw new Error('User not found');
    return {
      success: true,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        subjects: user.subjects || [],
        maxCapacity: user.maxCapacity || 1,
        rating: user.rating || '4.9/5'
      }
    };
  },

  getTutors() {
    const data = getDb();
    const tutors = data.users.filter((u) => u.role === 'tutor');
    const result = tutors.map((tutor) => {
      const slots = data.slots.filter((s) => s.tutorId === tutor.id && s.status === 'available');
      let openSlots = 0;
      for (const slot of slots) {
        const activeCount = data.bookings.filter(
          (b) => b.slotId === slot.id && ['pending', 'confirmed'].includes(b.status)
        ).length;
        if (activeCount < (tutor.maxCapacity || 1)) openSlots++;
      }
      const displaySubjects =
        tutor.subjects && tutor.subjects.length > 0 ? tutor.subjects.join(', ') : 'General';
      return {
        id: tutor.id,
        name: tutor.name,
        subjects: displaySubjects,
        subject: displaySubjects,
        maxCapacity: tutor.maxCapacity || 1,
        rating: tutor.rating || '4.9/5',
        openSlots
      };
    });
    return { success: true, count: result.length, data: result };
  },

  updateTutorCapacity(maxCapacity) {
    const session = getActiveUser();
    const cap = parseInt(maxCapacity, 10);
    if (isNaN(cap) || cap < 1 || cap > 10) {
      throw new Error('Capacity must be an integer between 1 and 10');
    }
    const data = getDb();
    const idx = data.users.findIndex((u) => u.id === session.id);
    if (idx === -1) throw new Error('User not found');
    data.users[idx].maxCapacity = cap;
    saveDb(data);
    return { success: true, maxCapacity: cap };
  },

  getUserStats() {
    const session = getActiveUser();
    const data = getDb();
    if (session.role === 'tutor') {
      const confirmed = data.bookings.filter(
        (b) => b.tutorId === session.id && b.status === 'confirmed'
      ).length;
      const pending = data.bookings.filter(
        (b) => b.tutorId === session.id && b.status === 'pending'
      ).length;
      const available = data.slots.filter(
        (s) => s.tutorId === session.id && s.status === 'available'
      ).length;
      return {
        success: true,
        data: {
          hoursTaught: confirmed,
          rating: '4.9/5',
          availableSlots: available,
          pendingRequests: pending,
          confirmedSessions: confirmed
        }
      };
    }
    const confirmed = data.bookings.filter(
      (b) => b.studentId === session.id && b.status === 'confirmed'
    ).length;
    const active = data.bookings.filter(
      (b) => b.studentId === session.id && ['pending', 'confirmed'].includes(b.status)
    ).length;
    return {
      success: true,
      data: {
        hoursLearned: confirmed,
        attendance: '100%',
        activeRequests: active,
        weeklyLimit: 5
      }
    };
  },

  getAvailableSlots() {
    const data = getDb();
    const result = data.slots
      .filter((s) => s.status === 'available')
      .map((slot) => {
        const tutor = data.users.find((u) => u.id === slot.tutorId);
        const maxCapacity = tutor ? tutor.maxCapacity || 1 : 1;
        const activeBookings = data.bookings
          .filter((b) => b.slotId === slot.id && ['pending', 'confirmed'].includes(b.status))
          .map((b) => ({ studentId: b.studentId, status: b.status }));
        const displaySubjects =
          tutor && tutor.subjects && tutor.subjects.length > 0
            ? tutor.subjects.join(', ')
            : 'General';
        return {
          ...slot,
          _id: slot.id,
          tutorName: tutor ? tutor.name : 'Unknown Tutor',
          tutorSubject: displaySubjects,
          tutorMaxCapacity: maxCapacity,
          bookedCount: activeBookings.length,
          isFull: activeBookings.length >= maxCapacity,
          activeBookings
        };
      });
    return { success: true, count: result.length, data: result };
  },

  getMySlots() {
    const session = getActiveUser();
    const data = getDb();
    const slots = data.slots
      .filter((s) => s.tutorId === session.id && s.status === 'available')
      .map((slot) => {
        const bookings = data.bookings
          .filter((b) => b.slotId === slot.id && ['pending', 'confirmed'].includes(b.status))
          .map((b) => {
            const student = data.users.find((u) => u.id === b.studentId);
            return {
              ...b,
              studentId: student ? { _id: student.id, name: student.name, email: student.email } : b.studentId
            };
          });
        return { ...slot, _id: slot.id, bookings };
      });
    return { success: true, count: slots.length, data: slots };
  },

  toggleSlot(date, startHour) {
    const session = getActiveUser();
    const data = getDb();
    const todayStr = getLocalDateStr();
    if (date < todayStr) throw new Error('Cannot set availability for past dates');

    const idx = data.slots.findIndex(
      (s) => s.tutorId === session.id && s.date === date && s.startHour === startHour
    );
    if (idx >= 0) {
      const hasBookings = data.bookings.some(
        (b) => b.slotId === data.slots[idx].id && ['pending', 'confirmed'].includes(b.status)
      );
      if (hasBookings) {
        throw new Error(
          'Cannot remove this slot because students have active bookings or requests for it.'
        );
      }
      data.slots.splice(idx, 1);
      saveDb(data);
      return { success: true, action: 'removed', message: 'Slot removed successfully' };
    }
    const dayName = new Date(`${date}T00:00:00`).toLocaleDateString('en-US', { weekday: 'long' });
    const newSlot = {
      id: generateId(),
      tutorId: session.id,
      day: dayName,
      date,
      startHour,
      endHour: startHour + 1,
      status: 'available'
    };
    data.slots.push(newSlot);
    saveDb(data);
    return { success: true, action: 'created', message: 'Slot marked available', data: newSlot };
  },

  deleteSlot(slotId, cancelReason = 'Slot removed by tutor') {
    const session = getActiveUser();
    const data = getDb();
    const idx = data.slots.findIndex((s) => s.id === slotId && s.tutorId === session.id);
    if (idx === -1) throw new Error('Slot not found or unauthorized');

    data.bookings.forEach((b) => {
      if (b.slotId === slotId && ['pending', 'confirmed'].includes(b.status)) {
        b.status = 'cancelled';
        b.cancelledBy = 'tutor';
        b.cancelReason = cancelReason;
        b.cancelledAt = new Date().toISOString();
      }
    });
    data.slots.splice(idx, 1);
    saveDb(data);
    return { success: true, message: 'Slot and associated bookings cancelled successfully' };
  },

  createBooking({ slotId, date, topic, specifics, attachmentUrl, attachmentOriginalName }) {
    const session = getActiveUser();
    const data = getDb();
    const slot = data.slots.find((s) => s.id === slotId);
    if (!slot) throw new Error('Slot not found');

    const todayStr = getLocalDateStr();
    if (date < todayStr) throw new Error('Cannot book slots for past dates');

    const tutor = data.users.find((u) => u.id === slot.tutorId);
    const maxCap = tutor ? tutor.maxCapacity || 1 : 1;

    const slotActive = data.bookings.filter(
      (b) => b.slotId === slot.id && b.date === date && ['pending', 'confirmed'].includes(b.status)
    );
    if (slotActive.some((b) => b.studentId === session.id)) {
      throw new Error('You have already requested or booked this slot');
    }
    if (slotActive.length >= maxCap) {
      throw new Error('This slot is already fully booked');
    }

    const studentActive = data.bookings.filter(
      (b) => b.studentId === session.id && ['pending', 'confirmed'].includes(b.status)
    );
    if (studentActive.length >= 5) {
      throw new Error('You have reached your limit of active booking requests.');
    }
    const overlaps = studentActive.some(
      (b) => b.date === date && intervalsOverlap(b.startHour, b.endHour, slot.startHour, slot.endHour)
    );
    if (overlaps) {
      throw new Error('This slot overlaps with one of your existing bookings.');
    }

    const booking = {
      id: generateId(),
      slotId: slot.id,
      studentId: session.id,
      tutorId: slot.tutorId,
      day: slot.day,
      date,
      startHour: slot.startHour,
      endHour: slot.endHour,
      topic: topic && topic.trim() ? topic.trim() : 'General Tutoring',
      specifics: specifics && specifics.trim() ? specifics.trim() : '',
      attachmentUrl: attachmentUrl || '',
      attachmentOriginalName: attachmentOriginalName || '',
      status: 'pending',
      requestedAt: new Date().toISOString()
    };
    data.bookings.push(booking);
    saveDb(data);
    return { success: true, data: booking };
  },

  getMyBookings() {
    const session = getActiveUser();
    const data = getDb();
    const list = data.bookings
      .filter((b) => (session.role === 'student' ? b.studentId === session.id : b.tutorId === session.id))
      .map((b) => {
        const tutor = data.users.find((u) => u.id === b.tutorId);
        const student = data.users.find((u) => u.id === b.studentId);
        return {
          ...b,
          _id: b.id,
          tutorName: tutor ? tutor.name : 'Unknown Tutor',
          studentName: student ? student.name : 'Unknown Student'
        };
      });
    return { success: true, count: list.length, data: list };
  },

  updateBookingStatus(bookingId, status) {
    const data = getDb();
    const booking = data.bookings.find((b) => b.id === bookingId);
    if (!booking) throw new Error('Booking not found');
    booking.status = status;
    if (status === 'confirmed') booking.confirmedAt = new Date().toISOString();
    if (status === 'rejected') booking.rejectedAt = new Date().toISOString();
    saveDb(data);
    return { success: true, data: booking };
  },

  cancelBooking(bookingId, cancelReason = '') {
    const session = getActiveUser();
    const data = getDb();
    const booking = data.bookings.find((b) => b.id === bookingId);
    if (!booking) throw new Error('Booking not found');
    booking.status = 'cancelled';
    booking.cancelledBy = session.role;
    booking.cancelReason = cancelReason || `Cancelled by ${session.role}`;
    booking.cancelledAt = new Date().toISOString();
    saveDb(data);
    return { success: true, data: booking };
  }
};
