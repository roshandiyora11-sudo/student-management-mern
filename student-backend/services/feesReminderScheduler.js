const Fees = require("../models/fees");
const { sendFeesReminderEmail, isEmailConfigured } = require("./emailService");

function toLocalDateOnly(value) {
  const d = new Date(value);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0);
}

function diffDays(a, b) {
  // a - b in whole days, both should be date-only local
  const MS = 24 * 60 * 60 * 1000;
  return Math.round((a.getTime() - b.getTime()) / MS);
}

async function runFeesReminderOnce() {
  if (!isEmailConfigured()) return;

  const today = toLocalDateOnly(new Date());

  const feesList = await Fees.find({
    status: { $ne: "Paid" },
    dueDate: { $exists: true },
  })
    .populate("studentId", "name email")
    .lean();

  for (const fees of feesList) {
    const student = fees.studentId || {};
    const email = student.email;
    if (!email) continue;

    const due = toLocalDateOnly(fees.dueDate);
    const daysToDue = diffDays(due, today); // + = future, - = past

    const amount = Number(fees.amount) || 0;
    const paid = Number(fees.paidAmount) || 0;
    const outstandingAmount = Math.max(0, amount - paid);
    if (outstandingAmount <= 0) continue;

    // Stage rules:
    // T-5  : reminder
    // T-2  : last warning + late fee info
    // T+3  : final warning + restriction info
    if (daysToDue === 5 && !fees.reminder5DaysSentAt) {
      const res = await sendFeesReminderEmail({
        studentEmail: email,
        studentName: student.name,
        course: fees.course,
        semester: fees.semester,
        dueDate: fees.dueDate,
        outstandingAmount,
        stage: "pre5",
      });
      if (res.success) {
        await Fees.updateOne(
          { _id: fees._id, reminder5DaysSentAt: { $exists: false } },
          { $set: { reminder5DaysSentAt: new Date() } }
        );
      }
      continue;
    }

    if (daysToDue === 2 && !fees.reminder2DaysSentAt) {
      const res = await sendFeesReminderEmail({
        studentEmail: email,
        studentName: student.name,
        course: fees.course,
        semester: fees.semester,
        dueDate: fees.dueDate,
        outstandingAmount,
        stage: "pre2",
      });
      if (res.success) {
        await Fees.updateOne(
          { _id: fees._id, reminder2DaysSentAt: { $exists: false } },
          { $set: { reminder2DaysSentAt: new Date() } }
        );
      }
      continue;
    }

    if (daysToDue === -3 && !fees.reminderPost3DaysSentAt) {
      const res = await sendFeesReminderEmail({
        studentEmail: email,
        studentName: student.name,
        course: fees.course,
        semester: fees.semester,
        dueDate: fees.dueDate,
        outstandingAmount,
        stage: "post3",
      });
      if (res.success) {
        await Fees.updateOne(
          { _id: fees._id, reminderPost3DaysSentAt: { $exists: false } },
          { $set: { reminderPost3DaysSentAt: new Date() } }
        );
      }
    }
  }
}

function startFeesReminderScheduler() {
  // Run once on startup, then hourly (safe because each stage is sent once per record)
  runFeesReminderOnce().catch((e) => console.error("fees reminder run error:", e));
  setInterval(() => {
    runFeesReminderOnce().catch((e) => console.error("fees reminder run error:", e));
  }, 60 * 60 * 1000);
}

module.exports = { startFeesReminderScheduler };

