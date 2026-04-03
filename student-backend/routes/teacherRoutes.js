const express = require("express");
const bcrypt = require("bcryptjs");
const { authMiddleware } = require("./auth");
const Teacher = require("../models/teacher");
const Subject = require("../models/subject");
const { sendTeacherCreatedEmail } = require("../services/emailService");

const router = express.Router();

function normalizeAssignments(assignmentsRaw) {
  const list = Array.isArray(assignmentsRaw) ? assignmentsRaw : [];
  return list
    .map((a) => ({
      course: String(a?.course || "").trim(),
      semester: String(a?.semester || "").trim(),
      division: String(a?.division || "A").trim() || "A",
      subjects: Array.isArray(a?.subjects)
        ? Array.from(new Set(a.subjects.map((s) => String(s || "").trim()).filter(Boolean)))
        : [],
    }))
    .filter((a) => a.course && a.semester && a.division);
}

// Admin: list teachers (excluding admin accounts by default)
router.get("/", authMiddleware(["admin"]), async (req, res) => {
  try {
    const teachers = await Teacher.find({ role: { $ne: "admin" } })
      .select("_id name email role assignments createdAt")
      .sort({ createdAt: -1, name: 1 })
      .lean();
    res.json(teachers);
  } catch (err) {
    res.status(500).json({ message: err.message || "Failed to load teachers" });
  }
});

// Teacher/Admin: get own profile (teacher allocation)
router.get("/me", authMiddleware(["teacher", "admin"]), async (req, res) => {
  try {
    const teacher = await Teacher.findById(req.user.id).select("_id name email role assignments createdAt").lean();
    if (!teacher) return res.status(404).json({ message: "Teacher not found" });
    res.json({
      _id: String(teacher._id),
      name: teacher.name || "",
      email: teacher.email || "",
      role: teacher.role || "",
      assignments: Array.isArray(teacher.assignments) ? teacher.assignments : [],
      createdAt: teacher.createdAt,
    });
  } catch (err) {
    res.status(500).json({ message: err.message || "Failed to load profile" });
  }
});

// Admin: list available subjects for allocation (exclude subjects already allocated to other teachers)
// GET /api/teachers/available-subjects?course=X&semester=Y&division=Z&excludeTeacherId=<optional>
router.get("/available-subjects", authMiddleware(["admin"]), async (req, res) => {
  try {
    const course = String(req.query?.course || "").trim();
    const semester = String(req.query?.semester || "").trim();
    const division = String(req.query?.division || "A").trim() || "A";
    const excludeTeacherId = String(req.query?.excludeTeacherId || "").trim();
    if (!course || !semester) {
      return res.status(400).json({ message: "course and semester are required" });
    }

    const subjectDocs = await Subject.find({ course, semester }).select("name").lean();
    const allSubjects = Array.from(
      new Set(subjectDocs.map((s) => String(s?.name || "").trim()).filter(Boolean))
    ).sort();

    const teacherFilter = { role: { $ne: "admin" } };
    if (excludeTeacherId) {
      teacherFilter._id = { $ne: excludeTeacherId };
    }
    const teachers = await Teacher.find(teacherFilter).select("assignments").lean();

    const allocated = new Set();
    for (const t of teachers) {
      const assigns = Array.isArray(t?.assignments) ? t.assignments : [];
      assigns.forEach((a) => {
        if (String(a?.course || "").trim() !== course) return;
        if (String(a?.semester || "").trim() !== semester) return;
        if (String(a?.division || "A").trim() !== division) return;
        (Array.isArray(a?.subjects) ? a.subjects : []).forEach((sub) => {
          const name = String(sub || "").trim();
          if (name) allocated.add(name);
        });
      });
    }

    const available = allSubjects.filter((s) => !allocated.has(s));
    res.json({
      course,
      semester,
      division,
      available,
      allocated: Array.from(allocated).sort(),
      total: allSubjects.length,
    });
  } catch (err) {
    res.status(500).json({ message: err.message || "Failed to load available subjects" });
  }
});

