const ENDED_BOOKING_STATUSES = new Set(['rejected', 'cancelled']);
const ENDED_LOAN_STATUSES = new Set(['returned', 'rejected', 'cancelled']);

function normalizeStatus(status) {
  return String(status || '').trim().toLowerCase();
}

/**
 * Returns true once a room booking is rejected/cancelled or its end_time has passed.
 */
export function isBookingEnded(booking, nowMs = Date.now()) {
  if (!booking) return false;
  if (ENDED_BOOKING_STATUSES.has(normalizeStatus(booking.status))) {
    return true;
  }
  if (!booking.end_time) return false;
  const endMs = new Date(booking.end_time).getTime();
  return Number.isFinite(endMs) && endMs <= nowMs;
}

/**
 * Returns true while a room booking is still pending/approved and has not ended yet.
 */
export function isBookingActive(booking, nowMs = Date.now()) {
  return Boolean(booking) && !isBookingEnded(booking, nowMs);
}

/**
 * Returns true once an equipment loan is returned, rejected, or cancelled.
 * Overdue or checked-out loans remain active until returned.
 */
export function isLoanEnded(loan) {
  if (!loan) return false;
  return Boolean(loan.archived_at) || ENDED_LOAN_STATUSES.has(normalizeStatus(loan.status));
}

/**
 * Returns true while an equipment loan is still in progress or awaiting return.
 */
export function isLoanActive(loan) {
  return Boolean(loan) && !isLoanEnded(loan);
}
