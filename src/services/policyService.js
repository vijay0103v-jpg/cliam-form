/**
 * policyService.js
 * Instant Policy Compliance Engine for Claimora.
 * Evaluates real-time compliance for expenses and mileage claims against
 * company guidelines and user-specific policy limits.
 */

export const CATEGORY_CAPS = {
  food:    { label: 'Food & Meals',    maxSingle: 2000, receiptThreshold: 1000, icon: 'Utensils' },
  commute: { label: 'Commute & Travel', maxSingle: 3000, receiptThreshold: 1000, icon: 'Bike' },
  lodging: { label: 'Hotel & Lodging', maxSingle: 10000, receiptThreshold: 500,  icon: 'Building' },
  misc:    { label: 'Miscellaneous',   maxSingle: 5000, receiptThreshold: 1000, icon: 'Briefcase' },
};

export const RECEIPT_MANDATORY_THRESHOLD_DEFAULT = 1000;

/**
 * Calculates total food expense logged on a specific date in the current pending batch.
 * Excludes already claimed, approved, paid, or rejected expenses so new expenses
 * are not affected by past claimed cycles.
 */
export function getDailyFoodUsage(existingExpenses = [], targetDate) {
  if (!targetDate || !Array.isArray(existingExpenses)) return 0;
  return existingExpenses
    .filter(e => e.type === 'food' && e.date === targetDate && (e.status === 'pending' || !e.status))
    .reduce((sum, e) => sum + (parseFloat(e.amount) || 0), 0);
}

/**
 * Comprehensive real-time evaluation of an expense entry.
 *
 * @param {object} params
 * @param {object} params.userData - User profile (dailyFoodLimit, receiptThreshold, role)
 * @param {object} params.expense - { amount, type, date, description, customerName, purpose }
 * @param {Array} params.existingExpenses - Historical expense records
 * @param {boolean} params.hasReceipt - Whether receipt photo/file is attached
 * @returns {object} Full compliance report
 */
