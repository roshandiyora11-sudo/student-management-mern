const express = require("express");
const { authMiddleware } = require("./auth");
const Attendance = require("../models/attendance.js");
const Student = require("../models/student.js");
const Teacher = require("../models/teacher.js");
const router = express.Router();

async function getTeacherAllocationsOrThrow(teacherId) {
  const teacher = await Teacher.findById(teacherId).lean();
  const assigns = Array.isArray(teacher?.assignments) ? teacher.assignments : [];
  if (assigns.length === 0) {
    const err = new Error("No subject allocation found for this teacher.");
    err.statusCode = 403;
    throw err;
  }
  const pairs = assigns
    .map((a) => ({
      course: String(a.course || "").trim(),
      semester: String(a.semester || "").trim(),
      division: String(a.division || "A").trim() || "A",
      subjects: Array.isArray(a.subjects) ? a.subjects.map((s) => String(s || "").trim()).filter(Boolean) : [],
    }))
    .filter((a) => a.course && a.semester && a.division);
  if (pairs.length === 0) {
    const err = new Error("No subject allocation found for this teacher.");
    err.statusCode = 403;
    throw err;
  }
  return pairs;
}

function isSubjectAllowed(allocations, course, semester, division, subject) {
  const c = String(course || "").trim();
  const sem = String(semester || "").trim();
  const div = String(division || "A").trim() || "A";
  const sub = String(subject || "").trim();
  return allocations.some(
    (a) => a.course === c && a.semester === sem && String(a.division || "A") === div && (a.subjects || []).includes(sub)
  );
}

// ✅ Teacher: Mark attendance for a student
router.post("/mark", authMiddleware(["teacher"]), async (req, res) => {
  try {
    console.log("Mark attendance request received");
    console.log("User:", req.user);
    console.log("Request body:", req.body);

    const { studentId, date, subject, status, remarks } = req.body;

    // Validate required fields
    if (!studentId || !date || !subject || !status) {
      console.log("Missing required fields");
      return res.status(400).json({ message: "Missing required fields" });
    }

    // Check if student exists
    const student = await Student.findById(studentId);
    if (!student) {
      console.log("Student not found:", studentId);
      return res.status(404).json({ message: "Student not found" });
    }

    // Teacher can only mark attendance for allocated subject/course/semester
    if (req.user.role === "teacher") {
      const allocations = await getTeacherAllocationsOrThrow(req.user.id);
      if (!isSubjectAllowed(allocations, student.course, student.semester, student.division, subject)) {
        return res.status(403).json({ message: "You can only mark attendance for subjects allocated to you by admin." });
      }
    }

    console.log("Student found:", student.name);

    // Parse date string properly to avoid timezone offset
    // Format: YYYY-MM-DD
    const [year, month, day] = date.split("-").map(Number);
    const attendanceDate = new Date(year, month - 1, day, 0, 0, 0, 0);
    
    if (isNaN(attendanceDate)) {
      console.log("Invalid date format:", date);
      return res.status(400).json({ message: "Invalid date format. Expected YYYY-MM-DD" });
    }

    // Upsert: update if same student+date+subject exists for this teacher, else create
    const existing = await Attendance.findOne({
      studentId,
      date: attendanceDate,
      subject,
      markedBy: req.user.id,
    });

    let attendance;
    if (existing) {
      existing.status = status;
      existing.remarks = remarks || existing.remarks || "";
      await existing.save();
      attendance = existing;
    } else {
      attendance = new Attendance({
        studentId,
        date: attendanceDate,
        subject,
        status,
        remarks: remarks || "",
        markedBy: req.user.id,
      });
      await attendance.save();
    }

    const populatedAttendance = await Attendance.findById(attendance._id)
      .populate("studentId", "name email course")
      .populate("markedBy", "name email");

    res.status(201).json(populatedAttendance);
  } catch (error) {
    console.error("Error marking attendance:", error.message);
    console.error("Error stack:", error.stack);
    res.status(error.statusCode || 400).json({ message: `Error: ${error.message}` });
  }
});

