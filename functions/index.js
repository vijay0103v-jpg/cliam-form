const { onDocumentCreated, onDocumentUpdated } = require("firebase-functions/v2/firestore");
const { initializeApp } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");
const { getMessaging } = require("firebase-admin/messaging");
const nodemailer = require("nodemailer");

initializeApp();

const db = getFirestore();

// ─── Email Transporter ────────────────────────────────────────────────────────
// To configure email sending:
// Run these commands once in your terminal:
//   firebase functions:secrets:set EMAIL_USER
//   firebase functions:secrets:set EMAIL_PASS
// Then enter your Gmail address and App Password when prompted.
// Get an App Password from: https://myaccount.google.com/apppasswords
const createTransporter = () => nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.EMAIL_USER || 'noreply.claimora@gmail.com',
    pass: process.env.EMAIL_PASS || '',
  },
});

// ─── Email Templates ─────────────────────────────────────────────────────────
const getStatusEmailContent = (status, claimData, employeeName) => {
  const amount = (claimData.grandTotal || 0).toFixed(2);
  const submittedDate = claimData.createdAt
    ? new Date(claimData.createdAt.seconds * 1000).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })
    : 'N/A';

  const statusMap = {
    approved: {
      subject: `✅ Claim Approved — ₹${amount}`,
      color: '#10b981',
      icon: '✅',
      heading: 'Your claim has been approved!',
      body: `Great news! Your reimbursement claim of <strong>₹${amount}</strong> submitted on ${submittedDate} has been <strong>approved</strong>.<br><br>Your payment will be processed shortly. You will receive another notification once the payment is disbursed.`,
    },
    rejected: {
      subject: `❌ Claim Rejected — ₹${amount}`,
      color: '#dc2626',
      icon: '❌',
      heading: 'Your claim has been rejected',
      body: `Unfortunately, your reimbursement claim of <strong>₹${amount}</strong> submitted on ${submittedDate} has been <strong>rejected</strong>.<br><br>${claimData.comment ? `<em>Admin remark: "${claimData.comment}"</em><br><br>` : ''}Please review your claim, make the necessary corrections, and resubmit.`,
    },
    paid: {
      subject: `💰 Payment Disbursed — ₹${amount}`,
      color: '#6366f1',
      icon: '💰',
      heading: 'Your reimbursement has been paid!',
      body: `Your reimbursement of <strong>₹${amount}</strong> has been <strong>disbursed</strong>. The payment has been processed and should reflect in your account shortly.<br><br>Thank you for using Claimora.`,
    },
  };

  const content = statusMap[status];
  if (!content) return null;

  return {
    subject: content.subject,
    html: `
      <!DOCTYPE html>
      <html>
      <head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"></head>
      <body style="margin:0;padding:0;background:#f4f4f8;font-family:'Segoe UI',Arial,sans-serif;">
        <div style="max-width:520px;margin:40px auto;background:#fff;border-radius:20px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,0.08);">
          <!-- Header -->
          <div style="background:linear-gradient(135deg,#1a1a2e,#0f3460);padding:32px 40px;text-align:center;">
            <div style="display:inline-flex;align-items:center;gap:10px;">
              <span style="font-size:28px;">🛡️</span>
              <span style="color:#fff;font-size:22px;font-weight:900;letter-spacing:-0.5px;">CLAIMORA</span>
            </div>
            <p style="color:rgba(255,255,255,0.5);margin:6px 0 0;font-size:12px;letter-spacing:2px;text-transform:uppercase;">Expense Management</p>
          </div>
          <!-- Status Badge -->
          <div style="background:${content.color}15;border-bottom:3px solid ${content.color};padding:20px 40px;text-align:center;">
            <span style="font-size:36px;">${content.icon}</span>
            <h1 style="margin:8px 0 0;color:${content.color};font-size:18px;font-weight:800;">${content.heading}</h1>
          </div>
          <!-- Body -->
          <div style="padding:32px 40px;">
            <p style="color:#374151;font-size:15px;line-height:1.7;margin:0;">Hi <strong>${employeeName}</strong>,</p>
            <br>
            <p style="color:#374151;font-size:15px;line-height:1.7;margin:0;">${content.body}</p>
            <!-- Claim Summary Box -->
            <div style="margin:24px 0;background:#f8f9ff;border-radius:12px;padding:20px;border:1px solid #e8eaf0;">
              <p style="margin:0 0 8px;color:#6b7280;font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:1px;">Claim Summary</p>
              <p style="margin:4px 0;color:#1f2937;font-size:14px;">💰 Amount: <strong>₹${amount}</strong></p>
              <p style="margin:4px 0;color:#1f2937;font-size:14px;">📅 Submitted: ${submittedDate}</p>
              <p style="margin:4px 0;color:#1f2937;font-size:14px;">📋 Status: <strong style="color:${content.color};">${status.toUpperCase()}</strong></p>
            </div>
            <a href="https://claimora-pro-rahul-v2.web.app/claims" style="display:block;text-align:center;background:linear-gradient(135deg,#6366f1,#7c3aed);color:#fff;text-decoration:none;padding:14px 28px;border-radius:12px;font-weight:700;font-size:14px;margin-top:8px;">View My Claims →</a>
          </div>
          <!-- Footer -->
          <div style="background:#f8f9ff;padding:20px 40px;text-align:center;border-top:1px solid #e8eaf0;">
            <p style="margin:0;color:#9ca3af;font-size:12px;">Claimora · Expense Management Platform</p>
            <p style="margin:4px 0 0;color:#d1d5db;font-size:11px;">You received this email because you have a registered account.</p>
          </div>
        </div>
      </body>
      </html>
    `,
  };
};

