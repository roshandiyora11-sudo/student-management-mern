import React, { useState, useEffect } from "react";
import axios from "axios";
import "./ApplyLeave.css";

const API_BASE = "http://localhost:5000/api";

function getTodayAndMaxDate() {
  const today = new Date();
  const yyyy = today.getFullYear();
  const mm = String(today.getMonth() + 1).padStart(2, "0");
  const dd = String(today.getDate()).padStart(2, "0");
  const todayStr = `${yyyy}-${mm}-${dd}`;

  // One month from today (same day next month, JS handles month overflow)
  const max = new Date(yyyy, today.getMonth() + 1, today.getDate());
  const maxY = max.getFullYear();
  const maxM = String(max.getMonth() + 1).padStart(2, "0");
  const maxD = String(max.getDate()).padStart(2, "0");
  const maxStr = `${maxY}-${maxM}-${maxD}`;

  return { todayStr, maxStr };
}

function ApplyLeave() {
  const token = localStorage.getItem("token");
  const { todayStr, maxStr } = getTodayAndMaxDate();
  const [subject, setSubject] = useState("");
  const [date, setDate] = useState("");
  const [subjectsList, setSubjectsList] = useState([]);
  const [studentInfo, setStudentInfo] = useState(null); // { course, semester } for display
  const [loadingOptions, setLoadingOptions] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState("");

  // Step 1: Fetch student profile → validate course & semester → Step 2: Fetch subjects from DB
  useEffect(() => {
    if (!token) {
      setMessage("Please log in to apply leave.");
      setLoadingOptions(false);
      return;
    }

    const fetchSubjectsByStudentSem = async () => {
      setLoadingOptions(true);
      setMessage("");

      try {
        // Step 1: Get student first to read course & semester
        const profileRes = await axios.get(`${API_BASE}/students/me`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const profile = profileRes.data || {};
        const course = (profile.course || "").trim();
        const semester = (profile.semester || "").trim();

        setStudentInfo(course || semester ? { course, semester } : null);

        // Validation: student must have course and semester set
        if (!course || !semester) {
          setSubjectsList([]);
          setMessage("Set your course and semester in profile first. Then you can apply leave.");
          setLoadingOptions(false);
          return;
        }

        // Step 2: Fetch subjects from database according to student's course & semester
        const subjectsRes = await axios.get(`${API_BASE}/subjects/my-subjects`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const list = Array.isArray(subjectsRes.data) ? subjectsRes.data : [];
        setSubjectsList(list);
      } catch (err) {
        setSubjectsList([]);
        const status = err.response?.status;
        const serverMsg = err.response?.data?.message || err.response?.data?.error;
        if (status === 401) {
          setMessage("Please log in again.");
        } else if (status === 404) {
          setMessage("Student profile not found. Please log in again.");
        } else if (status === 400) {
          setMessage(serverMsg || "Set your course and semester in profile first.");
        } else if (serverMsg) {
          setMessage(serverMsg);
        } else {
          setMessage("Could not load data. Check your connection and try again.");
        }
      } finally {
        setLoadingOptions(false);
      }
    };

    fetchSubjectsByStudentSem();
  }, [token]);

  const handleApplyLeave = async (e) => {
    e.preventDefault();
    if (!date || !subject || !token) {
      setMessage("Please select subject and date.");
      return;
    }
    // Extra guard: prevent past dates or more than 1 month ahead
    const chosen = new Date(`${date}T00:00:00`);
    const minDate = new Date(`${todayStr}T00:00:00`);
    const maxDate = new Date(`${maxStr}T00:00:00`);
    if (chosen < minDate || chosen > maxDate) {
      setMessage(`Leave date must be between ${todayStr} (today) and ${maxStr} (within 1 month).`);
      return;
    }
    setSubmitting(true);
    setMessage("");
    try {
      await axios.post(
        `${API_BASE}/attendance/apply-leave`,
        { date, subject },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setMessage("Leave applied successfully.");
      setDate("");
      setSubject("");
    } catch (err) {
      setMessage(err.response?.data?.message || "Failed to apply leave. Try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="apply-leave-container">
      <h2>Apply Leave</h2>
      <p className="apply-leave-desc">
        Subjects are loaded for your course &amp; semester. Select subject and date to apply for leave.
        {studentInfo?.course && studentInfo?.semester && (
          <span className="apply-leave-sem-info"> ({studentInfo.course}, {studentInfo.semester})</span>
        )}
      </p>

      {message && (
        <div className={`apply-leave-message ${message.includes("success") ? "success" : "error"}`}>
          {message}
        </div>
      )}

      <form onSubmit={handleApplyLeave} className="apply-leave-form">
        <div className="apply-leave-filters">
          <div className="apply-leave-group">
            <label htmlFor="leave-subject">Subject (by your semester)</label>
            <select
              id="leave-subject"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="apply-leave-select"
              disabled={loadingOptions}
            >
              <option value="">
                {loadingOptions
                  ? "Loading subjects…"
                  : subjectsList.length === 0
                    ? (studentInfo?.course && studentInfo?.semester
                        ? `No subjects for ${studentInfo.course}, ${studentInfo.semester}`
                        : "No subjects for your course/semester")
                    : "Select subject"}
              </option>
              {subjectsList.map((s) => (
                <option key={s._id} value={s.name}>{s.name}</option>
              ))}
            </select>
          </div>

          <div className="apply-leave-group">
            <label htmlFor="leave-date">Date</label>
            <input
              id="leave-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="apply-leave-input"
              min={todayStr}
              max={maxStr}
              required
            />
          </div>

          <div className="apply-leave-group apply-leave-actions">
            <button
              type="submit"
              className="apply-leave-btn"
              disabled={submitting || !subject || !date}
            >
              {submitting ? "Applying…" : "Apply Leave"}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}

export default ApplyLeave;
