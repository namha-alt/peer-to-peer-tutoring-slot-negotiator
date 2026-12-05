import React from 'react';
import { DAYS, HOURS, formatHour, formatShortDate, getLocalDateStr } from '../utils/dateUtils';

/**
 * Shared Monday-to-Sunday weekly calendar grid used by both Student and Tutor dashboards.
 * `getSlotProps(day, hour, dateStr)` returns { className, label, onClick }.
 */
export default function WeeklyCalendar({ weekDates, getSlotProps }) {
  return (
    <div className="calendar-container">
      <div className="calendar-header">
        <div className="calendar-day-header">Time</div>
        {DAYS.map((day, idx) => (
          <div key={day} className="calendar-day-header">
            {weekDates[idx] ? `${day} (${formatShortDate(weekDates[idx])})` : day}
          </div>
        ))}
      </div>

      <div className="calendar-body">
        <div className="calendar-time-labels">
          {HOURS.map((hour) => (
            <div key={hour} className="time-label">
              {formatHour(hour)}
            </div>
          ))}
        </div>

        {DAYS.map((day, dayIdx) => {
          const dateObj = weekDates[dayIdx];
          const dateStr = dateObj ? getLocalDateStr(dateObj) : '';
          const dayLabel = dateObj ? `${day} (${formatShortDate(dateObj)})` : day;

          return (
            <div key={day} className="calendar-day-col" data-day={dayLabel}>
              {HOURS.map((hour) => {
                const { className = '', label = '', onClick } = getSlotProps(day, hour, dateStr);
                return (
                  <div
                    key={`${day}-${hour}`}
                    className={`calendar-slot ${className}`.trim()}
                    onClick={onClick}
                    role={onClick ? 'button' : undefined}
                    tabIndex={onClick ? 0 : undefined}
                    onKeyDown={
                      onClick
                        ? (e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              onClick();
                            }
                          }
                        : undefined
                    }
                  >
                    <div className="slot-content">{label}</div>
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
}
