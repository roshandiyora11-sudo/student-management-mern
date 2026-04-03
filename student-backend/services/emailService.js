const nodemailer = require("nodemailer");

const EMAIL_USER = process.env.EMAIL_USER || "";
const EMAIL_PASS = process.env.EMAIL_PASS || "";

function isEmailConfigured() {
  return Boolean(EMAIL_USER && EMAIL_PASS);
}

function getTransporter() {
  if (!isEmailConfigured()) return null;
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST || "smtp.gmail.com",
    port: Number(process.env.SMTP_PORT) || 587,
    secure: false,
    auth: {
      user: EMAIL_USER,
      pass: EMAIL_PASS,
    },
  });
}

// Welcome email template
const sendWelcomeEmail = async (studentEmail, studentName, studentPassword) => {
  if (!isEmailConfigured()) {
    console.warn("⚠️ Email not configured. Set EMAIL_USER and EMAIL_PASS in .env (use Gmail App Password).");
    return { success: false, message: "Email not configured" };
  }
  try {
    const transporter = getTransporter();
    const mailOptions = {
      from: EMAIL_USER,
      to: studentEmail,
      subject: "Welcome to Student Corner – Login Details",
      html: `
        <!DOCTYPE html>
        <html>
        <head>
          <style>
            body {
              font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
              background-color: #f5f5f5;
              margin: 0;
              padding: 0;
            }
            .container {
              max-width: 600px;
              margin: 20px auto;
              background-color: #ffffff;
              border-radius: 8px;
              box-shadow: 0 2px 10px rgba(0, 0, 0, 0.1);
              overflow: hidden;
            }
            .header {
              background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
              color: white;
              padding: 30px;
              text-align: center;
            }
            .header h1 {
              margin: 0;
              font-size: 28px;
            }
            .content {
              padding: 30px;
              color: #333;
            }
            .greeting {
              font-size: 18px;
              margin-bottom: 20px;
              color: #333;
            }
            .credentials-box {
              background-color: #f9f9f9;
              border-left: 4px solid #667eea;
              padding: 20px;
              margin: 20px 0;
              border-radius: 4px;
            }
            .credentials-box label {
              display: block;
              font-weight: bold;
              color: #667eea;
              margin-top: 10px;
              margin-bottom: 5px;
              font-size: 12px;
              text-transform: uppercase;
            }
            .credentials-box p {
              margin: 0;
              font-size: 16px;
              color: #333;
              word-break: break-all;
            }
            .instructions {
              background-color: #e8f4f8;
              border-left: 4px solid #17a2b8;
              padding: 20px;
              margin: 20px 0;
              border-radius: 4px;
              color: #333;
              line-height: 1.6;
            }
            .footer {
              background-color: #f5f5f5;
              padding: 20px;
              text-align: center;
              font-size: 12px;
              color: #666;
              border-top: 1px solid #ddd;
            }
            .emoji {
              font-size: 20px;
            }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <h1><span class="emoji">🎓</span> Welcome to Student Corner</h1>
            </div>
            
            <div class="content">
              <p class="greeting">Hello <strong>${studentName}</strong>,</p>
              
              <p>Your account has been created by the Admin/Teacher. You now have access to the Student Corner platform!</p>
              
              <div class="credentials-box">
                <label>Login Email</label>
                <p>${studentEmail}</p>
                
                <label>Temporary Password</label>
                <p>${studentPassword}</p>
              </div>
              
              <div class="instructions">
                <strong>⚠️ Important:</strong><br>
                Please login to your dashboard and <strong>change your password</strong> after your first login for security purposes.
              </div>
              
              <p>If you have any issues logging in or need further assistance, please contact your teacher or administrator.</p>
              
              <p><strong>Best regards,</strong><br>
              <strong>Student Corner Team</strong></p>
            </div>
            
            <div class="footer">
              <p>© 2026 Student Corner. All rights reserved.</p>
              <p>This is an automated email. Please do not reply to this message.</p>
            </div>
          </div>
        </body>
        </html>
      `,
    };

    await transporter.sendMail(mailOptions);
    console.log(`✅ Welcome email sent to ${studentEmail}`);
    return { success: true, message: "Email sent successfully" };
  } catch (error) {
    console.error(`❌ Error sending email to ${studentEmail}:`, error.message);
    return { success: false, message: error.message };
  }
};