export function evaluateExpenseCompliance({
  userData = {},
  expense = {},
  existingExpenses = [],
  hasReceipt = false
}) {
  const amount = parseFloat(expense.amount) || 0;
  const category = expense.type || 'food';
  const targetDate = expense.date || new Date().toISOString().split('T')[0];
  const description = (expense.description || '').trim();
  const customerName = (expense.customerName || '').trim();
  const purpose = (expense.purpose || '').trim();

  // If no amount entered yet, return neutral empty state
  if (amount <= 0) {
    return {
      isCompliant: true,
      isAllowed: false,
      status: 'info',
      badgeText: 'Awaiting Amount',
      primaryMessage: 'Enter an amount to check real-time company policy compliance.',
      actionRequired: null,
      rules: [],
      dailyBudget: null,
      flags: []
    };
  }

  const rules = [];
  const flags = [];
  let isAllowed = true;
  let hasErrors = false;
  let hasWarnings = false;
  let actionRequired = null;

  // 1. Mandatory Receipt Threshold Check
  const categoryRule = CATEGORY_CAPS[category] || CATEGORY_CAPS.food;
  const userReceiptThreshold = parseFloat(userData.receiptThreshold) || categoryRule.receiptThreshold || RECEIPT_MANDATORY_THRESHOLD_DEFAULT;
  const receiptRequired = amount >= userReceiptThreshold;

  if (receiptRequired) {
    if (!hasReceipt) {
      rules.push({
        id: 'RECEIPT_MANDATORY',
        label: 'Receipt Requirement',
        passed: false,
        severity: 'error',
        message: `Receipt mandatory for ${categoryRule.label} amounts ≥ ₹${userReceiptThreshold.toLocaleString('en-IN')}`,
        detail: `This expense of ₹${amount.toLocaleString('en-IN')} requires an original tax invoice or receipt attached.`,
        action: 'attach_receipt'
      });
      isAllowed = false;
      hasErrors = true;
      actionRequired = 'attach_receipt';
      flags.push('Missing Mandatory Receipt');
    } else {
      rules.push({
        id: 'RECEIPT_MANDATORY',
        label: 'Receipt Requirement',
        passed: true,
        severity: 'success',
        message: `Receipt attached & verified (Required for ≥ ₹${userReceiptThreshold.toLocaleString('en-IN')})`,
        detail: `Valid receipt documentation provided.`,
      });
    }
  } else {
    rules.push({
      id: 'RECEIPT_OPTIONAL',
      label: 'Receipt Requirement',
      passed: true,
      severity: 'info',
      message: hasReceipt ? `Receipt attached (Optional under ₹${userReceiptThreshold.toLocaleString('en-IN')})` : `No receipt required for amounts < ₹${userReceiptThreshold.toLocaleString('en-IN')}`,
      detail: `Receipts are optional for small claims below ₹${userReceiptThreshold.toLocaleString('en-IN')}.`,
    });
  }

  // 2. Category Single-Expense Hard Cap
  const maxSingle = categoryRule.maxSingle;
  if (amount > maxSingle) {
    rules.push({
      id: 'CATEGORY_CAP',
      label: `${categoryRule.label} Cap`,
      passed: false,
      severity: 'error',
      message: `Exceeds single claim ceiling of ₹${maxSingle.toLocaleString('en-IN')}`,
      detail: `Amount ₹${amount.toLocaleString('en-IN')} exceeds the maximum allowed single transaction limit for ${categoryRule.label}. Please split the claim or submit an Admin Exception request.`,
      action: 'exception_needed'
    });
    isAllowed = false;
    hasErrors = true;
    if (!actionRequired) actionRequired = 'exception_needed';
    flags.push(`Exceeds Category Cap (₹${maxSingle})`);
  } else {
    rules.push({
      id: 'CATEGORY_CAP',
      label: `${categoryRule.label} Cap`,
      passed: true,
      severity: 'success',
      message: `Within ${categoryRule.label} ceiling (Max ₹${maxSingle.toLocaleString('en-IN')})`,
      detail: `Expense is within permissible single transaction bounds.`,
    });
  }

  // 3. Daily Food Allowance / Per-Diem (for food category)
  let dailyBudget = null;
  if (category === 'food') {
    const dailyLimit = parseFloat(userData.dailyFoodLimit) || 500;
    const existingSpentToday = getDailyFoodUsage(existingExpenses, targetDate);
    const newTotalToday = existingSpentToday + amount;
    const isExceeded = newTotalToday > dailyLimit;
    const remaining = Math.max(0, dailyLimit - newTotalToday);
    const percent = Math.min(100, Math.round((newTotalToday / dailyLimit) * 100));

    dailyBudget = {
      used: existingSpentToday,
      limit: dailyLimit,
      newTotal: newTotalToday,
      remaining: remaining,
      percent: percent,
      isExceeded: isExceeded
    };

    if (isExceeded) {
      const overBy = newTotalToday - dailyLimit;
      rules.push({
        id: 'DAILY_FOOD_LIMIT',
        label: 'Daily Lunch & Food Allowance',
        passed: false,
        severity: 'warning',
        message: `Exceeds daily food allowance of ₹${dailyLimit.toLocaleString('en-IN')} (Over by ₹${overBy.toLocaleString('en-IN')})`,
        detail: `Today's accumulated food total will be ₹${newTotalToday.toLocaleString('en-IN')} / ₹${dailyLimit.toLocaleString('en-IN')}. This claim will be automatically flagged for Manager/Admin review.`,
      });
      hasWarnings = true;
      flags.push(`Exceeds Daily Food Allowance (+₹${overBy})`);
    } else {
      rules.push({
        id: 'DAILY_FOOD_LIMIT',
        label: 'Daily Lunch & Food Allowance',
        passed: true,
        severity: 'success',
        message: `Within daily food allowance (₹${newTotalToday.toLocaleString('en-IN')} / ₹${dailyLimit.toLocaleString('en-IN')} used)`,
        detail: `You have ₹${remaining.toLocaleString('en-IN')} remaining in your daily food budget for ${targetDate}.`,
      });
    }
  }

  // 4. Weekend / Non-Working Day Check
  if (targetDate) {
    const parsedDate = new Date(targetDate + 'T00:00:00');
    const dayOfWeek = parsedDate.getDay(); // 0 = Sun, 6 = Sat
    const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
    const dayName = parsedDate.toLocaleDateString('en-IN', { weekday: 'long' });

    if (isWeekend) {
      rules.push({
        id: 'WEEKEND_EXPENSE',
        label: 'Workday Validation',
        passed: false,
        severity: 'info',
        message: `Weekend expense detected (${dayName})`,
        detail: `Please ensure business purpose and customer name are clearly specified for weekend activities.`,
      });
      flags.push(`Weekend Expense (${dayName})`);
    } else {
      rules.push({
        id: 'WEEKEND_EXPENSE',
        label: 'Workday Validation',
        passed: true,
        severity: 'success',
        message: `Regular business day (${dayName})`,
        detail: `Logged on a standard weekday.`,
      });
    }
  }

  // 5. Potential Duplicate Detection (only against other pending expenses in current draft batch)
  const duplicateMatch = existingExpenses.find(e => 
    (e.status === 'pending' || !e.status) &&
    e.date === targetDate &&
    e.type === category &&
    Math.abs((parseFloat(e.amount) || 0) - amount) < 0.01
  );

  if (duplicateMatch) {
    rules.push({
      id: 'DUPLICATE_CHECK',
      label: 'Duplicate Prevention',
      passed: false,
      severity: 'warning',
      message: `Potential duplicate expense detected`,
      detail: `An identical ₹${amount.toLocaleString('en-IN')} ${categoryRule.label} expense was already logged on ${targetDate}. Ensure this is not a repeat submission.`,
    });
    hasWarnings = true;
    flags.push('Potential Duplicate Expense');
  }

  // 6. High-Value Justification Reminder
  if (amount >= 500 && (!description || description.length < 5) && !customerName && !purpose) {
    rules.push({
      id: 'JUSTIFICATION_RECOMMENDED',
      label: 'Business Justification',
      passed: false,
      severity: 'info',
      message: `Detailed description recommended for claims ≥ ₹500`,
      detail: `Adding customer name and purpose accelerates admin approval without clarification delays.`,
    });
  }

  // Final Overall Status Resolution
  let status = 'compliant';
  let badgeText = 'Policy Compliant';
  let primaryMessage = 'All company expense guidelines satisfied. Instant approval eligible.';

  if (hasErrors) {
    status = 'blocked';
    badgeText = 'Policy Action Required';
    const firstError = rules.find(r => r.severity === 'error');
    primaryMessage = firstError ? firstError.message : 'Please resolve policy violations to proceed.';
  } else if (hasWarnings) {
    status = 'warning';
    badgeText = 'Flagged for Admin Review';
    const firstWarning = rules.find(r => r.severity === 'warning');
    primaryMessage = firstWarning ? firstWarning.message : 'This claim exceeds standard allowance and will be queued for admin approval.';
  }

  return {
    isCompliant: !hasErrors && !hasWarnings,
    isAllowed: isAllowed,
    status,
    badgeText,
    primaryMessage,
    actionRequired,
    rules,
    dailyBudget,
    flags
  };
}

