const mongoose = require("mongoose");

const timetableEntrySchema = new mongoose.Schema(
  {
    course: { type: String, required: true, trim: true },
    semester: { type: String, required: true, trim: true },
    division: { type: String, required: true, trim: true, default: "A" },
    day: {
      type: String,
      required: true,
      enum: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
    },
    period: { type: Number, required: true, min: 1, max: 4 },
    subject: { type: String, trim: true, default: "" },
    teacherId: { type: mongoose.Schema.Types.ObjectId, ref: "Teacher", default: null },
  },
  { timestamps: true }
);

module.exports = mongoose.model("TimetableEntry", timetableEntrySchema);

