// ── Global Constants & Configuration ────────────────────
// Centralized configuration to reduce duplication across modules
// This file must load FIRST in index.html before all other JS files
// ═══════════════════════════════════════════════════

// UK TAX CONFIGURATION - Current UK tax year (2026/27)
// Shared by salary calculations and the tax summary. Thresholds remain frozen.
// Source: https://www.gov.uk/income-tax-rates
const UK_TAX = {
  personalAllowance: 12570,
  cgtAllowance: 3000,
  isaAllowance: 20000,
  bands: [
    { name: 'Personal allowance', from: 0, to: 12570, rate: 0, color: '#0a8f5c' },
    { name: 'Basic rate (20%)', from: 12570, to: 50270, rate: 20, color: '#1d6fca' },
    { name: 'Higher rate (40%)', from: 50270, to: 125140, rate: 40, color: '#b87309' },
    { name: 'Additional (45%)', from: 125140, to: Infinity, rate: 45, color: '#cc3333' },
  ],
  ni: {
    ptWeekly: 242, // Primary threshold (weekly)
    uelWeekly: 967, // Upper earnings limit (weekly)
    mainRate: 8,    // Main NI rate (between PT and UEL)
    upperRate: 2,   // Upper NI rate (above UEL)
  },
};

// UK TAX CONFIGURATION 2027/28 (next tax year projection)
// Thresholds/allowances below are projected as frozen; refresh when official
// 2027/28 rates and thresholds are published.
const UK_TAX_NEXT = {
  personalAllowance: 12570, // Frozen until 2028
  bands: [
    { name: 'Personal allowance', from: 0, to: 12570, rate: 0, color: '#0a8f5c' },
    { name: 'Basic rate (20%)', from: 12570, to: 50270, rate: 20, color: '#1d6fca' },
    { name: 'Higher rate (40%)', from: 50270, to: 125140, rate: 40, color: '#b87309' },
    { name: 'Additional (45%)', from: 125140, to: Infinity, rate: 45, color: '#cc3333' },
  ],
  ni: {
    ptWeekly: 242, // Frozen until 2028
    uelWeekly: 967, // Frozen until 2028
    mainRate: 8,
    upperRate: 2,
  },
  cgtAllowance: 3000, // Capital Gains Tax allowance (frozen at £3,000 until 2029)
  isaAllowance: 20000, // ISA allowance (frozen at £20,000 until 2030)
};

const UK_TAX_YEAR_LABEL = '2026/27';
const UK_TAX_NEXT_YEAR_LABEL = '2027/28';

// STUDENT LOAN RULES - Used in debts.js for student loan repayment calculations
// Thresholds are annual income before repayments start
// Rates apply to income above the threshold
const UK_STUDENT_LOAN_RULES = {
  // PAYE thresholds for 2026/27. Update when the next tax-year thresholds are confirmed.
  plan1: { threshold: 26900, rate: 9, interestRate: 4.1, writeoffYears: 25 },
  plan2: { threshold: 29385, rate: 9, interestRate: 4.1, interestRateMax: 6, interestUpperThreshold: 52885, writeoffYears: 30 },
  plan4: { threshold: 33795, rate: 9, interestRate: 4.1, writeoffYears: 30 },
  plan5: { threshold: 25000, rate: 9, interestRate: 4.1, writeoffYears: 40 },
  postgrad: { threshold: 21000, rate: 6, interestRate: 6, writeoffYears: 30 }
};

// STUDENT LOAN RULES - 2027/28 forecast assumptions from 6 April 2027.
// Plan 1: SLC announcement (10 Aug 2026). Plan 2, Plan 5 and Postgraduate:
// SLC announcement (12 Nov 2026). Plan 4 is an estimate: £33,795 uprated
// by 4.1% RPI and rounded up to £5; no 2027/28 Plan 4 threshold was found
// in the published SLC/HMRC guidance at the time of this update.
// Rates remain 9% undergraduate / 6% postgraduate.
const UK_STUDENT_LOAN_RULES_NEXT = {
  plan1: { threshold: 28005, rate: 9, interestRate: 4.1, writeoffYears: 25 },
  plan2: { threshold: 29385, rate: 9, interestRate: 4.1, interestRateMax: 6, interestUpperThreshold: 52885, writeoffYears: 30 },
  plan4: { threshold: 35185, thresholdEstimated: true, rate: 9, interestRate: 4.1, writeoffYears: 30 },
  plan5: { threshold: 26025, rate: 9, interestRate: 4.1, writeoffYears: 40 },
  postgrad: { threshold: 21000, rate: 6, interestRate: 6, writeoffYears: 30 }
};