// ✅ Teacher: Mark attendance for multiple students
router.post("/mark-bulk", authMiddleware(["teacher"]), async (req, res) => {
  try {
    const { attendanceRecords } = req.body; // Array of { studentId, subject, date, status, remarks }

    if (!Array.isArray(attendanceRecords) || attendanceRecords.length === 0) {
      return res.status(400).json({ message: "Invalid attendance records" });
    }

    // Validate and convert records
    const allocations = req.user.role === "teacher" ? await getTeacherAllocationsOrThrow(req.user.id) : null;
    const records = [];
    for (const record of attendanceRecords) {
      // Parse date properly to avoid timezone offset
      // Format: YYYY-MM-DD
      const [year, month, day] = record.date.split("-").map(Number);
      const attendanceDate = new Date(year, month - 1, day, 0, 0, 0, 0);
      
      if (isNaN(attendanceDate)) {
        throw new Error("Invalid date format in one or more records");
      }
      const student = await Student.findById(record.studentId).lean();
      if (!student) {
        return res.status(404).json({ message: "Student not found in one or more records" });
      }
      if (allocations && !isSubjectAllowed(allocations, student.course, student.semester, student.division, record.subject)) {
        return res.status(403).json({ message: "One or more records contain subjects not allocated to you." });
      }
      records.push({
        ...record,
        date: attendanceDate,
        markedBy: req.user.id,
      });
    }

    const savedRecords = await Attendance.insertMany(records);
    
    // Populate and return the saved records
    const populatedRecords = await Attendance.find({ _id: { $in: savedRecords.map(r => r._id) } })
      .populate("studentId", "name email course")
      .populate("markedBy", "name email");

    res.status(201).json(populatedRecords);
  } catch (error) {
    console.error("Error marking bulk attendance:", error);
    res.status(error.statusCode || 400).json({ message: error.message });
  }
});

// ✅ Teacher: Clear ALL attendance data (dangerous)
router.delete("/clear-all", authMiddleware(["teacher"]), async (req, res) => {
  try {
    const result = await Attendance.deleteMany({});
    res.json({
      message: "All attendance data cleared.",
      deletedCount: result.deletedCount || 0,
    });
  } catch (error) {
    res.status(500).json({ message: error.message || "Failed to clear attendance data" });
  }
});

// ✅ Student: Apply leave for self
router.post("/apply-leave", authMiddleware(["student"]), async (req, res) => {
  try {
    const { date, subject } = req.body;
    if (!date || !subject) {
      return res.status(400).json({ message: "Date and subject are required." });
    }
    const [year, month, day] = date.split("-").map(Number);
    const attendanceDate = new Date(year, month - 1, day, 0, 0, 0, 0);
    if (isNaN(attendanceDate.getTime())) {
      return res.status(400).json({ message: "Invalid date format. Expected YYYY-MM-DD" });
    }
    const existing = await Attendance.findOne({
      studentId: req.user.id,
      date: attendanceDate,
      subject: subject.trim(),
    });
    if (existing) {
      return res.status(400).json({ message: "Leave already applied for this date and subject." });
    }
    const attendance = new Attendance({
      studentId: req.user.id,
      date: attendanceDate,
      subject: subject.trim(),
      status: "Leave",
      remarks: "Applied by student",
      appliedByStudent: true,
      leaveStatus: "pending",
    });
    await attendance.save();
    const populated = await Attendance.findById(attendance._id).populate("studentId", "name email course semester");
    res.status(201).json(populated);
  } catch (error) {
    console.error("Error applying leave:", error.message);
    res.status(400).json({ message: error.message });
  }
});

