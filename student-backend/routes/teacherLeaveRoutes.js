const express = require("express");
const { authMiddleware } = require("./auth");
const TeacherLeave = require("../models/teacherLeave.js");
const Teacher = require("../models/teacher.js");
const router = express.Router();

// ✅ Teacher: Apply for leave
router.post("/apply", authMiddleware(["teacher"]), async (req, res) => {
  console.log("Teacher leave apply request received");
  console.log("User:", req.user);
  console.log("Request body:", req.body);
  try {
    const { date, reason } = req.body;
    console.log("Parsed date:", date, "reason:", reason);
    
    if (!date || !reason) {
      console.log("Missing required fields");
      return res.status(400).json({ message: "Date and reason are required." });
    }
    
    // Parse date more robustly
    let leaveDate;
    try {
      const [year, month, day] = date.split("-").map(Number);
      console.log("Parsed date components:", year, month, day);
      leaveDate = new Date(year, month - 1, day, 0, 0, 0, 0);
      console.log("Created date object:", leaveDate);
      
      if (isNaN(leaveDate.getTime())) {
        console.log("Invalid date created");
        return res.status(400).json({ message: "Invalid date format. Expected YYYY-MM-DD" });
      }
    } catch (dateError) {
      console.log("Date parsing error:", dateError);
      return res.status(400).json({ message: "Invalid date format. Expected YYYY-MM-DD" });
    }
    
    console.log("Checking for existing leave...");
    const existing = await TeacherLeave.findOne({
      teacherId: req.user.id,
      date: leaveDate,
    });
    console.log("Existing leave found:", !!existing);
    
    if (existing) {
      return res.status(400).json({ message: "Leave already applied for this date." });
    }
    
    console.log("Creating new leave application...");
    const leave = new TeacherLeave({
      teacherId: req.user.id,
      date: leaveDate,
      reason: reason.trim(),
    });
    
    console.log("Saving leave...");
    await leave.save();
    
    console.log("Populating leave data...");
    const populated = await TeacherLeave.findById(leave._id).populate("teacherId", "name email");
    
    console.log("Leave application successful");
    res.status(201).json(populated);
  } catch (error) {
    console.error("Error applying teacher leave:", error.message);
    console.error("Error stack:", error.stack);
    res.status(500).json({ message: "Internal server error. Please try again." });
  }
});

// ✅ Admin: Get teacher leave applications
router.get("/applications", authMiddleware(["admin"]), async (req, res) => {
  try {
    const records = await TeacherLeave.find({})
      .populate("teacherId", "name email")
      .populate("reviewedBy", "name")
      .sort({ date: -1, createdAt: -1 });
    res.json(records);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// ✅ Admin: Approve teacher leave
router.post("/:leaveId/approve", authMiddleware(["admin"]), async (req, res) => {
  try {
    const leave = await TeacherLeave.findById(req.params.leaveId);
    if (!leave) {
      return res.status(404).json({ message: "Leave application not found" });
    }
    if (leave.status !== "pending") {
      return res.status(400).json({ message: "Leave already processed" });
    }
    leave.status = "approved";
    leave.reviewedBy = req.user.id;
    leave.remarks = req.body.remarks || "";
    await leave.save();
    const populated = await TeacherLeave.findById(leave._id)
      .populate("teacherId", "name email")
      .populate("reviewedBy", "name");
    res.json(populated);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// ✅ Admin: Reject teacher leave
router.post("/:leaveId/reject", authMiddleware(["admin"]), async (req, res) => {
  try {
    const leave = await TeacherLeave.findById(req.params.leaveId);
    if (!leave) {
      return res.status(404).json({ message: "Leave application not found" });
    }
    if (leave.status !== "pending") {
      return res.status(400).json({ message: "Leave already processed" });
    }
    leave.status = "rejected";
    leave.reviewedBy = req.user.id;
    leave.remarks = req.body.remarks || "";
    await leave.save();
    const populated = await TeacherLeave.findById(leave._id)
      .populate("teacherId", "name email")
      .populate("reviewedBy", "name");
    res.json(populated);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// ✅ Teacher: Get own leave status
router.get("/my-leaves", authMiddleware(["teacher"]), async (req, res) => {
  try {
    const leaves = await TeacherLeave.find({ teacherId: req.user.id })
      .populate("reviewedBy", "name")
      .sort({ date: -1 });
    res.json(leaves);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;