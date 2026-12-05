import React, { useState, useEffect } from 'react';
import { formatFullDate, formatHour } from '../utils/dateUtils';
import { useToast } from '../context/ToastContext';

export default function BookingModal({ slot, dateStr, onClose, onSubmit }) {
  const { showToast } = useToast();
  const [topic, setTopic] = useState('');
  const [specifics, setSpecifics] = useState('');
  const [fileInfo, setFileInfo] = useState({ name: '', url: '' });
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setTopic('');
    setSpecifics('');
    setFileInfo({ name: '', url: '' });
    setSubmitting(false);
  }, [slot, dateStr]);

  if (!slot || !dateStr) return null;

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) {
      setFileInfo({ name: '', url: '' });
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      setFileInfo({ name: file.name, url: typeof reader.result === 'string' ? reader.result : '' });
    };
    reader.onerror = () => {
      setFileInfo({ name: file.name, url: '' });
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!topic.trim()) {
      showToast('Please specify a topic to study.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      await onSubmit({
        slotId: slot.id || slot._id,
        date: dateStr,
        topic: topic.trim(),
        specifics: specifics.trim(),
        attachmentUrl: fileInfo.url,
        attachmentOriginalName: fileInfo.name
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="modal-overlay"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-card">
        <div className="modal-header">
          <h3 style={{ margin: 0, fontSize: '1.3rem' }}>Request Tutoring Slot</h3>
          <button type="button" className="modal-close-btn" onClick={onClose} aria-label="Close">
            &times;
          </button>
        </div>

        <div
          style={{
            background: 'var(--bg-color)',
            padding: 'var(--space-sm) var(--space-md)',
            borderRadius: 'var(--radius-sm)',
            marginBottom: 'var(--space-md)',
            fontSize: '0.95rem'
          }}
        >
          <div>
            <strong>Tutor:</strong> {slot.tutorName} ({slot.tutorSubject})
          </div>
          <div style={{ marginTop: 4 }}>
            <strong>Time:</strong> {formatFullDate(dateStr)} at {formatHour(slot.startHour)} -{' '}
            {formatHour(slot.endHour)}
          </div>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="form-group mb-md">
            <label htmlFor="booking-topic" style={{ fontWeight: 500 }}>
              Topic to Study <span style={{ color: 'var(--error-color)' }}>*</span>
            </label>
            <input
              type="text"
              id="booking-topic"
              placeholder="e.g. Calculus: Derivatives, Binary Trees"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              required
            />
          </div>

          <div className="form-group mb-md">
            <label htmlFor="booking-specifics" style={{ fontWeight: 500 }}>
              Specific Questions or Notes (Optional)
            </label>
            <textarea
              id="booking-specifics"
              rows={3}
              placeholder="What specific problems or syllabus topics do you need help with?"
              value={specifics}
              onChange={(e) => setSpecifics(e.target.value)}
              style={{ resize: 'vertical' }}
            />
          </div>

          <div className="form-group mb-md">
            <label htmlFor="booking-file" style={{ fontWeight: 500 }}>
              Attach Reference PDF or Notes (Optional)
            </label>
            <input
              type="file"
              id="booking-file"
              accept=".pdf,.png,.jpg,.jpeg,.doc,.docx"
              onChange={handleFileChange}
              style={{ fontSize: '0.9rem' }}
            />
            <small style={{ display: 'block', color: 'var(--text-muted)', marginTop: 4 }}>
              Upload assignment sheet, syllabus PDF, or question image
            </small>
          </div>

          <div
            style={{
              display: 'flex',
              gap: 'var(--space-sm)',
              justifyContent: 'flex-end',
              marginTop: 'var(--space-lg)'
            }}
          >
            <button type="button" className="btn btn-outline" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? 'Submitting...' : 'Send Request to Tutor'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
