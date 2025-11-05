/**
 * Simple fee calculator used by tests and examples.
 * Inputs:
 *  - ratePlan: { base_minutes, base_fee_rupees, per_hour_rupees, max_daily_rupees }
 *  - entryTime: JS Date or ISO string
 *  - exitTime: JS Date or ISO string
 * Returns: { durationMinutes, feeRupees }
 */

function parseDate(d) {
  return d instanceof Date ? d : new Date(d);
}

function ceilDiv(a, b) {
  return Math.floor((a + b - 1) / b);
}

function calculateFee(ratePlan, entryTime, exitTime) {
  const entry = parseDate(entryTime);
  const exit = parseDate(exitTime);
  if (isNaN(entry) || isNaN(exit) || exit < entry) {
    throw new Error('Invalid entry/exit times');
  }

  const durationMs = exit - entry;
  const durationMinutes = Math.ceil(durationMs / 60000);

  const baseMinutes = ratePlan.base_minutes || 0;
  const baseFee = Number(ratePlan.base_fee_rupees || 0);
  const perHour = Number(ratePlan.per_hour_rupees || 0);
  const maxDaily = ratePlan.max_daily_rupees == null ? null : Number(ratePlan.max_daily_rupees);

  let fee = baseFee;
  const billableMinutes = Math.max(0, durationMinutes - baseMinutes);
  if (billableMinutes > 0) {
    const hours = ceilDiv(billableMinutes, 60);
    fee += hours * perHour;
  }

  if (maxDaily != null) {
    // If parked multiple days, cap per 24h period
    const days = Math.floor((durationMinutes) / (60 * 24));
    // charge cap for full days
    if (days > 0) {
      fee = Math.min(fee, (days + 1) * maxDaily);
    } else {
      fee = Math.min(fee, maxDaily);
    }
  }

  return { durationMinutes, feeRupees: fee };
}

module.exports = { calculateFee };