// ✅ Teacher: Get student leave applications (for Settings)
router.get("/leave-applications", authMiddleware(["teacher", "admin"]), async (req, res) => {
  try {
    let records = await Attendance.find({
      status: "Leave",
      appliedByStudent: true,
    })
      .populate("studentId", "name email course semester division")
      .sort({ date: -1, createdAt: -1 });
    if (req.user.role === "teacher") {
      const allocations = await getTeacherAllocationsOrThrow(req.user.id);
      records = records.filter((r) =>
        r.studentId &&
        isSubjectAllowed(allocations, r.studentId.course, r.studentId.semester, r.studentId.division, r.subject)
      );
    }
    res.json(records);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// ✅ Teacher: Approve student leave → counts as Leave in attendance
router.post("/leave-applications/:attendanceId/approve", authMiddleware(["teacher"]), async (req, res) => {
  try {
    const attendance = await Attendance.findById(req.params.attendanceId);
    if (!attendance) {
      return res.status(404).json({ message: "Leave application not found" });
    }
    if (!attendance.appliedByStudent || attendance.status !== "Leave") {
      return res.status(400).json({ message: "Not a student leave application" });
    }
    if (attendance.leaveStatus === "approved") {
      return res.status(400).json({ message: "Already approved" });
    }
    if (attendance.leaveStatus === "rejected") {
      return res.status(400).json({ message: "Already rejected" });
    }
    attendance.leaveStatus = "approved";
    attendance.markedBy = req.user.id;
    attendance.remarks = (attendance.remarks || "").replace("Applied by student", "Approved by teacher").trim() || "Approved by teacher";
    await attendance.save();
    const populated = await Attendance.findById(attendance._id)
      .populate("studentId", "name email course semester division")
      .populate("markedBy", "name email");
    res.json(populated);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// ✅ Teacher: Reject student leave → no change in attendance (does not count as Leave)
router.post("/leave-applications/:attendanceId/reject", authMiddleware(["teacher"]), async (req, res) => {
  try {
    const attendance = await Attendance.findById(req.params.attendanceId);
    if (!attendance) {
      return res.status(404).json({ message: "Leave application not found" });
    }
    if (!attendance.appliedByStudent || attendance.status !== "Leave") {
      return res.status(400).json({ message: "Not a student leave application" });
    }
    if (attendance.leaveStatus === "rejected") {
      return res.status(400).json({ message: "Already rejected" });
    }
    attendance.leaveStatus = "rejected";
    await attendance.save();
    const populated = await Attendance.findById(attendance._id)
      .populate("studentId", "name email course semester division");
    res.json(populated);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// ✅ Student: View own leave applications (for Settings – approved/rejected message)
router.get("/my-leave-applications", authMiddleware(["student"]), async (req, res) => {
  try {
    const records = await Attendance.find({
      studentId: req.user.id,
      appliedByStudent: true,
      status: "Leave",
    })
      .sort({ date: -1, createdAt: -1 })
      .lean();
    res.json(records.map((r) => ({
      _id: r._id,
      date: r.date,
      subject: r.subject,
      leaveStatus: r.leaveStatus || "pending",
    })));
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// ✅ Student: View own attendance
router.get("/me", authMiddleware(["student"]), async (req, res) => {
  try {
    const attendanceRecords = await Attendance.find({
      studentId: req.user.id,
    })
      .populate("studentId", "name email course")
      .populate("markedBy", "name email")
      .sort({ date: -1 });

    res.json(attendanceRecords);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// ✅ Teacher: Get attendance records for a specific student
router.get("/student/:studentId", authMiddleware(["teacher", "admin"]), async (req, res) => {
  try {
    const attendanceRecords = await Attendance.find({
      studentId: req.params.studentId,
    })
      .populate("studentId", "name email course semester division")
      .populate("markedBy", "name email")
      .sort({ date: -1 });

    if (attendanceRecords.length === 0) {
      return res.status(404).json({ message: "No attendance records found" });
    }

    res.json(attendanceRecords);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// ✅ Teacher: Get attendance by date and subject
router.get("/report", authMiddleware(["teacher", "admin"]), async (req, res) => {
  try {
    const { date, subject, status } = req.query;

    let filter = {};
    if (date) filter.date = new Date(date);
    if (subject) filter.subject = subject;
    if (status) filter.status = status;

    let records = await Attendance.find(filter)
      .populate("studentId", "name email course semester division")
      .populate("markedBy", "name email")
      .sort({ date: -1 });

    if (req.user.role === "teacher") {
      const allocations = await getTeacherAllocationsOrThrow(req.user.id);
      records = records.filter((r) => {
        if (!r.studentId) return false;
        return isSubjectAllowed(allocations, r.studentId.course, r.studentId.semester, r.studentId.division, r.subject);
      });
    }

    res.json(records);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// ✅ Teacher: Get attendance grid data (by date range, course, semester, subject)
router.get("/grid", authMiddleware(["teacher", "admin"]), async (req, res) => {
  try {
    const { startDate, endDate, subject, course, semester, division } = req.query;
    if (!startDate || !endDate) {
      return res.status(400).json({ message: "startDate and endDate are required (YYYY-MM-DD)" });
    }

    const start = new Date(startDate);
    const end = new Date(endDate);
    if (isNaN(start.getTime()) || isNaN(end.getTime())) {
      return res.status(400).json({ message: "Invalid date format. Use YYYY-MM-DD" });
    }

    const studentFilter = {};
    if (course) studentFilter.course = course;
    if (semester) studentFilter.semester = semester;
    if (division) studentFilter.division = String(division).trim().toUpperCase();

    if (req.user.role === "teacher") {
      const allocations = await getTeacherAllocationsOrThrow(req.user.id);
      const allowedPairs = new Set(allocations.map((a) => `${a.course}||${a.semester}||${a.division || "A"}`));
      const key = `${String(course || "").trim()}||${String(semester || "").trim()}||${String(division || "A").trim().toUpperCase()}`;
      if (!allowedPairs.has(key)) {
        return res.status(403).json({ message: "You are not allocated for this course, semester and division." });
      }
      if (!isSubjectAllowed(allocations, course, semester, division, subject)) {
        return res.status(403).json({ message: "You are not allocated for this subject." });
      }
    }

    const students = await Student.find(studentFilter).select("_id name course semester").lean();
    const studentIds = students.map((s) => s._id);

    const attendanceFilter = {
      studentId: { $in: studentIds },
      date: { $gte: start, $lte: end },
    };
    if (subject) attendanceFilter.subject = subject;

    const records = await Attendance.find(attendanceFilter).lean();
    const grid = records
      .filter((r) => {
        if (r.appliedByStudent && r.leaveStatus === "rejected") return false;
        return true;
      })
      .map((r) => ({
        id: String(r._id),
        studentId: String(r.studentId),
        date: r.date.toISOString().split("T")[0],
        status: r.status,
      }));

    res.json({ students, grid });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// ✅ Teacher: Get attendance summary for a student
router.get("/summary/:studentId", authMiddleware(["teacher", "admin"]), async (req, res) => {
  try {
    const { studentId } = req.params;
    const { subject } = req.query;

    let filter = { studentId };
    if (subject) filter.subject = subject;

    const records = await Attendance.find(filter);
    const effectiveRecords = records.filter(
      (r) => !(r.appliedByStudent && r.leaveStatus === "rejected")
    );

    const summary = {
      totalClasses: effectiveRecords.length,
      present: effectiveRecords.filter((r) => r.status === "Present").length,
      absent: effectiveRecords.filter((r) => r.status === "Absent").length,
      leave: effectiveRecords.filter((r) => r.status === "Leave").length,
    };

    summary.percentage = summary.totalClasses > 0 ? ((summary.present / summary.totalClasses) * 100).toFixed(2) : 0;

    res.json(summary);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// ✅ Teacher: Update attendance record
router.put("/:attendanceId", authMiddleware(["teacher"]), async (req, res) => {
  try {
    const { status, remarks } = req.body;

    const attendance = await Attendance.findByIdAndUpdate(
      req.params.attendanceId,
      { status, remarks },
      { new: true }
    )
      .populate("studentId", "name email")
      .populate("markedBy", "name email");

    if (!attendance) {
      return res.status(404).json({ message: "Attendance record not found" });
    }

    res.json(attendance);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// ✅ Teacher: Delete attendance record
router.delete("/:attendanceId", authMiddleware(["teacher"]), async (req, res) => {
  try {
    const attendance = await Attendance.findByIdAndDelete(req.params.attendanceId);

    if (!attendance) {
      return res.status(404).json({ message: "Attendance record not found" });
    }

    res.json({ message: "Attendance record deleted" });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;
