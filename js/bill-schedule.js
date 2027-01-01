function isValidBillScheduleDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + 'T00:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function isValidBillSchedule({ occurrence, paymentDay, paymentMonth, paymentDate, paymentDayOfWeek, endDate, createdDate, nextPaymentDate }) {
  if (!['one-off', 'weekly', 'fortnightly', 'monthly', 'quarterly', 'annually', 'yearly'].includes(occurrence)) return false;
  if (paymentDate && !isValidBillScheduleDate(paymentDate)) return false;
  if (endDate && !isValidBillScheduleDate(endDate)) return false;
  const startAnchor = paymentDate || nextPaymentDate || createdDate || '';
  if (endDate && startAnchor && endDate < startAnchor) return false;
  if (['monthly', 'quarterly', 'annually', 'yearly'].includes(occurrence) &&
      (!Number.isInteger(Number(paymentDay)) || Number(paymentDay) < 1 || Number(paymentDay) > 28)) return false;
  if (['annually', 'yearly'].includes(occurrence) &&
      (!Number.isInteger(Number(paymentMonth)) || Number(paymentMonth) < 0 || Number(paymentMonth) > 11)) return false;
  if (occurrence === 'weekly' &&
      (!Number.isInteger(Number(paymentDayOfWeek)) || Number(paymentDayOfWeek) < 0 || Number(paymentDayOfWeek) > 6)) return false;
  return true;
}
function parseBillScheduleDate(value) {
  if (!isValidBillScheduleDate(value)) return null;
  const [year, month, day] = value.split('-').map(Number);
  return new Date(year, month - 1, day);
}

function getNextPaymentDate(bill, now = new Date()) {
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  const occurrence = bill.occurrence || 'monthly';

  if (occurrence === 'one-off') {
    return parseBillScheduleDate(bill.paymentDate)
      || parseBillScheduleDate(bill.nextPaymentDate)
      || today;
  }
  if (occurrence === 'weekly') {
    const target = bill.paymentDayOfWeek ?? 0;
    const daysAhead = ((target - today.getDay() + 7) % 7) || 7;
    const next = new Date(today);
    next.setDate(next.getDate() + daysAhead);
    return next;
  }
  if (occurrence === 'fortnightly') {
    const anchor = parseBillScheduleDate(bill.paymentDate)
      || parseBillScheduleDate(bill.nextPaymentDate)
      || parseBillScheduleDate(bill.createdDate);
    if (!anchor) {
      const next = new Date(today);
      next.setDate(next.getDate() + 14);
      return next;
    }
    const todayUtc = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
    const anchorUtc = Date.UTC(anchor.getFullYear(), anchor.getMonth(), anchor.getDate());
    const elapsedDays = Math.floor((todayUtc - anchorUtc) / 86400000);
    const intervals = elapsedDays < 0 ? 0 : Math.floor(elapsedDays / 14) + 1;
    anchor.setDate(anchor.getDate() + intervals * 14);
    return anchor;
  }

  const day = Math.min(Math.max(1, Number(bill.paymentDay) || 1), 28);
  if (occurrence === 'monthly') {
    let next = new Date(today.getFullYear(), today.getMonth(), day);
    if (next <= today) next = new Date(today.getFullYear(), today.getMonth() + 1, day);
    return next;
  }
  if (occurrence === 'quarterly') {
    const created = parseBillScheduleDate(bill.createdDate);
    const anchorYear = created ? created.getFullYear() : today.getFullYear();
    const anchorMonth = created ? created.getMonth() : Math.floor(today.getMonth() / 3) * 3;
    const monthsSinceAnchor = (today.getFullYear() - anchorYear) * 12 + today.getMonth() - anchorMonth;
    const interval = Math.max(0, Math.floor(monthsSinceAnchor / 3));
    let next = new Date(anchorYear, anchorMonth + interval * 3, day);
    if (next <= today) next = new Date(anchorYear, anchorMonth + (interval + 1) * 3, day);
    return next;
  }
  if (occurrence === 'annually' || occurrence === 'yearly') {
    const month = Number.isInteger(Number(bill.paymentMonth)) ? Number(bill.paymentMonth) : 0;
    let next = new Date(today.getFullYear(), month, day);
    if (next <= today) next = new Date(today.getFullYear() + 1, month, day);
    return next;
  }
  let next = new Date(today.getFullYear(), today.getMonth(), day);
  if (next <= today) next = new Date(today.getFullYear(), today.getMonth() + 1, day);
  return next;
}
