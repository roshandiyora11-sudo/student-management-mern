import React, { useState, useEffect, useCallback } from "react";
import axios from "axios";
import "./ApplyLeave.css"; // Reuse CSS

const API_BASE = "http://localhost:5000/api";

function ManageTeacherLeaves() {
  const token = localStorage.getItem("token");
  const [leaves, setLeaves] = useState([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");

  const fetchLeaves = useCallback(async () => {
    if (!token) {
      setMessage("Please log in.");
      setLoading(false);
      return;
    }
    try {
      const res = await axios.get(`${API_BASE}/teacher-leave/applications`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setLeaves(res.data);
    } catch (err) {
      setMessage(err.response?.data?.message || "Failed to load leaves.");
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    fetchLeaves();
  }, [fetchLeaves]);

  const handleAction = async (leaveId, action, remarks = "") => {
    try {
      await axios.post(
        `${API_BASE}/teacher-leave/${leaveId}/${action}`,
        { remarks },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setMessage(`Leave ${action}d successfully.`);
      fetchLeaves(); // Refresh list
    } catch (err) {
      setMessage(err.response?.data?.message || `Failed to ${action} leave.`);
    }
  };

  if (loading) return <div>Loading...</div>;

  return (
    <div className="apply-leave-container">
      <h2>Manage Teacher Leaves</h2>
      {message && (
        <div className={`apply-leave-message ${message.includes("success") ? "success" : "error"}`}>
          {message}
        </div>
      )}
      {leaves.length === 0 ? (
        <p>No leave applications.</p>
      ) : (
        <div className="fees-table" style={{ marginTop: 16 }}>
          <table>
            <thead>
              <tr>
                <th>Teacher</th>
                <th>Email</th>
                <th>Date</th>
                <th>Reason</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {leaves.map((leave) => (
                <tr key={leave._id}>
                  <td>{leave.teacherId?.name}</td>
                  <td>{leave.teacherId?.email}</td>
                  <td>{new Date(leave.date).toLocaleDateString()}</td>
                  <td>{leave.reason}</td>
                  <td>
                    <span className={`leave-status ${leave.status}`}>
                      {leave.status === 'approved' ? 'Approved' : leave.status === 'rejected' ? 'Rejected' : 'Pending'}
                    </span>
                  </td>
                  <td>
                    {leave.status === "pending" && (
                      <span className="leave-actions">
                        <button
                          onClick={() => handleAction(leave._id, "approve")}
                          className="btn-approve"
                        >
                          Approve
                        </button>
                        <button
                          onClick={() => {
                            const remarks = prompt("Remarks for rejection:");
                            if (remarks !== null) handleAction(leave._id, "reject", remarks);
                          }}
                          className="btn-reject"
                        >
                          Reject
                        </button>
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export default ManageTeacherLeaves;