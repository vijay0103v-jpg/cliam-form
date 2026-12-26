/**
 * exportService.js
 * Export service for generating CSV and Excel-ready downloads of claim data.
 * Used by admins to export reports for accounting / payroll.
 */

/**
 * Converts an array of objects to a CSV string.
 * @param {object[]} data
 * @param {string[]} columns - Keys to include (in order)
 * @param {object} headers - Optional label map { key: 'Label' }
 */
function toCSV(data, columns, headers = {}) {
  const headerRow = columns.map(c => headers[c] || c).join(',');
  const rows = data.map(row =>
    columns.map(col => {
      const val = row[col] ?? '';
      const str = String(val).replace(/"/g, '""');
      return str.includes(',') || str.includes('"') || str.includes('\n') ? `"${str}"` : str;
    }).join(',')
  );
  return [headerRow, ...rows].join('\n');
}

/**
 * Triggers a file download in the browser.
 * @param {string} content - File content
 * @param {string} filename
 * @param {string} mimeType
 */
function download(content, filename, mimeType = 'text/csv;charset=utf-8;') {
  const blob = new Blob(['\uFEFF' + content], { type: mimeType }); // BOM for Excel UTF-8
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Export claims list as CSV.
 * @param {object[]} claims - Array of claim documents
 * @param {string} suffix - Optional filename suffix (e.g. 'pending', 'approved', 'batch-selected')
 */
export function exportClaimsCSV(claims, suffix = 'all') {
  if (!claims || claims.length === 0) return;

  const columns = [
    'id', 'userName', 'employeeId', 'status',
    'grandTotal', 'tripTotal', 'expenseTotal', 'advanceTotal',
    'createdAtISO', 'comment',
  ];
  const headers = {
    id: 'Claim ID',
    userName: 'Employee Name',
    employeeId: 'Employee ID',
    status: 'Status',
    grandTotal: 'Gross Total (₹)',
    tripTotal: 'Trip Total (₹)',
    expenseTotal: 'Expense Total (₹)',
    advanceTotal: 'Advance (₹)',
    createdAtISO: 'Submitted Date',
    comment: 'Admin Comment',
  };

  const enriched = claims.map(c => ({
    ...c,
    createdAtISO: c.createdAt?.toDate
      ? c.createdAt.toDate().toLocaleDateString('en-IN')
      : (c.createdAt || 'N/A'),
    grandTotal: (c.grandTotal || 0).toFixed(2),
    tripTotal:  (c.tripTotal  || 0).toFixed(2),
    expenseTotal: (c.expenseTotal || 0).toFixed(2),
    advanceTotal: (c.advanceTotal || 0).toFixed(2),
    comment: c.comment || '',
  }));

  const csv = toCSV(enriched, columns, headers);
  const date = new Date().toISOString().split('T')[0];
  download(csv, `claimora-claims-${suffix}-${date}.csv`);
}

/**
 * Export selected claims specifically.
 */
export function exportSelectedClaimsCSV(selectedClaims, suffix = 'batch-selection') {
  exportClaimsCSV(selectedClaims, suffix);
}

/**
 * Export a single claim's trips and expenses as CSV.
 * @param {object} claim
 * @param {object[]} trips
 * @param {object[]} expenses
 */
export function exportClaimDetailCSV(claim, trips, expenses) {
  const tripRows = trips.map(t => ({
    type: 'Trip',
    description: `${t.customerName || ''} — ${t.purpose || ''}`,
    date: t.tripDate || '',
    amount: (t.amount || 0).toFixed(2),
    km: (t.distance || 0).toFixed(2),
    extra: (t.otherExpenses || 0).toFixed(2),
  }));
  const expRows = expenses.map(e => {
    const shiftInfo = e.foodType === 'internal' && e.loginTime && e.logoutTime
      ? ` [INTERNAL: ${e.loginTime}-${e.logoutTime}]`
      : (e.foodType ? ` [${e.foodType.toUpperCase()}]` : '');

    return {
      type: e.type || 'Expense',
      description: `${e.description || ''}${shiftInfo}`,
      date: e.date || '',
      amount: (e.amount || 0).toFixed(2),
      km: '',
      extra: '',
    };
  });

  const allRows = [...tripRows, ...expRows];
  const columns = ['type', 'description', 'date', 'amount', 'km', 'extra'];
  const headers = {
    type: 'Type', description: 'Description', date: 'Date',
    amount: 'Amount (₹)', km: 'Distance (km)', extra: 'Extra Charges (₹)',
  };

  const csv = toCSV(allRows, columns, headers);
  download(csv, `claim-${claim.id}-detail.csv`);
}
