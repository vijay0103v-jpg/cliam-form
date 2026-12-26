import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';

const corporateBlue = [79, 70, 229];

// ---------------- HELPERS ----------------
const clean = (arr) => arr.filter(v => v && v.toString().trim() !== '');

const formatDate = (d) => {
  if (!d) return 'N/A';
  if (typeof d === 'string') return d;
  if (d.toDate) return d.toDate().toLocaleDateString('en-IN');
  return new Date(d).toLocaleDateString('en-IN');
};

const INR = (n) => `Rs. ${Number(n || 0).toFixed(2)}`;

const checkPageBreak = (doc, y) => {
  if (y > 270) doc.addPage();
};

/**
 * Renders a single claim form into a jsPDF document.
 */
export const renderClaimToDoc = (doc, claim, user, trips, expenses) => {
  // ---------------- HEADER ----------------
  doc.setFillColor(...corporateBlue);
  doc.rect(0, 0, 210, 25, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(18);
  doc.text('Claimora - CLAIM FORM', 15, 16);

  // ---------------- CLAIM INFO ----------------
  const tripCustomers = clean([
    ...trips.map(t => t.customerName || t.projectName),
    ...expenses.map(e => e.customerName)
  ]);

  const tripPurposes = clean([
    ...trips.map(t => t.purpose),
    ...expenses.map(e => e.purpose)
  ]);

  const uniqueCustomers = tripCustomers.length
    ? [...new Set(tripCustomers)].join(', ')
    : (claim.customerName || 'N/A');

  const uniquePurposes = tripPurposes.length
    ? [...new Set(tripPurposes)].join('; ')
    : (claim.purpose || 'N/A');

  autoTable(doc, {
    startY: 30,
    head: [[{ content: 'CLAIM INFO', colSpan: 4 }]],
    body: [
      ['Name', user?.name || claim?.userName || 'N/A', 'Employee ID', user?.employeeId || claim?.employeeId || 'N/A'],
      ['Customer', uniqueCustomers, 'Purpose', uniquePurposes],
      ['Date', formatDate(claim?.createdAt), 'Report ID', claim?.id?.slice(0, 8) || 'DRAFT']
    ],
    theme: 'grid',
    headStyles: { fillColor: corporateBlue }
  });

  // ---------------- TRIPS ----------------
  checkPageBreak(doc, doc.lastAutoTable.finalY);

  const tripRows = trips.map((t, i) => {
    const tripAmt = Number(t.amount) || 0;

    if (t.type === 'outstation') {
      const breakdownStr = `Transport: ${INR(t.transportCost || 0)}, Lodging: ${INR(t.lodgingCost || 0)}, Food: ${INR(t.foodCost || 0)}, Misc: ${INR(t.otherExpenses || 0)}`;
      return [
        i + 1,
        `${t.customerName || 'N/A'}\n${t.purpose || 'N/A'}\nRoute: ${t.startLocation || 'N/A'} to ${t.destination || 'N/A'}\n(${breakdownStr})`,
        formatDate(t.startDate),
        `Outstation (${t.transportMode ? (t.transportMode.charAt(0).toUpperCase() + t.transportMode.slice(1)) : 'Other'})`,
        `${formatDate(t.startDate)} to ${formatDate(t.endDate)}`,
        INR(tripAmt)
      ];
    }

    const tollAmount = Number(t.otherExpenses) || 0;
    const amountStr = tollAmount > 0 
      ? `${INR(tripAmt + tollAmount)}\n(Inc. ${INR(tollAmount)} Toll)` 
      : INR(tripAmt);

    return [
      i + 1,
      `${t.customerName || 'N/A'}\n${t.purpose || 'N/A'}`,
      formatDate(t.tripDate),
      `${t.vehicleType ? (t.vehicleType.charAt(0).toUpperCase() + t.vehicleType.slice(1)) : 'Bike'} (Rs. ${(t.ratePerKm || 5).toFixed(2)}/km)`,
      `${(t.distance || 0).toFixed(2)} km`,
      amountStr
    ];
  });

  autoTable(doc, {
    startY: doc.lastAutoTable.finalY + 8,
    head: [[{ content: 'TRAVEL', colSpan: 6 }],
    ['#', 'Customer/Purpose', 'Date', 'Vehicle (Rate)', 'Distance', 'Amount']],
    body: tripRows.length ? tripRows : [['-', 'No trips', '-', '-', '-', 'Rs. 0.00']],
    theme: 'grid',
    headStyles: { fillColor: corporateBlue },
    columnStyles: {
      0: { halign: 'center' },
      2: { halign: 'center' },
      4: { halign: 'right' },
      5: { halign: 'right' }
    }
  });

  // ---------------- FOOD ----------------
  checkPageBreak(doc, doc.lastAutoTable.finalY);

  const foodExpenses = expenses.filter(e => !e.type || e.type === 'food');

  const foodRows = foodExpenses.map((exp, i) => {
    const relatedTrip = trips.find(t => t.id === exp.tripId);

    const customer =
      exp.customerName ||
      relatedTrip?.customerName ||
      relatedTrip?.projectName ||
      'N/A';

    const purpose =
      exp.purpose ||
      relatedTrip?.purpose ||
      'N/A';

    const timeInfo = exp.foodType === 'internal' && exp.loginTime && exp.logoutTime 
      ? ` [Internal: ${exp.loginTime}-${exp.logoutTime}]` 
      : (exp.foodType ? ` [${exp.foodType.toUpperCase()}]` : '');

    return [
      i + 1,
      `${exp.description || 'Food'} (${customer} - ${purpose})${timeInfo}`,
      exp.extraPeople || 'N/A',
      formatDate(exp.date),
      exp.receiptUrl ? 'Receipt Attached' : 'No Receipt',
      INR(exp.amount)
    ];
  });

  autoTable(doc, {
    startY: doc.lastAutoTable.finalY + 8,
    head: [[{ content: 'FOOD EXPENSES', colSpan: 6 }],
    ['#', 'Description', 'Extra People', 'Date', 'Proof', 'Amount']],
    body: foodRows.length ? foodRows : [['-', 'No food expenses', '-', '-', '-', 'Rs. 0.00']],
    theme: 'grid',
    headStyles: { fillColor: corporateBlue },
    columnStyles: {
      0: { halign: 'center' },
      2: { halign: 'center' },
      3: { halign: 'center' },
      4: { halign: 'center' },
      5: { halign: 'right' }
    }
  });

  // ---------------- OTHER (NON-FOOD) EXPENSES ----------------
  checkPageBreak(doc, doc.lastAutoTable.finalY);

  const otherExpenses = expenses.filter(e => e.type && e.type !== 'food');

  const otherRows = otherExpenses.map((exp, i) => {
    const relatedTrip = trips.find(t => t.id === exp.tripId);

    const customer =
      exp.customerName ||
      relatedTrip?.customerName ||
      relatedTrip?.projectName ||
      'N/A';

    const purpose =
      exp.purpose ||
      relatedTrip?.purpose ||
      'N/A';

    const typeLabel = exp.type ? (exp.type.charAt(0).toUpperCase() + exp.type.slice(1)) : 'Other';

    return [
      i + 1,
      typeLabel,
      `${exp.description || 'Expense'} (${customer} - ${purpose})`,
      formatDate(exp.date),
      exp.receiptUrl ? 'Receipt Attached' : 'No Receipt',
      INR(exp.amount)
    ];
  });

  autoTable(doc, {
    startY: doc.lastAutoTable.finalY + 8,
    head: [[{ content: 'OTHER EXPENSES (LODGING / COMMUTE / MISC)', colSpan: 6 }],
    ['#', 'Category', 'Description', 'Date', 'Proof', 'Amount']],
    body: otherRows.length ? otherRows : [['-', '-', 'No other expenses', '-', '-', 'Rs. 0.00']],
    theme: 'grid',
    headStyles: { fillColor: corporateBlue },
    columnStyles: {
      0: { halign: 'center' },
      1: { halign: 'center' },
      3: { halign: 'center' },
      4: { halign: 'center' },
      5: { halign: 'right' }
    }
  });

  // ---------------- ADVANCES ----------------
  checkPageBreak(doc, doc.lastAutoTable.finalY);

  const advanceRows = [];
  let totalAdvance = 0;

  trips.forEach((t) => {
    if (t.advanceAmount && Number(t.advanceAmount) > 0) {
      totalAdvance += Number(t.advanceAmount);
      advanceRows.push([
        advanceRows.length + 1,
        `${t.customerName || 'N/A'}\n${t.purpose || 'N/A'}`,
        formatDate(t.tripDate || t.startDate),
        t.type === 'outstation' ? 'Trip (Outstation)' : 'Trip',
        INR(t.advanceAmount)
      ]);
    }
  });

  expenses.forEach((e) => {
    if (e.advanceAmount && Number(e.advanceAmount) > 0) {
      totalAdvance += Number(e.advanceAmount);
      advanceRows.push([
        advanceRows.length + 1,
        `${e.customerName || 'N/A'}\n${e.purpose || 'N/A'}`,
        formatDate(e.date),
        e.type ? `Expense (${e.type})` : 'Expense',
        INR(e.advanceAmount)
      ]);
    }
  });

  const grandTotalFromClaim = Number(claim?.grandTotal) || 0;
  const tripTotal = trips.reduce((sum, t) => sum + (Number(t.amount) || 0) + (Number(t.otherExpenses) || 0), 0);
  const expenseTotal = expenses.reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
  const total = grandTotalFromClaim > 0 ? grandTotalFromClaim : (tripTotal + expenseTotal);
  const advance = totalAdvance;
  const balance = advance - total;

  if (advanceRows.length > 0) {
    autoTable(doc, {
      startY: doc.lastAutoTable.finalY + 8,
      head: [[{ content: 'ADVANCES', colSpan: 5 }],
      ['#', 'Customer/Purpose', 'Date', 'Type', 'Amount']],
      body: advanceRows,
      theme: 'grid',
      headStyles: { fillColor: corporateBlue },
      columnStyles: {
        0: { halign: 'center' },
        2: { halign: 'center' },
        3: { halign: 'center' },
        4: { halign: 'right' }
      }
    });
    checkPageBreak(doc, doc.lastAutoTable.finalY);
  }

  autoTable(doc, {
    startY: doc.lastAutoTable.finalY + 10,
    head: [[{ content: 'FINANCIAL SUMMARY', colSpan: 2 }]],
    body: [
      ['Total Expenses', INR(total)],
      ['Advance Received', INR(advance)],
      ['Net Balance', `${INR(Math.abs(balance))} (${balance > 0 ? 'Remaining Advance' : balance < 0 ? 'Reimbursement Due' : 'Settled'})`]
    ],
    theme: 'grid',
    headStyles: { fillColor: corporateBlue },
    columnStyles: {
      0: { halign: 'left' },
      1: { halign: 'right' }
    }
  });

  // ---------------- SIGNATURES ----------------
  let finalY = doc.lastAutoTable.finalY + 30;
  if (finalY > 265) {
    doc.addPage();
    finalY = 40;
  }

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(100, 100, 100);

  // Draw Employee Signature Line and Text
  doc.setDrawColor(200, 200, 200);
  doc.setLineWidth(0.5);
  doc.line(15, finalY, 75, finalY);
  doc.text("Employee Signature", 15, finalY + 6);

  // Draw Authority Signature Line and Text
  doc.line(135, finalY, 195, finalY);
  doc.text("Authority Signature", 135, finalY + 6);
};

/**
 * Generate a single claim PDF and save or return blob.
 */
export const generateClaimPDF = async (claim, user, trips, expenses, returnBlob = false) => {
  try {
    const doc = new jsPDF();
    renderClaimToDoc(doc, claim, user, trips, expenses);

    if (returnBlob) return doc.output('bloburl');
    doc.save(`Claim_${claim?.id?.slice(0, 8) || 'report'}.pdf`);
  } catch (err) {
    console.error('PDF Generation Error:', err);
    throw err;
  }
};

/**
 * Generate a consolidated Master PDF report for multiple claims.
 * Includes an Executive Summary Table on Page 1, followed by
 * individual claim detail sheets.
 */
export const generateBulkClaimsPDF = async (claimsList, fetchClaimDetailsCallback) => {
  try {
    const doc = new jsPDF();

    // ---------------- PAGE 1: EXECUTIVE SUMMARY ----------------
    doc.setFillColor(...corporateBlue);
    doc.rect(0, 0, 210, 28, 'F');

    doc.setTextColor(255, 255, 255);
    doc.setFontSize(18);
    doc.text('Claimora - BATCH CLAIMS REPORT', 15, 15);

    doc.setFontSize(10);
    doc.text(`Generated on ${new Date().toLocaleDateString('en-IN')} | Total Claims: ${claimsList.length}`, 15, 22);

    const totalGross = claimsList.reduce((sum, c) => sum + (Number(c.grandTotal) || 0), 0);

    const summaryTableRows = claimsList.map((claim, index) => [
      index + 1,
      claim.id?.slice(0, 8) || 'N/A',
      claim.userName || 'N/A',
      claim.employeeId || 'N/A',
      formatDate(claim.createdAt),
      (claim.status || 'pending').toUpperCase(),
      INR(claim.grandTotal)
    ]);

    // Add Total Summary row
    summaryTableRows.push([
      { content: 'TOTAL', colSpan: 6, styles: { halign: 'right', fontStyle: 'bold' } },
      { content: INR(totalGross), styles: { halign: 'right', fontStyle: 'bold' } }
    ]);

    autoTable(doc, {
      startY: 35,
      head: [[{ content: 'EXECUTIVE CLAIMS SUMMARY', colSpan: 7 }],
      ['#', 'Claim ID', 'Employee Name', 'Emp ID', 'Submitted Date', 'Status', 'Gross Total']],
      body: summaryTableRows,
      theme: 'grid',
      headStyles: { fillColor: corporateBlue },
      columnStyles: {
        0: { halign: 'center' },
        1: { halign: 'center' },
        3: { halign: 'center' },
        4: { halign: 'center' },
        5: { halign: 'center' },
        6: { halign: 'right' }
      }
    });

    // ---------------- SUBSEQUENT PAGES: ITEMIZED DETAILS FOR EACH CLAIM ----------------
    for (let i = 0; i < claimsList.length; i++) {
      const claim = claimsList[i];
      doc.addPage();

      // Fetch trips, expenses, and user details via callback
      const { user, trips, expenses } = await fetchClaimDetailsCallback(claim);
      renderClaimToDoc(doc, claim, user, trips, expenses);
    }

    const dateStr = new Date().toISOString().split('T')[0];
    doc.save(`Claimora_Batch_Report_${dateStr}.pdf`);
  } catch (err) {
    console.error('Bulk PDF Generation Error:', err);
    throw err;
  }
};