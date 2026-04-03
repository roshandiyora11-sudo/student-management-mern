const mongoose = require('mongoose');

const teacherAssignmentSchema = new mongoose.Schema(
  {
    course: { type: String, required: true, trim: true },
    semester: { type: String, required: true, trim: true },
    division: { type: String, required: true, trim: true, uppercase: true, default: "A" },
    subjects: [{ type: String, trim: true }],
  },
  { _id: false }
);

const TeacherSchema = new mongoose.Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  role: { type: String, default: 'teacher' },
  assignments: { type: [teacherAssignmentSchema], default: [] },
}, { timestamps: true });

module.exports = mongoose.model('Teacher', TeacherSchema);