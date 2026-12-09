/**
 * Formats a Date object as local YYYY-MM-DD so server-side past-date checks
 * align with the client calendar rather than UTC midnight.
 */
function getLocalDateStr(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

module.exports = { getLocalDateStr };
