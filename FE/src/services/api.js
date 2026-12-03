import { localFallbackApi } from './localFallback';

const API_BASE = import.meta.env.VITE_API_URL || '';
const TOKEN_KEY = 'SlotSync_token';

async function request(endpoint, options = {}, fallbackFn) {
  const token = localStorage.getItem(TOKEN_KEY);
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {})
  };

  try {
    const res = await fetch(`${API_BASE}${endpoint}`, {
      ...options,
      headers
    });

    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      // Proxy or server unreachable (e.g. Vite proxy returning 500 HTML/text when CE2 is stopped)
      if (fallbackFn) {
        return fallbackFn();
      }
      throw new Error('Backend server is unreachable');
    }

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.message || 'Request failed');
    }
    return data;
  } catch (err) {
    if (
      fallbackFn &&
      (err.name === 'TypeError' ||
        err.message === 'Failed to fetch' ||
        err.message === 'Backend server is unreachable')
    ) {
      return fallbackFn();
    }
    throw err;
  }
}

export const api = {
  register: (payload) =>
    request(
      '/api/auth/register',
      { method: 'POST', body: JSON.stringify(payload) },
      () => localFallbackApi.register(payload)
    ),

  login: (payload) =>
    request(
      '/api/auth/login',
      { method: 'POST', body: JSON.stringify(payload) },
      () => localFallbackApi.login(payload)
    ),

  getMe: () =>
    request('/api/auth/me', { method: 'GET' }, () => localFallbackApi.getMe()),

  getTutors: () =>
    request('/api/users/tutors', { method: 'GET' }, () => localFallbackApi.getTutors()),

  updateTutorCapacity: (maxCapacity) =>
    request(
      '/api/users/tutor/capacity',
      { method: 'PUT', body: JSON.stringify({ maxCapacity }) },
      () => localFallbackApi.updateTutorCapacity(maxCapacity)
    ),

  getUserStats: () =>
    request('/api/users/stats', { method: 'GET' }, () => localFallbackApi.getUserStats()),

  getAvailableSlots: () =>
    request('/api/slots/available', { method: 'GET' }, () =>
      localFallbackApi.getAvailableSlots()
    ),

  getMySlots: () =>
    request('/api/slots/my', { method: 'GET' }, () => localFallbackApi.getMySlots()),

  toggleSlot: (date, startHour) =>
    request(
      '/api/slots/toggle',
      { method: 'POST', body: JSON.stringify({ date, startHour }) },
      () => localFallbackApi.toggleSlot(date, startHour)
    ),

  deleteSlot: (slotId, cancelReason) =>
    request(
      `/api/slots/${slotId}`,
      { method: 'DELETE', body: JSON.stringify({ cancelReason }) },
      () => localFallbackApi.deleteSlot(slotId, cancelReason)
    ),

  createBooking: (payload) =>
    request(
      '/api/bookings',
      { method: 'POST', body: JSON.stringify(payload) },
      () => localFallbackApi.createBooking(payload)
    ),

  getMyBookings: () =>
    request('/api/bookings/my', { method: 'GET' }, () => localFallbackApi.getMyBookings()),

  updateBookingStatus: (bookingId, status) =>
    request(
      `/api/bookings/${bookingId}/status`,
      { method: 'PATCH', body: JSON.stringify({ status }) },
      () => localFallbackApi.updateBookingStatus(bookingId, status)
    ),

  cancelBooking: (bookingId, cancelReason) =>
    request(
      `/api/bookings/${bookingId}/cancel`,
      { method: 'POST', body: JSON.stringify({ cancelReason }) },
      () => localFallbackApi.cancelBooking(bookingId, cancelReason)
    )
};