// Password reset email template
const sendPasswordResetEmail = async (studentEmail, studentName, resetLink) => {
  if (!isEmailConfigured()) {
    console.warn("⚠️ Email not configured. Set EMAIL_USER and EMAIL_PASS in .env.");
    return { success: false, message: "Email not configured" };
  }
  try {
    const transporter = getTransporter();
    const mailOptions = {
      from: EMAIL_USER,
      to: studentEmail,
      subject: "Reset Your Password - Student Corner",
      html: `
        <!DOCTYPE html>
        <html>
        <body style="font-family: 'Segoe UI', sans-serif; background-color: #f5f5f5;">
          <div style="max-width: 600px; margin: 20px auto; background-color: #ffffff; border-radius: 8px; box-shadow: 0 2px 10px rgba(0, 0, 0, 0.1); padding: 30px;">
            <h2 style="color: #667eea;">Password Reset Request</h2>
            <p>Hello <strong>${studentName}</strong>,</p>
            <p>We received a request to reset your password. Click the link below to set a new password:</p>
            <p><a href="${resetLink}" style="background-color: #667eea; color: white; padding: 10px 20px; text-decoration: none; border-radius: 4px; display: inline-block;">Reset Password</a></p>
            <p>This link expires in 1 hour.</p>
            <p>If you didn't request this, please ignore this email.</p>
            <p>Best regards,<br><strong>Student Corner Team</strong></p>
          </div>
        </body>
        </html>
      `,
    };

    await transporter.sendMail(mailOptions);
    console.log(`✅ Password reset email sent to ${studentEmail}`);
    return { success: true, message: "Reset email sent successfully" };
  } catch (error) {
    console.error(`❌ Error sending reset email to ${studentEmail}:`, error.message);
    return { success: false, message: error.message };
  }
};

// OTP email for password change – same look as Welcome email (only OTP, then password change)
const sendOtpEmail = async (studentEmail, studentName, otp) => {
  if (!isEmailConfigured()) {
    console.warn("⚠️ Email not configured. Set EMAIL_USER and EMAIL_PASS in .env (use Gmail App Password).");
    return { success: false, message: "Email not configured" };
  }
  try {
    const transporter = getTransporter();
    const mailOptions = {
      from: EMAIL_USER,
      to: studentEmail,
      subject: "Change Password – Student Corner",
      html: `
        <!DOCTYPE html>
        <html>
        <head>
          <style>
            body {
              font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
              background-color: #f5f5f5;
              margin: 0;
              padding: 0;
            }
            .container {
              max-width: 600px;
              margin: 20px auto;
              background-color: #ffffff;
              border-radius: 8px;
              box-shadow: 0 2px 10px rgba(0, 0, 0, 0.1);
              overflow: hidden;
            }
            .header {
              background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
              color: white;
              padding: 30px;
              text-align: center;
            }
            .header h1 {
              margin: 0;
              font-size: 28px;
            }
            .content {
              padding: 30px;
              color: #333;
            }
            .greeting {
              font-size: 18px;
              margin-bottom: 20px;
              color: #333;
            }
            .credentials-box {
              background-color: #f9f9f9;
              border-left: 4px solid #667eea;
              padding: 20px;
              margin: 20px 0;
              border-radius: 4px;
            }
            .credentials-box label {
              display: block;
              font-weight: bold;
              color: #667eea;
              margin-top: 10px;
              margin-bottom: 5px;
              font-size: 12px;
              text-transform: uppercase;
            }
            .credentials-box label:first-child { margin-top: 0; }
            .credentials-box p {
              margin: 0;
              font-size: 16px;
              color: #333;
              word-break: break-all;
            }
            .otp-code {
              font-size: 28px;
              font-weight: bold;
              letter-spacing: 8px;
              color: #667eea;
            }
            .instructions {
              background-color: #e8f4f8;
              border-left: 4px solid #17a2b8;
              padding: 20px;
              margin: 20px 0;
              border-radius: 4px;
              color: #333;
              line-height: 1.6;
            }
            .footer {
              background-color: #f5f5f5;
              padding: 20px;
              text-align: center;
              font-size: 12px;
              color: #666;
              border-top: 1px solid #ddd;
            }
            .emoji { font-size: 20px; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <h1><span class="emoji">🎓</span> Student Corner</h1>
            </div>
            <div class="content">
              <p class="greeting">Hello <strong>${studentName}</strong>,</p>
              <p>You requested to change your password. Use the one-time code below in the Change Password dialog to set your new password.</p>
              <div class="credentials-box">
                <label>OTP (One-Time Password)</label>
                <p class="otp-code">${otp}</p>
              </div>
              <div class="instructions">
                <strong>⚠️ Important:</strong><br>
                Enter this OTP in the <strong>Change Password</strong> dialog along with your new password. This code is valid for <strong>10 minutes</strong>.
              </div>
              <p>If you did not request a password change, please ignore this email and keep your password unchanged.</p>
              <p><strong>Best regards,</strong><br>
              <strong>Student Corner Team</strong></p>
            </div>
            <div class="footer">
              <p>© 2026 Student Corner. All rights reserved.</p>
              <p>This is an automated email. Please do not reply to this message.</p>
            </div>
          </div>
        </body>
        </html>
      `,
    };
    await transporter.sendMail(mailOptions);
    console.log(`✅ OTP email sent to ${studentEmail}`);
    return { success: true, message: "OTP sent successfully" };
  } catch (error) {
    console.error(`❌ Error sending OTP email to ${studentEmail}:`, error.message);
    const msg = error.message || "";
    const isAuthError = /invalid login|authentication failed|username and password|credentials|application-specific password/i.test(msg);
    const hint = isAuthError
      ? " For Gmail, use an App Password (Google Account → Security → App passwords), not your normal password."
      : "";
    return { success: false, message: msg + hint };
  }
};

