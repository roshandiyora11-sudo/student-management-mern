import React, { useState } from "react";
import axios from "axios";
import "./ApplyTeacherLeave.css";

const API_BASE = "http://localhost:5000/api";

function getTodayAndMaxDate() {
  const today = new Date();
  const yyyy = today.getFullYear();
  const mm = String(today.getMonth() + 1).padStart(2, "0");
  const dd = String(today.getDate()).padStart(2, "0");
  const todayStr = `${yyyy}-${mm}-${dd}`;

  // One month from today
  const max = new Date(yyyy, today.getMonth() + 1, today.getDate());
  const maxY = max.getFullYear();
  const maxM = String(max.getMonth() + 1).padStart(2, "0");
  const maxD = String(max.getDate()).padStart(2, "0");
  const maxStr = `${maxY}-${maxM}-${maxD}`;

  return { todayStr, maxStr };
}

function ApplyTeacherLeave() {
  const token = localStorage.getItem("token");
  const { todayStr, maxStr } = getTodayAndMaxDate();
  const [date, setDate] = useState("");
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState("");

  const handleApplyLeave = async (e) => {
    e.preventDefault();
    console.log("Starting leave application...");
    console.log("Date:", date);
    console.log("Reason:", reason);
    console.log("Token exists:", !!token);

    if (!date || !reason || !token) {
      setMessage("Please provide date and reason.");
      return;
    }
    // Prevent past dates or more than 1 month ahead
    const chosen = new Date(`${date}T00:00:00`);
    const minDate = new Date(`${todayStr}T00:00:00`);
    const maxDate = new Date(`${maxStr}T00:00:00`);
    if (chosen < minDate || chosen > maxDate) {
      setMessage(`Leave date must be between ${todayStr} and ${maxStr}.`);
      return;
    }
    setSubmitting(true);
    setMessage("");

    try {
      console.log("Sending request to:", `${API_BASE}/teacher-leave/apply`);
      const response = await axios.post(
        `${API_BASE}/teacher-leave/apply`,
        { date, reason },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      console.log("Response received:", response);
      setMessage("Leave applied successfully.");
      setDate("");
      setReason("");
    } catch (err) {
      console.error("Leave application error:", err);
      console.error("Error response:", err.response);
      const status = err.response?.status;
      const serverMsg = err.response?.data?.message || err.response?.data?.error;

      if (status === 401) {
        setMessage("Authentication failed. Please log in again.");
      } else if (status === 403) {
        setMessage("Access denied. You don't have permission to apply leave.");
      } else if (status === 400) {
        setMessage(serverMsg || "Invalid request. Please check your input.");
      } else if (status >= 500) {
        setMessage("Server error. Please try again later.");
      } else {
        setMessage(serverMsg || "Failed to apply leave. Please try again.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="apply-leave-container">
      <h2>Apply Leave</h2>
      <p className="apply-leave-desc">
        Apply for leave by selecting a date and providing a reason.
      </p>

      {message && (
        <div className={`apply-leave-message ${message.includes("success") ? "success" : "error"}`}>
          {message}
        </div>
      )}

      <form onSubmit={handleApplyLeave} className="apply-leave-form">
        <div className="apply-leave-filters">
          <div className="apply-leave-group">
            <label htmlFor="leave-date">Date</label>
            <input
              type="date"
              id="leave-date"
              value={date}
              min={todayStr}
              max={maxStr}
              onChange={(e) => setDate(e.target.value)}
              className="apply-leave-input"
              required
            />
          </div>
          <div className="apply-leave-group">
            <label htmlFor="leave-reason">Reason</label>
            <textarea
              id="leave-reason"
              className="apply-leave-textarea"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Enter reason for leave"
              rows="4"
              required
            />
          </div>
          <div className="apply-leave-group apply-leave-actions">
            <button type="submit" disabled={submitting} className="apply-leave-btn">
              {submitting ? "Applying..." : "Apply Leave"}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}

export default ApplyTeacherLeave;