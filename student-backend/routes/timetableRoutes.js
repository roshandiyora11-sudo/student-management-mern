const express = require("express");
const { authMiddleware } = require("./auth");
const TimetableEntry = require("../models/timetable");
const Teacher = require("../models/teacher");

const router = express.Router();

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const PERIODS = [1, 2, 3, 4];

// Admin/Teacher/Student: get timetable grid for course+semester+division
router.get("/", authMiddleware(["teacher", "admin", "student"]), async (req, res) => {
  try {
    const course = String(req.query?.course || "").trim();
    const semester = String(req.query?.semester || "").trim();
    const division = String(req.query?.division || "A").trim() || "A";
    if (!course || !semester) {
      return res.status(400).json({ message: "course and semester are required" });
    }

    const entries = await TimetableEntry.find({ course, semester, division }).lean();
    const grid = {};
    for (const day of DAYS) {
      grid[day] = {};
      for (const p of PERIODS) {
        grid[day][p] = "";
      }
    }
    entries.forEach((e) => {
      if (!DAYS.includes(e.day)) return;
      if (!PERIODS.includes(e.period)) return;
      grid[e.day][e.period] = e.subject || "";
    });

    res.json({ course, semester, division, days: DAYS, periods: PERIODS, grid });
  } catch (err) {
    res.status(500).json({ message: err.message || "Failed to load timetable" });
  }
});

// Admin: replace timetable for course+semester+division
// Body: { course, semester, division, entries: [{ day, period, subject }] }
router.put("/", authMiddleware(["admin"]), async (req, res) => {
  try {
    const course = String(req.body?.course || "").trim();
    const semester = String(req.body?.semester || "").trim();
    const division = String(req.body?.division || "A").trim() || "A";
    const entriesRaw = Array.isArray(req.body?.entries) ? req.body.entries : [];
    if (!course || !semester) {
      return res.status(400).json({ message: "course and semester are required" });
    }

    // De-dup & validate incoming entries, and prevent overlaps in request payload
    const docs = [];
    const seen = new Set(); // day||period
    for (const e of entriesRaw) {
      const day = String(e?.day || "").trim();
      const period = Number(e?.period);
      const subject = String(e?.subject || "").trim();
      if (!DAYS.includes(day)) continue;
      if (!PERIODS.includes(period)) continue;
      const k = `${day}||${period}`;
      if (seen.has(k)) {
        return res.status(400).json({ message: `Duplicate entry for ${day} period ${period}.` });
      }
      seen.add(k);
      docs.push({ course, semester, day, period, subject });
    }

    // Build teacher → subjects map from allocations
    const teachers = await Teacher.find({ role: { $ne: "admin" } })
      .select("_id name email assignments")
      .lean();

    const teacherById = {};
    teachers.forEach((t) => {
      teacherById[String(t._id)] = t;
    });

    // teacherSubjects[course][semester][division][subject] = [teacherIds]
    const teacherSubjects = {};
    teachers.forEach((t) => {
      const assigns = Array.isArray(t.assignments) ? t.assignments : [];
      assigns.forEach((a) => {
        const c = String(a?.course || "").trim();
        const sem = String(a?.semester || "").trim();
        const div = String(a?.division || "A").trim() || "A";
        if (!c || !sem) return;
        const subs = Array.isArray(a?.subjects) ? a.subjects : [];
        subs.forEach((s) => {
          const name = String(s || "").trim();
          if (!name) return;
          if (!teacherSubjects[c]) teacherSubjects[c] = {};
          if (!teacherSubjects[c][sem]) teacherSubjects[c][sem] = {};
          if (!teacherSubjects[c][sem][div]) teacherSubjects[c][sem][div] = {};
          if (!teacherSubjects[c][sem][div][name]) teacherSubjects[c][sem][div][name] = [];
          teacherSubjects[c][sem][div][name].push(String(t._id));
        });
      });
    });

    // Attach teacherId per entry and check teacher time overlap across classes
    for (const e of docs) {
      const c = e.course;
      const sem = e.semester;
      const div = division;
      const subj = e.subject;
      if (!subj) continue;
      const day = e.day;
      const period = e.period;
      const teachersForSubject =
        teacherSubjects?.[c]?.[sem]?.[div]?.[subj] || [];
      if (teachersForSubject.length > 1) {
        return res.status(400).json({
          message: `Multiple teachers are allocated for subject "${subj}" in ${course} ${semester} (${division}). Please allocate this subject to only one teacher.`,
        });
      }
      const tid = teachersForSubject[0] || null;
      if (!tid) continue;

      const clash = await TimetableEntry.findOne({
        day,
        period,
        teacherId: tid,
        $or: [
          { course: { $ne: course } },
          { semester: { $ne: semester } },
          { division: { $ne: division } },
        ],
      }).lean();

      if (clash) {
        const t = teacherById[String(tid)];
        const teacherName = t?.name || "This teacher";
        return res.status(400).json({
          message: `${teacherName} is already scheduled on ${day} period ${period} for ${clash.course} ${clash.semester} (${clash.division || "A"}). A teacher cannot be in two divisions/classes at the same time.`,
        });
      }

      e.teacherId = tid;
    }

    await TimetableEntry.deleteMany({ course, semester, division });
    if (docs.length > 0) {
      // ensure all docs include division
      const docsWithDivision = docs.map((d) => ({ ...d, division }));
      await TimetableEntry.insertMany(docsWithDivision);
    }

    return res.json({ message: "Timetable saved successfully." });
  } catch (err) {
    res.status(500).json({ message: err.message || "Failed to save timetable" });
  }
});

module.exports = router;