function formatMoneyINR(amount) {
  const n = Number(amount) || 0;
  return `₹${n.toLocaleString("en-IN")}`;
}

function formatDateYMD(d) {
  const date = new Date(d);
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

// Fees reminder email (staged)
// stage: "pre5" | "pre2" | "post3"
const sendFeesReminderEmail = async ({
  studentEmail,
  studentName,
  course,
  semester,
  dueDate,
  outstandingAmount,
  stage,
}) => {
  if (!isEmailConfigured()) {
    console.warn("⚠️ Email not configured. Set EMAIL_USER and EMAIL_PASS in .env (use Gmail App Password).");
    return { success: false, message: "Email not configured" };
  }

  const due = formatDateYMD(dueDate);
  const outstanding = formatMoneyINR(outstandingAmount);

  const stageConfig =
    stage === "pre5"
      ? {
          subject: `Fees reminder: due on ${due}`,
          title: "Fees Payment Reminder",
          badge: "Reminder",
          badgeColor: "#0ea5e9",
          intro:
            "This is a friendly reminder that your college fees are due soon. Please complete payment before the due date to avoid late charges.",
          extraHtml: "",
        }
      : stage === "pre2"
        ? {
            subject: `Urgent: fees due in 2 days (due ${due})`,
            title: "Urgent Fees Notice (2 days left)",
            badge: "Urgent",
            badgeColor: "#f59e0b",
            intro:
              "Your fees due date is approaching. Please pay immediately to avoid late charges.",
            extraHtml: `
              <div class="warning">
                <strong>Late charge policy:</strong><br>
                Every day of delay after the due date will add <strong>${formatMoneyINR(150)} per day</strong>.
              </div>
            `,
          }
        : {
            subject: `Final notice: fees overdue (due ${due})`,
            title: "Final Warning (Fees Overdue)",
            badge: "Final",
            badgeColor: "#ef4444",
            intro:
              "Your fees are overdue. This is the final notice to complete payment immediately.",
            extraHtml: `
              <div class="warning danger">
                <strong>Action required:</strong><br>
                If you do not pay your fees, you may be <strong>restricted by the college</strong> as per policy.
              </div>
              <div class="warning">
                <strong>Late charge policy:</strong><br>
                Every day of delay after the due date will add <strong>${formatMoneyINR(150)} per day</strong>.
              </div>
            `,
          };

  try {
    const transporter = getTransporter();
    const mailOptions = {
      from: EMAIL_USER,
      to: studentEmail,
      subject: stageConfig.subject,
      html: `
        <!DOCTYPE html>
        <html>
        <head>
          <style>
            body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; background:#f5f5f5; margin:0; padding:0; }
            .container { max-width: 640px; margin: 20px auto; background:#ffffff; border-radius: 10px; box-shadow: 0 2px 10px rgba(0,0,0,0.08); overflow:hidden; }
            .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color:#fff; padding: 26px 28px; }
            .header h1 { margin:0; font-size: 22px; }
            .badge { display:inline-block; margin-top:10px; padding:6px 10px; border-radius:999px; background:${stageConfig.badgeColor}; color:#fff; font-size:12px; font-weight:700; letter-spacing:0.3px; }
            .content { padding: 26px 28px; color:#0f172a; }
            .greeting { font-size: 16px; margin: 0 0 10px; }
            .muted { color:#64748b; font-size: 13px; }
            .box { background:#f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 16px; margin: 16px 0; }
            .row { display:flex; gap: 16px; flex-wrap: wrap; }
            .kv { flex: 1; min-width: 180px; }
            .kv label { display:block; font-size:11px; font-weight:800; color:#475569; text-transform:uppercase; letter-spacing:0.5px; margin-bottom:6px; }
            .kv div { font-size: 14px; font-weight: 700; color:#0f172a; }
            .warning { background:#fff7ed; border-left: 4px solid #f59e0b; padding: 14px 14px; border-radius: 8px; margin: 14px 0; color:#7c2d12; line-height: 1.5; }
            .warning.danger { background:#fef2f2; border-left-color:#ef4444; color:#7f1d1d; }
            .footer { background:#f5f5f5; padding: 18px 20px; text-align:center; color:#64748b; font-size: 12px; border-top: 1px solid #e2e8f0; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <h1>${stageConfig.title}</h1>
              <div class="badge">${stageConfig.badge}</div>
            </div>
            <div class="content">
              <p class="greeting">Hello <strong>${studentName || "Student"}</strong>,</p>
              <p>${stageConfig.intro}</p>

              <div class="box">
                <div class="row">
                  <div class="kv">
                    <label>Course</label>
                    <div>${course || "-"}</div>
                  </div>
                  <div class="kv">
                    <label>Semester</label>
                    <div>${semester || "-"}</div>
                  </div>
                  <div class="kv">
                    <label>Due date</label>
                    <div>${due}</div>
                  </div>
                  <div class="kv">
                    <label>Outstanding</label>
                    <div>${outstanding}</div>
                  </div>
                </div>
              </div>

              ${stageConfig.extraHtml}

              <p class="muted">
                If you have already paid, please ignore this email (it may take some time to update the system).
              </p>

              <p><strong>Regards,</strong><br>Student Corner Team</p>
            </div>
            <div class="footer">
              © 2026 Student Corner. This is an automated email. Please do not reply.
            </div>
          </div>
        </body>
        </html>
      `,
    };

    await transporter.sendMail(mailOptions);
    console.log(`✅ Fees reminder (${stage}) sent to ${studentEmail}`);
    return { success: true, message: "Fees reminder sent" };
  } catch (error) {
    console.error(`❌ Error sending fees reminder to ${studentEmail}:`, error.message);
    return { success: false, message: error.message };
  }
};

// Email when fees are added for a semester
const sendFeesAddedEmail = async ({ studentEmail, studentName, course, semester, amount, dueDate }) => {
  if (!isEmailConfigured()) {
    return { success: false, message: "Email not configured" };
  }
  const due = formatDateYMD(dueDate);
  const amt = formatMoneyINR(amount);

  try {
    const transporter = getTransporter();
    await transporter.sendMail({
      from: EMAIL_USER,
      to: studentEmail,
      subject: `Fees added: ${course} - ${semester} (due ${due})`,
      html: `
        <!DOCTYPE html>
        <html>
        <head>
          <style>
            body { font-family: 'Segoe UI', sans-serif; background:#f5f5f5; margin:0; padding:0; }
            .container { max-width: 600px; margin: 20px auto; background:#fff; border-radius: 10px; box-shadow: 0 2px 10px rgba(0,0,0,0.08); overflow:hidden; }
            .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color:#fff; padding: 24px 28px; }
            .header h1 { margin:0; font-size: 20px; }
            .content { padding: 24px 28px; color:#333; }
            .box { background:#f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 16px; margin: 16px 0; }
            .row { display:flex; flex-wrap: wrap; gap: 16px; }
            .kv { flex:1; min-width: 120px; }
            .kv label { display:block; font-size: 11px; font-weight:700; color:#64748b; text-transform:uppercase; margin-bottom:4px; }
            .kv div { font-size: 14px; font-weight: 600; }
            .footer { background:#f5f5f5; padding: 16px; text-align:center; font-size: 12px; color:#64748b; border-top: 1px solid #e2e8f0; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header"><h1>Fees Added – ${course} (${semester})</h1></div>
            <div class="content">
              <p>Hello <strong>${studentName || "Student"}</strong>,</p>
              <p>Fees have been added for your course and semester. Please pay before the due date.</p>
              <div class="box">
                <div class="row">
                  <div class="kv"><label>Course</label><div>${course}</div></div>
                  <div class="kv"><label>Semester</label><div>${semester}</div></div>
                  <div class="kv"><label>Amount</label><div>${amt}</div></div>
                  <div class="kv"><label>Due date</label><div>${due}</div></div>
                </div>
              </div>
              <p>Log in to the Student Corner portal to view and pay your fees.</p>
              <p><strong>Regards,</strong><br>Student Corner Team</p>
            </div>
            <div class="footer">© 2026 Student Corner. Automated email.</div>
          </div>
        </body>
        </html>
      `,
    });
    console.log(`✅ Fees-added email sent to ${studentEmail}`);
    return { success: true };
  } catch (error) {
    console.error(`❌ Error sending fees-added email to ${studentEmail}:`, error.message);
    return { success: false, message: error.message };
  }
};

// Email when a teacher account is created
const sendTeacherCreatedEmail = async ({ teacherEmail, teacherName, plainPassword, assignments }) => {
  if (!isEmailConfigured()) {
    return { success: false, message: "Email not configured" };
  }

  try {
    const transporter = getTransporter();
    const assignmentsList = Array.isArray(assignments) && assignments.length
      ? assignments
          .map((a) => {
            const c = a.course || "";
            const s = a.semester || "";
            const d = a.division || "A";
            const subs = Array.isArray(a.subjects) ? a.subjects.join(", ") : "";
            return `<li><strong>${c} ${s} (${d})</strong> – ${subs || "No subjects"}</li>`;
          })
          .join("")
      : "<li>No subjects allocated yet.</li>";

    await transporter.sendMail({
      from: EMAIL_USER,
      to: teacherEmail,
      subject: "Your Teacher Account Has Been Created – Student Corner",
      html: `
        <!DOCTYPE html>
        <html>
        <head>
          <style>
            body { font-family: 'Segoe UI', sans-serif; background:#f5f5f5; margin:0; padding:0; }
            .container { max-width: 600px; margin: 20px auto; background:#fff; border-radius: 10px; box-shadow: 0 2px 10px rgba(0,0,0,0.08); overflow:hidden; }
            .header { background: linear-gradient(135deg, #0f172a 0%, #1d4ed8 100%); color:#fff; padding: 24px 28px; }
            .header h1 { margin:0; font-size: 20px; }
            .content { padding: 24px 28px; color:#111827; }
            .box { background:#f9fafb; border: 1px solid #e5e7eb; border-radius: 8px; padding: 16px; margin: 16px 0; }
            .kv label { display:block; font-size: 11px; font-weight:700; color:#6b7280; text-transform:uppercase; margin-bottom:4px; }
            .kv div { font-size: 14px; font-weight: 600; }
            ul { padding-left: 18px; margin: 8px 0 0 0; }
            .footer { background:#f3f4f6; padding: 14px 18px; text-align:center; font-size: 12px; color:#6b7280; border-top: 1px solid #e5e7eb; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header"><h1>Welcome, ${teacherName || "Teacher"}</h1></div>
            <div class="content">
              <p>Your teacher account has been created in the <strong>Student Corner</strong> portal.</p>

              <div class="box">
                <div class="kv">
                  <label>Login Email</label>
                  <div>${teacherEmail}</div>
                </div>
                <div class="kv" style="margin-top:10px;">
                  <label>Temporary Password</label>
                  <div>${plainPassword}</div>
                </div>
              </div>

              <p><strong>Allocated classes & subjects:</strong></p>
              <div class="box">
                <ul>
                  ${assignmentsList}
                </ul>
              </div>

              <p>Please log in and change your password after first login, and review your allocated courses, semesters, and subjects.</p>
            </div>
            <div class="footer">
              © 2026 Student Corner. Automated email.
            </div>
          </div>
        </body>
        </html>
      `,
    });

    console.log(`✅ Teacher account email sent to ${teacherEmail}`);
    return { success: true };
  } catch (error) {
    console.error(`❌ Error sending teacher account email to ${teacherEmail}:`, error.message);
    return { success: false, message: error.message };
  }
};

module.exports = {
  sendWelcomeEmail,
  sendPasswordResetEmail,
  sendOtpEmail,
  sendFeesReminderEmail,
  sendFeesAddedEmail,
  sendTeacherCreatedEmail,
  isEmailConfigured,
};