/**
 * Legacy support for validateExpensePolicy.
 */
export function validateExpensePolicy(userData, expense) {
  const result = evaluateExpenseCompliance({
    userData,
    expense,
    hasReceipt: Boolean(expense.receiptUrl || expense.hasReceipt)
  });

  if (!result.isAllowed) {
    return { valid: false, reason: result.primaryMessage, severity: 'error' };
  }
  if (result.status === 'warning') {
    return { valid: true, reason: result.primaryMessage, severity: 'warning' };
  }
  return { valid: true, reason: null, severity: null };
}

/**
 * Validate a completed trip against mileage policy.
 */
export function validateTripPolicy(userData, trip) {
  const distance = parseFloat(trip.distance) || 0;
  const MIN_DISTANCE_KM = 0.1;

  if (distance < MIN_DISTANCE_KM) {
    return {
      valid: false,
      reason: `Trip distance (${distance.toFixed(3)} km) is below the minimum threshold of ${MIN_DISTANCE_KM} km.`,
      severity: 'error',
    };
  }

  if (trip.avgSpeed > 150) {
    return {
      valid: true,
      reason: `High average speed detected (${Math.round(trip.avgSpeed)} km/h). This will be flagged for review.`,
      severity: 'warning',
    };
  }

  return { valid: true, reason: null, severity: null };
}

/**
 * Validate a manual KM entry against mileage policy.
 */
export function validateManualTripPolicy(userData, distance) {
  const dist = parseFloat(distance) || 0;

  if (dist <= 0) {
    return {
      valid: false,
      reason: 'Distance must be greater than zero.',
      severity: 'error',
    };
  }

  const manualKmLimit = parseFloat(userData?.manualKmLimit) || 500;
  if (dist > manualKmLimit) {
    return {
      valid: true,
      reason: `Manual distance (${dist.toFixed(2)} km) exceeds the configured limit of ${manualKmLimit} km. This will be flagged for admin review.`,
      severity: 'warning',
    };
  }

  return { valid: true, reason: null, severity: null };
}