function getUKStudentLoanPlan(debt, fallbackPlan = null) {
  const stored = String(debt?.studentLoanPlan || '').toLowerCase();
  if (typeof UK_STUDENT_LOAN_RULES !== 'undefined' && UK_STUDENT_LOAN_RULES[stored]) return stored;
  const name = String(debt?.name || '').toLowerCase();
  if (name.includes('postgrad')) return 'postgrad';
  const match = name.match(/plan\s*([1245])/i);
  if (match) return `plan${match[1]}`;
  return typeof UK_STUDENT_LOAN_RULES !== 'undefined' && UK_STUDENT_LOAN_RULES[fallbackPlan] ? fallbackPlan : null;
}

// ISA INFORMATION - Used in accounts.js, overview.js, and tax.js
// UK ISA types with annual contribution limits and descriptions
// Note: Stocks & Shares ISA and Cash ISA share the £20,000 allowance
const ISA_INFO = {
  'stocks-isa': { name: 'Stocks & Shares ISA', limit: 20000, color: '#0a8f5c', desc: 'Invest in stocks, funds & ETFs. Tax-free gains. £20k/yr.' },
  'cash-isa': { name: 'Cash ISA', limit: 20000, color: '#1d6fca', desc: 'Tax-free interest on cash savings. £20k/yr.' },
  'lifetime-isa': { name: 'Lifetime ISA (LISA)', limit: 4000, color: '#5046e5', desc: '25% Gov bonus. First home or retirement. £4k/yr. Age 18–39.' },
  'help-to-buy-isa': { name: 'Help to Buy ISA', limit: 2400, color: '#b03070', desc: 'Existing holders only. Maximum £200 monthly contributions (£2,400 per tax year); Help to Buy bonus is capped at £3,000 on £12,000 qualifying savings. Closed to new applicants Dec 2019.' },
  'innovative-isa': { name: 'Innovative Finance ISA', limit: 20000, color: '#0b7a6e', desc: 'P2P lending wrapper. Higher risk. £20k/yr (shared allowance).' },
  'junior-isa': { name: 'Junior ISA', limit: 9000, color: '#b87309', desc: 'Tax-free savings for under 18s. £9k/yr.' },
};

// ACCOUNT ICONS - Used in accounts.js for visual account type indicators
// Maps account type keys to emoji icons for UI display
const ACC_ICONS = {
  'current': '🏦',
  'savings': '💰',
  'joint': '👫',
  'stocks-isa': '📈',
  'cash-isa': '🏛',
  'lifetime-isa': '🏠',
  'help-to-buy-isa': '🔑',
  'innovative-isa': '💡',
  'junior-isa': '🎓',
  'pension': '🏦',
  'premium-bonds-acc': '🎰',
  'credit-card': '💳',
  'other': '◈'
};

// ACCOUNT COLORS - Used in accounts.js for visual account type indicators
// Maps account type keys to CSS color variables for consistent theming
const ACC_COL = {
  'current': 'var(--blue)',
  'savings': 'var(--green)',
  'joint': 'var(--teal)',
  'stocks-isa': 'var(--green)',
  'cash-isa': 'var(--blue)',
  'lifetime-isa': 'var(--accent)',
  'help-to-buy-isa': 'var(--pink)',
  'innovative-isa': 'var(--teal)',
  'junior-isa': 'var(--amber)',
  'pension': 'var(--purple)',
  'premium-bonds-acc': 'var(--amber)',
  'credit-card': 'var(--red)',
  'other': 'var(--muted2)'
};

// TYPE COLORS FOR CHARTS - Used in overview.js for donut/bar charts
// Maps asset type keys to hex colors for consistent chart coloring
const TYPE_COLORS = {
  stocks: '#1d6fca',
  isa: '#0a8f5c',
  crypto: '#b87309',
  cash: '#7c7b8a',
  pension: '#5046e5',
  property: '#b03070',
  other: '#0b7a6e',
  current: '#6b7280',
  savings: '#0a8f5c',
  joint: '#1d6fca',
  'premium bonds': '#ff9800',
};

// DEBT TYPES - Used in debts.js for debt type dropdown and categorization
const DEBT_TYPES = ['Loan', 'Mortgage', 'Credit-card', 'Student', 'Car', 'Other'];

// HOLDING TYPES - Used in investments.js for holding type categorization
const HOLDING_TYPES = ['stocks', 'isa', 'crypto', 'cash', 'pension', 'property', 'other'];

// WRAPPER TYPES - Used in investments.js for account wrapper dropdown
// GIA = General Investment Account (no tax wrapper)
const WRAPPER_TYPES = ['', 'stocks-isa', 'cash-isa', 'lifetime-isa', 'pension', 'gia'];

