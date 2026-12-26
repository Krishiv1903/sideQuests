export const STATUS_LABELS = { pending: 'Pending', 'in-progress': 'In progress', completed: 'Completed' };
export const CURRENCIES = { INR: 'Indian rupee (₹)', USD: 'US dollar ($)', EUR: 'Euro (€)', GBP: 'British pound (£)' };

export function money(amount, currency) {
  return new Intl.NumberFormat(currency === 'INR' ? 'en-IN' : 'en-US', {
    style: 'currency',
    currency,
    maximumFractionDigits: Number.isInteger(amount) ? 0 : 2,
  }).format(amount);
}

const dateFormat = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

// Travel dates are plain YYYY-MM-DD strings; build them as local dates so the day never shifts.
export function day(value) {
  if (!value) return '';
  const [y, m, d] = value.split('-').map(Number);
  return dateFormat.format(new Date(y, m - 1, d));
}

export const fullDate = (value) => dateFormat.format(value ? new Date(value) : new Date());

export const totalCost = (places) => places.reduce((sum, p) => sum + p.estimatedCost, 0);
