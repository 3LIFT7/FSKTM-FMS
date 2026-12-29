const { withTransaction } = require('../config/db');

// Run both transitions in one transaction so a deleted request always has a notification.
async function processExpiredRequests() {
  return withTransaction(async (tx) => {
    const rooms = await tx.query(`
      UPDATE location_bookings SET archived_at = CURRENT_TIMESTAMP
      WHERE archived_at IS NULL AND end_time <= CURRENT_TIMESTAMP
        AND (status = 'approved' OR (status = 'cancelled' AND approved_by IS NOT NULL))
    `);
    const roomExpired = await tx.query(`
      WITH expired AS (
        DELETE FROM location_bookings
        WHERE archived_at IS NULL AND end_time <= CURRENT_TIMESTAMP
          AND (status IN ('pending', 'rejected') OR (status = 'cancelled' AND approved_by IS NULL))
        RETURNING booking_id, user_id, location_id
      )
      INSERT INTO user_notifications (user_id, type, title, message, entity_type, entity_id)
      SELECT e.user_id, 'room_booking', 'Room request expired',
             'Your request for ' || COALESCE(l.name, 'the facility') || ' reached its end time without approval.',
             'room_booking', e.booking_id::text
      FROM expired e LEFT JOIN locations l ON l.location_id = e.location_id
    `);
    const loans = await tx.query(`
      UPDATE device_bookings SET archived_at = CURRENT_TIMESTAMP
      WHERE archived_at IS NULL AND expected_return_time <= CURRENT_TIMESTAMP
        AND (status IN ('approved', 'returned') OR (status = 'cancelled' AND approved_by IS NOT NULL))
    `);
    const loanExpired = await tx.query(`
      WITH expired AS (
        DELETE FROM device_bookings
        WHERE archived_at IS NULL AND expected_return_time <= CURRENT_TIMESTAMP
          AND (status IN ('pending', 'pending_lecturer', 'pending_technician', 'rejected')
               OR (status = 'cancelled' AND approved_by IS NULL))
        RETURNING loan_id, user_id, device_id
      )
      INSERT INTO user_notifications (user_id, type, title, message, entity_type, entity_id)
      SELECT e.user_id, 'device_loan', 'Device request expired',
             'Your request for ' || COALESCE(d.name, 'the device') || ' reached its end time without approval.',
             'device_loan', e.loan_id::text
      FROM expired e LEFT JOIN devices d ON d.device_id = e.device_id
    `);
    return { archivedRooms: rooms.rowCount, expiredRooms: roomExpired.rowCount,
      archivedLoans: loans.rowCount, expiredLoans: loanExpired.rowCount };
  });
}

function startRequestLifecycle(intervalMs = 30000) {
  let running = false;
  const tick = async () => {
    if (running) return;
    running = true;
    try {
      await processExpiredRequests();
    } catch (err) {
      console.error('Request lifecycle processing failed:', err);
    } finally {
      running = false;
    }
  };
  const timer = setInterval(tick, intervalMs);
  timer.unref();
  return () => clearInterval(timer);
}

module.exports = { processExpiredRequests, startRequestLifecycle };
