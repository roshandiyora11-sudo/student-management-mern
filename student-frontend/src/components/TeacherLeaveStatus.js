import React, { useState, useEffect } from "react";
import axios from "axios";
import "./ApplyTeacherLeave.css"; // Reuse CSS

const API_BASE = "http://localhost:5000/api";

function TeacherLeaveStatus() {
  const token = localStorage.getItem("token");
  const [leaves, setLeaves] = useState([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");

  useEffect(() => {
    const fetchLeaves = async () => {
      if (!token) {
        setMessage("Please log in.");
        setLoading(false);
        return;
      }
      try {
        const res = await axios.get(`${API_BASE}/teacher-leave/my-leaves`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        setLeaves(res.data);
      } catch (err) {
        setMessage(err.response?.data?.message || "Failed to load leaves.");
      } finally {
        setLoading(false);
      }
    };
    fetchLeaves();
  }, [token]);

  if (loading) return <div>Loading...</div>;

  return (
    <div className="apply-leave-container">
      <h2>My Leave Status</h2>
      {message && <div className="apply-leave-message error">{message}</div>}
      {leaves.length === 0 ? (
        <p>No leave applications found.</p>
      ) : (
        <div className="fees-table" style={{ marginTop: 16 }}>
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Reason</th>
                <th>Status</th>
                <th>Remarks</th>
                <th>Reviewed By</th>
              </tr>
            </thead>
            <tbody>
              {leaves.map((leave) => (
                <tr key={leave._id}>
                  <td>{new Date(leave.date).toLocaleDateString()}</td>
                  <td>{leave.reason}</td>
                  <td>
                    <span className={`leave-status ${leave.status}`}>
                      {leave.status === 'approved' ? 'Approved' : leave.status === 'rejected' ? 'Rejected' : 'Pending'}
                    </span>
                  </td>
                  <td>{leave.remarks || "-"}</td>
                  <td>{leave.reviewedBy?.name || "-"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export default TeacherLeaveStatus;