// GOAL EMOJIS - Used in goals.js for goal category selection
// Maps emoji icons to goal category labels
const GOAL_EMOJIS = [
  { value: '🏠', label: 'House' },
  { value: '🚗', label: 'Car' },
  { value: '✈️', label: 'Vacation' },
  { value: '🎓', label: 'Education' },
  { value: '🏖️', label: 'Retirement' },
  { value: '💰', label: 'Savings' },
  { value: '🏦', label: 'Bank' },
  { value: '📈', label: 'Investment' },
  { value: '🎯', label: 'Goal' },
  { value: '🏆', label: 'Achievement' },
  { value: '💍', label: 'Wedding' },
  { value: '🏥', label: 'Health' },
  { value: '📚', label: 'Books' },
  { value: '🎮', label: 'Gaming' },
  { value: '🍔', label: 'Food' },
  { value: '🛡️', label: 'Emergency' },
  { value: '🎁', label: 'Gift' },
  { value: '🏃', label: 'Fitness' },
  { value: '🎨', label: 'Hobby' },
  { value: '◐', label: 'Default' },
];

// PREMIUM BOND TIERS - Used in premium-bonds.js for prize tier dropdown
// NS&I premium bond prize amounts (in GBP)
const PB_TIERS = [25, 50, 100, 500, 1000, 5000, 25000, 50000, 100000, 1000000];

// DOM ELEMENT IDS - Used across the site for dynamic element lookup
// Centralized to avoid hardcoding IDs in multiple places
const DOM_IDS = {
  personManagement: 'personManagement',
};

// SALARY PERKS - Used in salary.js for salary perk tracking
// Maps perk values to labels and icons for UI display
const SALARY_PERKS = [
  { value: 'car', label: 'Company car', icon: '🚗' },
  { value: 'healthcare', label: 'Private healthcare', icon: '🏥' },
  { value: 'gym', label: 'Gym membership', icon: '🏋️' },
  { value: 'phone', label: 'Phone allowance', icon: '📱' },
  { value: 'laptop', label: 'Laptop/equipment', icon: '💻' },
  { value: 'subscriptions', label: 'Software subscriptions', icon: '📦' },
  { value: 'meals', label: 'Meal allowance', icon: '🍽️' },
  { value: 'travel', label: 'Travel allowance', icon: '✈️' },
  { value: 'insurance', label: 'Life insurance', icon: '🛡️' },
  { value: 'training', label: 'Training budget', icon: '📚' },
  { value: 'bonus', label: 'Performance bonus', icon: '💰' },
  { value: 'shares', label: 'Share options', icon: '📈' },
  { value: 'other', label: 'Other', icon: '◈' },
];

// PAY DAY OPTIONS - Used in salary.js for pay day selection dropdown
// Maps pay day frequency values to human-readable labels
const PAY_DAY_OPTIONS = [
  { value: 'last_day', label: 'Last day of month' },
  { value: 'first_day', label: 'First day of month' },
  { value: '15th', label: '15th of month' },
  { value: '25th', label: '25th of month' },
  { value: 'weekly', label: 'Weekly (Friday)' },
  { value: 'bi_weekly', label: 'Bi-weekly (every 2 weeks)' },
  { value: 'four_weekly', label: 'Four-weekly' },
  { value: 'custom', label: 'Custom day' },
];

// MONTHS - Used across multiple files for date formatting and dropdowns
const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

// STORAGE KEY - Used in state.js for localStorage key
// Note: The actual key used in state.js is 'wealth-dashboard-v4' (SK constant)
// This STORAGE_KEY constant is for reference only
const STORAGE_KEY = 'wealth-dashboard-v4';

// CHART PERIOD CUTOFFS - Used in overview.js for net worth chart time range filtering
// Maps period keys to millisecond values for date filtering
const CHART_PERIODS = {
  '1w': 7 * 86400000,      // 1 week in milliseconds
  '1m': 30 * 86400000,     // 1 month in milliseconds
  '3m': 90 * 86400000,     // 3 months in milliseconds
  '6m': 180 * 86400000,    // 6 months in milliseconds
  '1y': 365 * 86400000,    // 1 year in milliseconds
  '5y': 5 * 365 * 86400000, // 5 years in milliseconds
};

// PROGRESS COLORS - Used across modules for progress bar and indicator coloring
const PROGRESS_COLORS = {
  positive: '#0a8f5c',  // Green for positive progress
  negative: '#cc3333',  // Red for negative progress
  neutral: '#7c7b8a',   // Gray for neutral progress
};
