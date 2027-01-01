function calcSDLT(price, isAdditional = false, isNonResidential = false) {
  // England and Northern Ireland residential rates effective from 1 April 2025.
  const standard = [
    { from: 0, to: 125000, rate: 0 },
    { from: 125000, to: 250000, rate: 2 },
    { from: 250000, to: 925000, rate: 5 },
    { from: 925000, to: 1500000, rate: 10 },
    { from: 1500000, to: Infinity, rate: 12 },
  ];
  const additional = [
    { from: 0, to: 125000, rate: 5 },
    { from: 125000, to: 250000, rate: 7 },
    { from: 250000, to: 925000, rate: 10 },
    { from: 925000, to: 1500000, rate: 15 },
    { from: 1500000, to: Infinity, rate: 17 },
  ];
  const nonResidential = [
    { from: 0, to: 150000, rate: 0 },
    { from: 150000, to: 250000, rate: 2 },
    { from: 250000, to: Infinity, rate: 5 },
  ];
  const bands = isNonResidential ? nonResidential : isAdditional ? additional : standard;
  let sdlt = 0;
  bands.forEach(b => {
    if (price > b.from) {
      sdlt += (Math.min(price, b.to === Infinity ? price : b.to) - b.from) * b.rate / 100;
    }
  });
  // HMRC SDLT calculations are rounded down to the nearest whole pound.
  return Math.floor(sdlt);
}

function calcMortgageMonthly(principal, annualRate, termYears) {
  const amount = Number(principal);
  const rate = annualRate === '' || annualRate == null ? NaN : Number(annualRate);
  const years = Number(termYears);
  if (![amount, rate, years].every(Number.isFinite) || amount <= 0 || rate < 0 || years <= 0) return 0;

  const monthlyRate = rate / 1200;
  const months = years * 12;
  if (monthlyRate === 0) return Math.round(amount / months);

  const growth = Math.pow(1 + monthlyRate, months);
  const payment = amount * monthlyRate * growth / (growth - 1);
  return Number.isFinite(payment) ? Math.round(payment) : 0;
}

function calcPropertyMetrics(prop) {
  const purchasePrice = prop.purchasePrice || 0;
  const depositAmount = prop.depositAmount || 0;
  const depositPct = purchasePrice > 0 ? (depositAmount / purchasePrice) * 100 : 0;
  const estValue = prop.estValue || purchasePrice;
  const mortgageBalance = prop.mortgageType === 'none' ? 0 : (prop.mortgageBalance || 0);
  const equity = estValue - mortgageBalance;
  const equityPct = estValue > 0 ? (equity / estValue) * 100 : 0;
  const capitalGain = estValue - purchasePrice;
  const capitalGainPct = purchasePrice > 0 ? (capitalGain / purchasePrice) * 100 : 0;
  const ltv = estValue > 0 ? (mortgageBalance / estValue) * 100 : 0;
  const rentalMonthly = prop.rentalMonthly || 0;
  const rentalAnnual = rentalMonthly * 12;
  const mortgageMonthly = prop.mortgageType === 'none' ? 0 : (prop.mortgageMonthly || 0);
  const rentalYield = estValue > 0 && rentalAnnual > 0 ? (rentalAnnual / estValue) * 100 : 0;
  const netRentalMonthly = rentalMonthly - mortgageMonthly;
  const isNonResidential = ['commercial', 'land'].includes(prop.type);
  const isAdditional = !isNonResidential && ['buy-to-let', 'holiday-let'].includes(prop.type);
  const sdlt = prop.sdltOverrideEnabled ? Number(prop.sdltOverride || 0) : calcSDLT(purchasePrice, isAdditional, isNonResidential);

  let remainingYears = null;
  if (prop.mortgageEndDate) {
    const end = new Date(prop.mortgageEndDate);
    remainingYears = Math.max(0, (end - new Date()) / (1000 * 60 * 60 * 24 * 365.25));
  }

  return {
    purchasePrice, depositAmount, depositPct, estValue,
    mortgageBalance, equity, equityPct, capitalGain, capitalGainPct,
    ltv, rentalMonthly, rentalAnnual, mortgageMonthly, rentalYield,
    netRentalMonthly, sdlt, sdltIsOverridden: !!prop.sdltOverrideEnabled, remainingYears,
  };
}



// Keep the affordability planner aligned with the salary page: only the latest
// active employment record per person contributes to current annual income.
function selectCurrentPropertySalaryRecords(records = [], date = new Date()) {
  const today = date instanceof Date
    ? [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-')
    : String(date).slice(0, 10);
  const current = new Map();
  (Array.isArray(records) ? records : []).filter(Boolean).forEach(record => {
    const start = record.startDate || '';
    const end = record.endDate || (record.ongoing === false ? '' : '9999-12-31');
    if ((start && start > today) || !end || end < today) return;
    const person = record.person ?? 0;
    const previous = current.get(person);
    if (!previous || start > (previous.startDate || '')) current.set(person, record);
  });
  return [...current.values()];
}