// ─── Cloud Function 1: Push Notifications for Admins ────────────────────────
exports.onNotificationCreated = onDocumentCreated("notifications/{notifId}", async (event) => {
  const snapshot = event.data;
  if (!snapshot) return;
  const data = snapshot.data();

  if (data.recipientRole !== "admin") return;
  console.log(`Processing admin notification: ${data.title}`);

  try {
    const adminsSnapshot = await db.collection("users").where("role", "==", "admin").get();
    const tokens = [];
    adminsSnapshot.forEach(doc => {
      const user = doc.data();
      if (user.fcmTokens && Array.isArray(user.fcmTokens)) {
        const validTokens = user.fcmTokens.filter(t => typeof t === 'string' && t.length > 0);
        tokens.push(...validTokens);
      }
    });

    const uniqueTokens = [...new Set(tokens)];
    if (uniqueTokens.length === 0) {
      console.log("No admin FCM tokens found. Skipping push notification.");
      return;
    }

    const message = {
      notification: {
        title: data.title || "New Claim Notification",
        body: data.message || "A claim update requires your attention.",
      },
      data: {
        click_action: "/admin",
        claimId: data.relatedClaimId || "",
        type: data.type || "claim_submission"
      },
      tokens: uniqueTokens
    };

    const response = await getMessaging().sendEachForMulticast(message);
    console.log(`FCM result: ${response.successCount} success, ${response.failureCount} failure`);
  } catch (error) {
    console.error("Error in onNotificationCreated:", error);
  }
});

// ─── Cloud Function 2: Email Employees on Claim Status Change ────────────────
exports.onClaimStatusChanged = onDocumentUpdated("claims/{claimId}", async (event) => {
  const before = event.data.before.data();
  const after = event.data.after.data();

  // Only react to status changes
  if (before.status === after.status) return;

  const relevantStatuses = ['approved', 'rejected', 'paid'];
  if (!relevantStatuses.includes(after.status)) return;

  console.log(`Claim ${event.params.claimId} status changed: ${before.status} → ${after.status}`);

  try {
    // Get the employee's email
    const userId = after.userId;
    if (!userId) {
      console.log('No userId on claim, skipping email.');
      return;
    }

    const userSnap = await db.collection('users').doc(userId).get();
    if (!userSnap.exists) {
      console.log(`User ${userId} not found, skipping email.`);
      return;
    }

    const userData = userSnap.data();
    const employeeEmail = userData.email;
    const employeeName = userData.name || 'Employee';

    if (!employeeEmail) {
      console.log('No email for user, skipping.');
      return;
    }

    const emailContent = getStatusEmailContent(after.status, after, employeeName);
    if (!emailContent) return;

    const transporter = createTransporter();
    await transporter.sendMail({
      from: `"Claimora" <${process.env.EMAIL_USER || 'noreply.claimora@gmail.com'}>`,
      to: employeeEmail,
      subject: emailContent.subject,
      html: emailContent.html,
    });

    console.log(`✅ Email sent to ${employeeEmail} for status: ${after.status}`);
  } catch (error) {
    console.error('Error sending status email:', error);
  }
});
