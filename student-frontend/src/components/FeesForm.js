import React, { useState, useEffect } from "react";
import axios from "axios";
import "./FeesForm.css";

function getDueDateBounds() {
  const today = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  const toStr = (d) =>
    `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const minDate = toStr(today);
  const maxDateObj = new Date(today.getFullYear(), today.getMonth() + 6, today.getDate());
  const maxDate = toStr(maxDateObj);
  return { minDate, maxDate };
}

function clampDueDate(value) {
  const { minDate, maxDate } = getDueDateBounds();
  if (!value) return minDate;
  if (value < minDate) return minDate;
  if (value > maxDate) return maxDate;
  return value;
}

function FeesForm() {
  const { minDate, maxDate } = getDueDateBounds();
  const [courses, setCourses] = useState([]);
  const [students, setStudents] = useState([]);
  const [formData, setFormData] = useState(() => {
    const base = new Date(new Date().setDate(new Date().getDate() + 30))
      .toISOString()
      .split("T")[0];
    return {
      course: "",
      semester: "",
      amount: "",
      dueDate: clampDueDate(base),
    };
  });
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const token = localStorage.getItem("token");

  // Fetch all students
  useEffect(() => {
    const fetchStudents = async () => {
      try {
        const res = await axios.get("http://localhost:5000/api/students", {
          headers: { Authorization: `Bearer ${token}` },
        });
        setStudents(res.data);

        // Extract unique courses and semesters
        const uniqueCourses = [...new Set(res.data.map((s) => s.course))];
        setCourses(uniqueCourses);
      } catch (error) {
        console.error("Error fetching students:", error);
      }
    };
    fetchStudents();
  }, [token]);

  // Get students for selected course and semester
  const getStudentsForCourseSemester = () => {
    return students.filter(
      (s) => s.course === formData.course && s.semester === formData.semester
    );
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: name === "dueDate" ? clampDueDate(value) : value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setMessage("");

    try {
      if (!formData.course || !formData.semester) {
        setMessage("❌ Please select course and semester");
        setLoading(false);
        return;
      }

      if (!formData.amount || formData.amount < 5000 || formData.amount > 100000) {
        setMessage("❌ Amount must be between ₹5,000 and ₹1,00,000");
        setLoading(false);
        return;
      }

      const res = await axios.post(
        "http://localhost:5000/api/fees/create-for-semester",
        {
          course: formData.course,
          semester: formData.semester,
          amount: parseFloat(formData.amount),
          dueDate: formData.dueDate,
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      const { created, skipped } = res.data || {};
      setMessage(
        `✅ Fees created for ${created ?? 0} student(s) in ${formData.course} - ${formData.semester}.` +
        (skipped > 0 ? ` ${skipped} already paid (skipped).` : "")
      );
      // Notify other components (like FeesManagement) to refresh their data
      try {
        window.dispatchEvent(new Event("fees-updated"));
      } catch (e) {
        // ignore if window is not available
      }
      setFormData({
        course: "",
        semester: "",
        amount: "",
        dueDate: clampDueDate(
          new Date(new Date().setDate(new Date().getDate() + 30))
            .toISOString()
            .split("T")[0]
        ),
      });

      setTimeout(() => setMessage(""), 3000);
    } catch (error) {
      console.error("Error creating fees:", error);
      setMessage(
        error.response?.data?.message ||
          error.response?.data?.error ||
          "Failed to create fees. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  const courseStudents = getStudentsForCourseSemester();
  const semesters = formData.course
    ? [...new Set(students.filter((s) => s.course === formData.course).map((s) => s.semester))]
    : [];

  return (
    <div className="fees-form-container">
      {message && (
        <div className={`message ${message.includes("❌") ? "error" : "success"}`}>
          {message}
        </div>
      )}

      <form onSubmit={handleSubmit} className="fees-form">
        <div className="form-row">
          <div className="form-group">
            <label htmlFor="course">Course</label>
            <select
              id="course"
              name="course"
              value={formData.course}
              onChange={handleChange}
              required
            >
              <option value="">Select a course</option>
              {courses.map((course) => (
                <option key={course} value={course}>
                  {course}
                </option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label htmlFor="semester">Semester</label>
            <select
              id="semester"
              name="semester"
              value={formData.semester}
              onChange={handleChange}
              disabled={!formData.course}
              required
            >
              <option value="">Select semester</option>
              {semesters.map((sem) => (
                <option key={sem} value={sem}>
                  {sem}
                </option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label htmlFor="amount">Amount (₹)</label>
            <input
              type="number"
              id="amount"
              name="amount"
              value={formData.amount}
              onChange={handleChange}
              placeholder="Enter amount"
              min="5000"
              max="100000"
              step="100"
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="dueDate">Due Date</label>
            <input
              type="date"
              id="dueDate"
              name="dueDate"
              value={formData.dueDate}
              onChange={handleChange}
              min={minDate}
              max={maxDate}
              required
            />
          </div>
        </div>

        {formData.course && formData.semester && (
          <div className="student-selection-section">
            <p className="semester-info">
              Fees will be added for <strong>all students</strong> in {formData.course} - {formData.semester}
              {courseStudents.length > 0 && ` (${courseStudents.length} student${courseStudents.length === 1 ? "" : "s"})`}.
              Students who already paid will be skipped.
            </p>
          </div>
        )}

        <button type="submit" className="btn-submit" disabled={loading}>
          {loading
            ? "Creating Fees..."
            : formData.course && formData.semester
              ? `Create Fees for Entire Semester (${formData.course} - ${formData.semester})`
              : "Create Fees for Semester"}
        </button>
      </form>
    </div>
  );
}

export default FeesForm;
