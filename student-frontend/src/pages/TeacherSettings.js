import React, { useCallback, useEffect, useMemo, useState } from "react";
import axios from "axios";
import "./StudentSettings.css";
import ManageTeacherLeaves from "../components/ManageTeacherLeaves";

const API_BASE = "http://localhost:5000/api";

function formatDateTime(value) {
  if (!value) return "";
  const d = new Date(value);
  return d.toLocaleString();
}

function formatDate(value) {
  if (!value) return "";
  const d = new Date(value);
  return d.toLocaleDateString();
}

function getMonthRange(offsetMonths = 0) {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth() + offsetMonths; // 0-based
  const first = new Date(year, month, 1);
  const last = new Date(year, month + 1, 0);
  const pad = (n) => String(n).padStart(2, "0");
  const from = `${first.getFullYear()}-${pad(first.getMonth() + 1)}-${pad(first.getDate())}`;
  const to = `${last.getFullYear()}-${pad(last.getMonth() + 1)}-${pad(last.getDate())}`;
  return { from, to };
}

export default function TeacherSettings() {
  const role = localStorage.getItem("role");
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [leaveApplications, setLeaveApplications] = useState([]);
  const [leaveLoading, setLeaveLoading] = useState(true);
  const [leaveError, setLeaveError] = useState("");
  const [leaveActionId, setLeaveActionId] = useState(null);

  const [filterPreset, setFilterPreset] = useState("thisMonth");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  const token = localStorage.getItem("token");

  const [teacherProfile, setTeacherProfile] = useState(null);
  const [profileLoading, setProfileLoading] = useState(true);
  const [profileError, setProfileError] = useState("");

  const { effectiveFrom, effectiveTo } = useMemo(() => {
    const today = new Date();
    const pad = (n) => String(n).padStart(2, "0");
    const todayStr = `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`;

    if (filterPreset === "today") {
      return { effectiveFrom: todayStr, effectiveTo: todayStr };
    }
    if (filterPreset === "thisMonth") {
      const { from, to } = getMonthRange(0);
      return { effectiveFrom: from, effectiveTo: to };
    }
    if (filterPreset === "lastMonth") {
      const { from, to } = getMonthRange(-1);
      return { effectiveFrom: from, effectiveTo: to };
    }
    // custom or all
    return {
      effectiveFrom: fromDate || "",
      effectiveTo: toDate || "",
    };
  }, [filterPreset, fromDate, toDate]);

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = {};
      if (effectiveFrom) params.from = effectiveFrom;
      if (effectiveTo) params.to = effectiveTo;

      const res = await axios.get(`${API_BASE}/students/password-changes`, {
        params,
        headers: { Authorization: `Bearer ${token}` },
      });
      setLogs(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      console.error(err);
      setError(err.response?.data?.message || "Failed to load password change activity.");
    } finally {
      setLoading(false);
    }
  }, [effectiveFrom, effectiveTo, token]);

  const fetchTeacherProfile = useCallback(async () => {
    setProfileLoading(true);
    setProfileError("");
    try {
      const res = await axios.get(`${API_BASE}/teachers/me`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setTeacherProfile(res.data);
    } catch (err) {
      setTeacherProfile(null);
      setProfileError(err.response?.data?.message || "Failed to load teacher profile.");
    } finally {
      setProfileLoading(false);
    }
  }, [token]);

  const fetchLeaveApplications = useCallback(async () => {
    setLeaveLoading(true);
    setLeaveError("");
    try {
      const res = await axios.get(`${API_BASE}/attendance/leave-applications`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setLeaveApplications(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      console.error(err);
      setLeaveError(err.response?.data?.message || "Failed to load leave applications.");
    } finally {
      setLeaveLoading(false);
    }
  }, [token]);

  useEffect(() => {
    if (role === "admin") {
      fetchLogs();
    }
  }, [role, fetchLogs]);

  useEffect(() => {
    if (!token) return;
    fetchTeacherProfile();
    if (role === "admin" || role === "teacher") fetchLeaveApplications();
  }, [token, role, fetchTeacherProfile, fetchLeaveApplications]);

  const handleApproveLeave = async (attendanceId) => {
    if (!token || leaveActionId) return;
    setLeaveActionId(attendanceId);
    setLeaveError("");
    try {
      await axios.post(
        `${API_BASE}/attendance/leave-applications/${attendanceId}/approve`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );
      await fetchLeaveApplications();
    } catch (err) {
      setLeaveError(err.response?.data?.message || "Failed to approve.");
    } finally {
      setLeaveActionId(null);
    }
  };

  const handleRejectLeave = async (attendanceId) => {
    if (!token || leaveActionId) return;
    setLeaveActionId(attendanceId);
    setLeaveError("");
    try {
      await axios.post(
        `${API_BASE}/attendance/leave-applications/${attendanceId}/reject`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );
      await fetchLeaveApplications();
    } catch (err) {
      setLeaveError(err.response?.data?.message || "Failed to reject.");
    } finally {
      setLeaveActionId(null);
    }
  };

  const uniqueStudentsCount = useMemo(() => {
    const setIds = new Set();
    logs.forEach((l) => {
      if (l.studentId) setIds.add(l.studentId);
    });
    return setIds.size;
  }, [logs]);

  return (
    <div className="settings-page">
      <div className="settings-header">
        <h1>Activity &amp; Applications</h1>
        <p className="subtitle">
          {role === "admin"
            ? "Security, password activity, and leave applications."
            : "Your profile and the subjects allocated to you by admin."}
        </p>
      </div>

      {role === "admin" && error && <div className="alert alert-error">{error}</div>}

      <div className="settings-container">
        {role === "teacher" && (
          <div className="profile-card">
            <div className="profile-header">
              <div className="profile-info">
                <h2>My Profile</h2>
                <p>View your allocated subjects (set by admin).</p>
              </div>
            </div>

            {profileError && <div className="alert alert-error">{profileError}</div>}
            {profileLoading ? (
              <div className="loading-spinner" style={{ marginTop: 20 }}>
                Loading profile...
              </div>
            ) : !teacherProfile ? (
              <p style={{ marginTop: 20 }}>No profile found.</p>
            ) : (
              <>
                <div className="profile-grid">
                  <div className="profile-item">
                    <label>Name</label>
                    <div>{teacherProfile.name || "-"}</div>
                  </div>
                  <div className="profile-item">
                    <label>Email</label>
                    <div>{teacherProfile.email || "-"}</div>
                  </div>
                </div>

                <div style={{ marginTop: 18 }}>
                  <h3 style={{ margin: 0 }}>Allocated Subjects</h3>
                  {Array.isArray(teacherProfile.assignments) && teacherProfile.assignments.length > 0 ? (
                    <div className="fees-table" style={{ marginTop: 12 }}>
                      <table>
                        <thead>
                          <tr>
                            <th>Course</th>
                            <th>Semester</th>
                            <th>Division</th>
                            <th>Subjects</th>
                          </tr>
                        </thead>
                        <tbody>
                          {teacherProfile.assignments.map((a, idx) => (
                            <tr key={idx}>
                              <td>{a.course || "-"}</td>
                              <td>{a.semester || "-"}</td>
                              <td>{a.division || "A"}</td>
                              <td>{Array.isArray(a.subjects) && a.subjects.length ? a.subjects.join(", ") : "-"}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <p style={{ marginTop: 10 }}>
                      No allocations yet. Ask admin to allocate subjects for you.
                    </p>
                  )}
                </div>
              </>
            )}
          </div>
        )}

        {role === "admin" && (
        <div className="profile-card">
          <div className="profile-header">
            <div className="profile-info">
              <h2>Password Change Activity</h2>
              <p>
                Showing{" "}
                <strong>{logs.length}</strong> change
                {logs.length === 1 ? "" : "s"} for{" "}
                <strong>{uniqueStudentsCount}</strong> student
                {uniqueStudentsCount === 1 ? "" : "s"}.
              </p>
            </div>
          </div>

          <div className="profile-grid">
            <div className="profile-item">
              <label>Quick filter</label>
              <select
                value={filterPreset}
                onChange={(e) => setFilterPreset(e.target.value)}
              >
                <option value="thisMonth">This month</option>
                <option value="lastMonth">Last month</option>
                <option value="today">Today</option>
                <option value="custom">Custom range</option>
                <option value="all">All time</option>
              </select>
            </div>

            {(filterPreset === "custom" || filterPreset === "all") && (
              <>
                <div className="profile-item">
                  <label>From date</label>
                  <input
                    type="date"
                    value={fromDate}
                    onChange={(e) => setFromDate(e.target.value)}
                  />
                </div>
                <div className="profile-item">
                  <label>To date</label>
                  <input
                    type="date"
                    value={toDate}
                    onChange={(e) => setToDate(e.target.value)}
                  />
                </div>
              </>
            )}
          </div>

          {loading ? (
            <div className="loading-spinner" style={{ marginTop: 20 }}>
              Loading activity...
            </div>
          ) : logs.length === 0 ? (
            <p style={{ marginTop: 20 }}>No password changes found for this period.</p>
          ) : (
            <div className="fees-table" style={{ marginTop: 20 }}>
              <table>
                <thead>
                  <tr>
                    <th>Date & time</th>
                    <th>Student</th>
                    <th>Email</th>
                    <th>Course</th>
                    <th>Semester</th>
                    <th>Division</th>
                    <th>Method</th>
                  </tr>
                </thead>
                <tbody>
                  {logs.map((log) => (
                    <tr key={log.id}>
                      <td>{formatDateTime(log.changedAt)}</td>
                      <td>{log.name || "-"}</td>
                      <td>{log.email || "-"}</td>
                      <td>{log.course || "-"}</td>
                      <td>{log.semester || "-"}</td>
                      <td>{log.division || "-"}</td>
                      <td>{log.method === "student-otp" ? "Student (OTP)" : log.method}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
        )}

        {role === "admin" && (
          <div className="profile-card">
            <ManageTeacherLeaves />
          </div>
        )}

        {(role === "admin" || role === "teacher") && (
        <div className="profile-card" style={{ marginTop: 24 }}>
          <div className="profile-header">
            <div className="profile-info">
              <h2>Student Leave Applications</h2>
              <p>
                Leaves applied by students (shown in Attendance).{" "}
                <strong>{leaveApplications.length}</strong> application
                {leaveApplications.length === 1 ? "" : "s"}.
              </p>
            </div>
          </div>
          {leaveError && <div className="alert alert-error">{leaveError}</div>}
          {leaveLoading ? (
            <div className="loading-spinner" style={{ marginTop: 20 }}>
              Loading leave applications...
            </div>
          ) : leaveApplications.length === 0 ? (
            <p style={{ marginTop: 20 }}>No student leave applications.</p>
          ) : (
            <div className="fees-table" style={{ marginTop: 20 }}>
              <table>
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Subject</th>
                    <th>Student</th>
                    <th>Email</th>
                    <th>Course</th>
                    <th>Semester</th>
                    <th>Division</th>
                    <th>Status</th>
                    {role === "teacher" && <th>Actions</th>}
                  </tr>
                </thead>
                <tbody>
                  {leaveApplications.map((row) => {
                    const status = row.leaveStatus || "pending";
                    const isPending = status === "pending";
                    const acting = leaveActionId === row._id;
                    return (
                      <tr key={row._id}>
                        <td>{formatDate(row.date)}</td>
                        <td>{row.subject || "-"}</td>
                        <td>{row.studentId?.name || "-"}</td>
                        <td>{row.studentId?.email || "-"}</td>
                        <td>{row.studentId?.course || "-"}</td>
                        <td>{row.studentId?.semester || "-"}</td>
                        <td>{row.studentId?.division || "-"}</td>
                        <td>
                          <span
                            className={
                              status === "approved"
                                ? "leave-status approved"
                                : status === "rejected"
                                  ? "leave-status rejected"
                                  : "leave-status pending"
                            }
                          >
                            {status === "approved" ? "Approved" : status === "rejected" ? "Rejected" : "Pending"}
                          </span>
                        </td>
                        {role === "teacher" && (
                          <td>
                            {isPending && (
                              <span className="leave-actions">
                                <button
                                  type="button"
                                  className="btn-approve"
                                  onClick={() => handleApproveLeave(row._id)}
                                  disabled={acting}
                                >
                                  {acting ? "…" : "Approve"}
                                </button>
                                <button
                                  type="button"
                                  className="btn-reject"
                                  onClick={() => handleRejectLeave(row._id)}
                                  disabled={acting}
                                >
                                  Reject
                                </button>
                              </span>
                            )}
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
        )}
      </div>
    </div>
  );
}