// Admin: create teacher
router.post("/", authMiddleware(["admin"]), async (req, res) => {
  try {
    const name = String(req.body?.name || "").trim();
    const email = String(req.body?.email || "").trim().toLowerCase();
    const password = String(req.body?.password || "");
    const assignmentsRaw = Array.isArray(req.body?.assignments) ? req.body.assignments : [];

    if (!name) return res.status(400).json({ message: "Name is required" });
    if (!email) return res.status(400).json({ message: "Email is required" });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ message: "Invalid email format" });
    }
    if (!password || password.trim().length < 6) {
      return res.status(400).json({ message: "Password must be at least 6 characters" });
    }

    const existing = await Teacher.findOne({ email }).lean();
    if (existing) return res.status(400).json({ message: "Teacher with this email already exists" });

    const assignments = normalizeAssignments(assignmentsRaw);

    const plainPassword = password.trim();
    const hashedPassword = await bcrypt.hash(plainPassword, 10);
    const teacher = await Teacher.create({
      name,
      email,
      password: hashedPassword,
      role: "teacher",
      assignments,
    });

    // Fire-and-forget email; don't block creation on email failure
    try {
      await sendTeacherCreatedEmail({
        teacherEmail: teacher.email,
        teacherName: teacher.name,
        plainPassword,
        assignments: teacher.assignments || [],
      });
    } catch (e) {
      console.error("Failed to send teacher created email:", e.message);
    }

    res.status(201).json({
      _id: teacher._id,
      name: teacher.name,
      email: teacher.email,
      role: teacher.role,
      assignments: teacher.assignments || [],
    });
  } catch (err) {
    res.status(500).json({ message: err.message || "Failed to create teacher" });
  }
});

// Admin: update teacher (name/email/assignments + optional password reset)
router.put("/:id", authMiddleware(["admin"]), async (req, res) => {
  try {
    const teacher = await Teacher.findById(req.params.id);
    if (!teacher) return res.status(404).json({ message: "Teacher not found" });
    if (String(teacher.role || "").toLowerCase() === "admin") {
      return res.status(400).json({ message: "Cannot edit admin account here" });
    }

    const name = String(req.body?.name || "").trim();
    const email = String(req.body?.email || "").trim().toLowerCase();
    const password = String(req.body?.password || "");
    const assignments = normalizeAssignments(req.body?.assignments);

    if (!name) return res.status(400).json({ message: "Name is required" });
    if (!email) return res.status(400).json({ message: "Email is required" });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ message: "Invalid email format" });
    }

    const emailOwner = await Teacher.findOne({ email }).select("_id").lean();
    if (emailOwner && String(emailOwner._id) !== String(teacher._id)) {
      return res.status(400).json({ message: "Teacher with this email already exists" });
    }

    teacher.name = name;
    teacher.email = email;
    teacher.assignments = assignments;
    if (password && password.trim().length > 0) {
      if (password.trim().length < 6) {
        return res.status(400).json({ message: "Password must be at least 6 characters" });
      }
      teacher.password = await bcrypt.hash(password.trim(), 10);
    }
    await teacher.save();

    res.json({
      _id: String(teacher._id),
      name: teacher.name,
      email: teacher.email,
      role: teacher.role,
      assignments: teacher.assignments || [],
    });
  } catch (err) {
    res.status(500).json({ message: err.message || "Failed to update teacher" });
  }
});

// Admin: delete teacher
router.delete("/:id", authMiddleware(["admin"]), async (req, res) => {
  try {
    const teacher = await Teacher.findById(req.params.id);
    if (!teacher) return res.status(404).json({ message: "Teacher not found" });
    if (String(teacher.role || "").toLowerCase() === "admin") {
      return res.status(400).json({ message: "Cannot delete admin account" });
    }
    await Teacher.findByIdAndDelete(req.params.id);
    res.json({ message: "Teacher deleted" });
  } catch (err) {
    res.status(500).json({ message: err.message || "Failed to delete teacher" });
  }
});

module.exports = router;

