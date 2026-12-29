import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  isBookingEnded,
  isBookingActive,
  isLoanEnded,
  isLoanActive,
} from './activity.js';

describe('activity lifecycle helpers', () => {
  const now = new Date('2026-12-11T12:00:00+08:00').getTime();

  describe('room bookings', () => {
    it('keeps future approved and pending bookings active on the dashboard', () => {
      const approved = { status: 'approved', end_time: '2026-12-11T14:00:00+08:00' };
      const pending = { status: 'pending', end_time: '2026-12-11T13:00:00+08:00' };

      assert.equal(isBookingActive(approved, now), true);
      assert.equal(isBookingEnded(approved, now), false);
      assert.equal(isBookingActive(pending, now), true);
      assert.equal(isBookingEnded(pending, now), false);
    });

    it('marks bookings as ended once end_time is reached or passed', () => {
      const exactEnd = { status: 'approved', end_time: '2026-12-11T12:00:00+08:00' };
      const pastEnd = { status: 'approved', end_time: '2026-12-11T11:59:59+08:00' };

      assert.equal(isBookingEnded(exactEnd, now), true);
      assert.equal(isBookingActive(exactEnd, now), false);
      assert.equal(isBookingEnded(pastEnd, now), true);
      assert.equal(isBookingActive(pastEnd, now), false);
    });

    it('marks rejected and cancelled bookings as ended regardless of end_time', () => {
      const rejected = { status: 'rejected', end_time: '2026-12-12T10:00:00+08:00' };
      const cancelled = { status: 'cancelled', end_time: '2026-12-12T10:00:00+08:00' };

      assert.equal(isBookingEnded(rejected, now), true);
      assert.equal(isBookingActive(rejected, now), false);
      assert.equal(isBookingEnded(cancelled, now), true);
      assert.equal(isBookingActive(cancelled, now), false);
    });
  });

  describe('equipment loans', () => {
    it('keeps pending, approved, and checked_out (including overdue) loans active', () => {
      for (const status of ['pending', 'pending_lecturer', 'pending_technician', 'approved', 'checked_out']) {
        const loan = { status, is_overdue: status === 'checked_out' };
        assert.equal(isLoanActive(loan), true, `${status} should be active`);
        assert.equal(isLoanEnded(loan), false, `${status} should not be ended`);
      }
    });

    it('marks returned, rejected, and cancelled loans as ended', () => {
      for (const status of ['returned', 'rejected', 'cancelled']) {
        const loan = { status };
        assert.equal(isLoanEnded(loan), true, `${status} should be ended`);
        assert.equal(isLoanActive(loan), false, `${status} should not be active`);
      }
    });
  });
});
