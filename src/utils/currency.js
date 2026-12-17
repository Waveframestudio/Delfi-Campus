export function formatPrice(amount, currency = 'USD') {
  const num = Number(amount || 0);
  if (currency === 'ARS') {
    return `$${num.toLocaleString('es-AR')} ARS`;
  }
  return `$${num.toLocaleString('en-US')} USD`;
}
