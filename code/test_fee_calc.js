const { calculateFee } = require('./fee_calculator');

// Example rate plans matching schema sample inserts (values in rupees)
const RATE_PLANS = {
  MOTORCYCLE: { base_minutes: 15, base_fee_rupees: 0.00, per_hour_rupees: 1.00, max_daily_rupees: 10.00 },
  CAR: { base_minutes: 30, base_fee_rupees: 0.50, per_hour_rupees: 2.00, max_daily_rupees: 20.00 },
  BUS: { base_minutes: 0, base_fee_rupees: 5.00, per_hour_rupees: 8.00, max_daily_rupees: 80.00 }
};

function fmt(rupees) {
  return `₹${Number(rupees).toFixed(2)}`;
}

function runExamples() {
  const now = new Date();
  const plus20 = new Date(now.getTime() + 20 * 60000); // +20 minutes
  const plus90 = new Date(now.getTime() + 90 * 60000); // +90 minutes
  const plus8h = new Date(now.getTime() + 8 * 60 * 60000); // +8 hours

  console.log('--- Fee calc examples ---');
  console.log('Motorcycle, 20 min (15 free):', calculateFee(RATE_PLANS.MOTORCYCLE, now, plus20));
  console.log('Car, 90 min (30 base ₹0.50):', calculateFee(RATE_PLANS.CAR, now, plus90));
  console.log('Bus, 8 hours:', calculateFee(RATE_PLANS.BUS, now, plus8h));
  console.log('\nFormatted:');
  const c1 = calculateFee(RATE_PLANS.MOTORCYCLE, now, plus20);
  console.log(`Motorcycle: ${c1.durationMinutes} min => ${fmt(c1.feeRupees)}`);
  const c2 = calculateFee(RATE_PLANS.CAR, now, plus90);
  console.log(`Car: ${c2.durationMinutes} min => ${fmt(c2.feeRupees)}`);
  const c3 = calculateFee(RATE_PLANS.BUS, now, plus8h);
  console.log(`Bus: ${c3.durationMinutes} min => ${fmt(c3.feeRupees)}`);
}

if (require.main === module) runExamples();
