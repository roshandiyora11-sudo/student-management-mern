import React, { useCallback, useEffect, useMemo, useState } from "react";
import axios from "axios";
import "./Teachers.css";

const API_BASE = "http://localhost:5000/api";

function Teachers() {
  const token = localStorage.getItem("token");
  const role = localStorage.getItem("role");

  const [teachers, setTeachers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState({ type: "", message: "" });

  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [submitting, setSubmitting] = useState(false);

  const [subjectsAll, setSubjectsAll] = useState([]);
  const [loadingSubjects, setLoadingSubjects] = useState(true);
  const [course, setCourse] = useState("");
  const [semester, setSemester] = useState("");
  const [division, setDivision] = useState("A");
  const [selectedSubjects, setSelectedSubjects] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [availableSubjects, setAvailableSubjects] = useState([]);
  const [loadingAvailableSubjects, setLoadingAvailableSubjects] = useState(false);

  const [editOpen, setEditOpen] = useState(false);
  const [editing, setEditing] = useState(null); // teacher object
  const [editForm, setEditForm] = useState({ name: "", email: "", password: "" });
  const [editAssignments, setEditAssignments] = useState([]);
  const [editCourse, setEditCourse] = useState("");
  const [editSemester, setEditSemester] = useState("");
  const [editDivision, setEditDivision] = useState("A");
  const [editSelectedSubjects, setEditSelectedSubjects] = useState([]);
  const [savingEdit, setSavingEdit] = useState(false);
  const [editAvailableSubjects, setEditAvailableSubjects] = useState([]);
  const [loadingEditAvailableSubjects, setLoadingEditAvailableSubjects] = useState(false);

  const canAccess = role === "admin";

  const headers = useMemo(
    () => ({ Authorization: `Bearer ${token}` }),
    [token]
  );

  const fetchSubjects = useCallback(async () => {
    if (!canAccess || !token) return;
    setLoadingSubjects(true);
    try {
      const res = await axios.get(`${API_BASE}/subjects`, { headers });
      setSubjectsAll(Array.isArray(res.data) ? res.data : []);
    } catch {
      setSubjectsAll([]);
    } finally {
      setLoadingSubjects(false);
    }
  }, [canAccess, token, headers]);

  const fetchTeachers = useCallback(async () => {
    if (!canAccess || !token) return;
    setLoading(true);
    setStatus({ type: "", message: "" });
    try {
      const res = await axios.get(`${API_BASE}/teachers`, { headers });
      setTeachers(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      setTeachers([]);
      setStatus({
        type: "error",
        message:
          err.response?.data?.message ||
          err.response?.data?.error ||
          "Failed to load teachers.",
      });
    } finally {
      setLoading(false);
    }
  }, [canAccess, token, headers]);

  const fetchAvailableSubjects = useCallback(async (c, sem, div) => {
    const courseVal = String(c || "").trim();
    const semVal = String(sem || "").trim();
    const divVal = String(div || "A").trim() || "A";
    if (!canAccess || !token || !courseVal || !semVal) {
      setAvailableSubjects([]);
      return;
    }
    setLoadingAvailableSubjects(true);
    try {
      const res = await axios.get(`${API_BASE}/teachers/available-subjects`, {
        params: { course: courseVal, semester: semVal, division: divVal },
        headers,
      });
      setAvailableSubjects(Array.isArray(res.data?.available) ? res.data.available : []);
    } catch {
      setAvailableSubjects([]);
    } finally {
      setLoadingAvailableSubjects(false);
    }
  }, [canAccess, token, headers]);

  const fetchEditAvailableSubjects = useCallback(async (c, sem, div, teacherId) => {
    const courseVal = String(c || "").trim();
    const semVal = String(sem || "").trim();
    const divVal = String(div || "A").trim() || "A";
    if (!canAccess || !token || !courseVal || !semVal) {
      setEditAvailableSubjects([]);
      return;
    }
    setLoadingEditAvailableSubjects(true);
    try {
      const res = await axios.get(`${API_BASE}/teachers/available-subjects`, {
        params: { course: courseVal, semester: semVal, division: divVal, excludeTeacherId: teacherId || "" },
        headers,
      });
      setEditAvailableSubjects(Array.isArray(res.data?.available) ? res.data.available : []);
    } catch {
      setEditAvailableSubjects([]);
    } finally {
      setLoadingEditAvailableSubjects(false);
    }
  }, [canAccess, token, headers]);

  useEffect(() => {
    fetchTeachers();
    fetchSubjects();
  }, [fetchTeachers, fetchSubjects]);

  // Ensure status messages are visible by scrolling to top when they change
  useEffect(() => {
    if (status.message) {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }, [status.message]);

  const courses = useMemo(() => {
    const set = new Set();
    subjectsAll.forEach((s) => {
      if (s && s.course) set.add(String(s.course));
    });
    return Array.from(set).sort();
  }, [subjectsAll]);

  const semestersForCourse = useMemo(() => {
    if (!course) return [];
    const set = new Set();
    subjectsAll.forEach((s) => {
      if (s && String(s.course) === String(course) && s.semester) set.add(String(s.semester));
    });
    return Array.from(set).sort();
  }, [subjectsAll, course]);

  const subjectsForCourseSemester = useMemo(() => {
    if (!course || !semester) return [];
    return availableSubjects;
  }, [course, semester, availableSubjects]);

  useEffect(() => {
    if (!course || !semester) {
      setAvailableSubjects([]);
      return;
    }
    fetchAvailableSubjects(course, semester, division);
  }, [course, semester, division, fetchAvailableSubjects]);

  useEffect(() => {
    if (course && semestersForCourse.length > 0 && !semestersForCourse.includes(semester)) {
      setSemester("");
      setSelectedSubjects([]);
    }
  }, [course, semestersForCourse, semester]);

  useEffect(() => {
    // If selected subjects become unavailable (allocated elsewhere), auto-remove them
    if (!course || !semester) return;
    setSelectedSubjects((prev) => prev.filter((s) => availableSubjects.includes(s)));
  }, [course, semester, availableSubjects]);

  const validate = () => {
    const name = String(form.name || "").trim();
    const email = String(form.email || "").trim().toLowerCase();
    const password = String(form.password || "");

    if (!name) return "Name is required.";
    if (!/^[A-Za-z ]+$/.test(name)) {
      return "Name can only contain letters and spaces.";
    }
    if (!email) return "Email is required.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return "Enter a valid email.";
    if (password.trim().length < 6) return "Password must be at least 6 characters.";
    return "";
  };

  const addAssignment = () => {
    const c = String(course || "").trim();
    const sem = String(semester || "").trim();
    const div = String(division || "A").trim() || "A";
    if (!c || !sem) {
      setStatus({ type: "error", message: "Please select course and semester." });
      return;
    }
    const subs = Array.from(new Set(selectedSubjects.map((s) => String(s).trim()).filter(Boolean))).sort();
    const key = `${c}||${sem}||${div}`;
    setAssignments((prev) => {
      const existingIdx = prev.findIndex((a) => `${a.course}||${a.semester}||${a.division || "A"}` === key);
      if (existingIdx >= 0) {
        const copy = [...prev];
        copy[existingIdx] = { ...copy[existingIdx], subjects: subs };
        return copy;
      }
      return [...prev, { course: c, semester: sem, division: div, subjects: subs }];
    });
    setCourse("");
    setSemester("");
    setDivision("A");
    setSelectedSubjects([]);
    setStatus({ type: "success", message: "Assignment added." });
  };

  const removeAssignment = (idx) => {
    setAssignments((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!canAccess) return;
    const errMsg = validate();
    if (errMsg) {
      setStatus({ type: "error", message: errMsg });
      return;
    }
    setSubmitting(true);
    setStatus({ type: "", message: "" });
    try {
      await axios.post(
        `${API_BASE}/teachers`,
        {
          name: String(form.name || "").trim(),
          email: String(form.email || "").trim().toLowerCase(),
          password: String(form.password || ""),
          assignments,
        },
        { headers }
      );
      setStatus({
        type: "success",
        message: `Teacher "${String(form.name || "").trim()}" added successfully. Login details have been emailed (if email sending is configured).`,
      });
      setForm({ name: "", email: "", password: "" });
      setAssignments([]);
      fetchTeachers();
    } catch (err) {
      setStatus({
        type: "error",
        message:
          err.response?.data?.message ||
          err.response?.data?.error ||
          "Failed to add teacher.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (t) => {
    if (!canAccess) return;
    const ok = window.confirm(`Delete teacher "${t.name}" (${t.email})?`);
    if (!ok) return;
    setStatus({ type: "", message: "" });
    try {
      await axios.delete(`${API_BASE}/teachers/${t._id}`, { headers });
      setStatus({ type: "success", message: "Teacher deleted successfully." });
      fetchTeachers();
    } catch (err) {
      setStatus({
        type: "error",
        message:
          err.response?.data?.message ||
          err.response?.data?.error ||
          "Failed to delete teacher.",
      });
    }
  };

  const openEdit = (t) => {
    setStatus({ type: "", message: "" });
    setEditing(t);
    setEditForm({ name: t?.name || "", email: t?.email || "", password: "" });
    setEditAssignments(Array.isArray(t?.assignments) ? t.assignments : []);
    setEditCourse("");
    setEditSemester("");
    setEditDivision("A");
    setEditSelectedSubjects([]);
    setEditAvailableSubjects([]);
    setEditOpen(true);
  };

  const closeEdit = () => {
    if (savingEdit) return;
    setEditOpen(false);
    setEditing(null);
  };

  const editSemestersForCourse = useMemo(() => {
    if (!editCourse) return [];
    const set = new Set();
    subjectsAll.forEach((s) => {
      if (s && String(s.course) === String(editCourse) && s.semester) set.add(String(s.semester));
    });
    return Array.from(set).sort();
  }, [subjectsAll, editCourse]);

  const editSubjectsForCourseSemester = useMemo(() => {
    if (!editCourse || !editSemester) return [];
    // available from backend (excluding other teachers), plus allow already assigned to this teacher
    const existing = new Set(
      (editAssignments || [])
        .filter(
          (a) =>
            String(a.course) === String(editCourse) &&
            String(a.semester) === String(editSemester) &&
            String(a.division || "A") === String(editDivision || "A")
        )
        .flatMap((a) => (Array.isArray(a.subjects) ? a.subjects : []))
        .map((s) => String(s || "").trim())
        .filter(Boolean)
    );
    const merged = new Set([...(editAvailableSubjects || []), ...existing]);
    return Array.from(merged).sort();
  }, [editCourse, editSemester, editDivision, editAvailableSubjects, editAssignments]);

  useEffect(() => {
    if (!editCourse || !editSemester || !editing?._id) {
      setEditAvailableSubjects([]);
      return;
    }
    fetchEditAvailableSubjects(editCourse, editSemester, editDivision, editing._id);
  }, [editCourse, editSemester, editDivision, editing, fetchEditAvailableSubjects]);

  useEffect(() => {
    if (editCourse && editSemestersForCourse.length > 0 && !editSemestersForCourse.includes(editSemester)) {
      setEditSemester("");
      setEditSelectedSubjects([]);
    }
  }, [editCourse, editSemestersForCourse, editSemester]);

  useEffect(() => {
    // If subjects become unavailable, keep only those allowed (or already assigned to this teacher)
    if (!editCourse || !editSemester) return;
    const allowed = editSubjectsForCourseSemester;
    setEditSelectedSubjects((prev) => prev.filter((s) => allowed.includes(s)));
  }, [editCourse, editSemester, editSubjectsForCourseSemester]);

  const addEditAssignment = () => {
    const c = String(editCourse || "").trim();
    const sem = String(editSemester || "").trim();
    const div = String(editDivision || "A").trim() || "A";
    if (!c || !sem) return;
    const subs = Array.from(new Set(editSelectedSubjects.map((s) => String(s).trim()).filter(Boolean))).sort();
    const key = `${c}||${sem}||${div}`;
    setEditAssignments((prev) => {
      const existingIdx = prev.findIndex((a) => `${a.course}||${a.semester}||${a.division || "A"}` === key);
      if (existingIdx >= 0) {
        const copy = [...prev];
        copy[existingIdx] = { ...copy[existingIdx], subjects: subs };
        return copy;
      }
      return [...prev, { course: c, semester: sem, division: div, subjects: subs }];
    });
    setEditCourse("");
    setEditSemester("");
    setEditDivision("A");
    setEditSelectedSubjects([]);
  };

  const removeEditAssignment = (idx) => {
    setEditAssignments((prev) => prev.filter((_, i) => i !== idx));
  };

  const saveEdit = async (e) => {
    e.preventDefault();
    if (!editing) return;
    const name = String(editForm.name || "").trim();
    const email = String(editForm.email || "").trim().toLowerCase();
    const password = String(editForm.password || "");
    if (!name) return setStatus({ type: "error", message: "Name is required." });
    if (!email) return setStatus({ type: "error", message: "Email is required." });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return setStatus({ type: "error", message: "Enter a valid email." });
    if (password && password.trim().length > 0 && password.trim().length < 6) {
      return setStatus({ type: "error", message: "Password must be at least 6 characters." });
    }
    setSavingEdit(true);
    setStatus({ type: "", message: "" });
    try {
      await axios.put(
        `${API_BASE}/teachers/${editing._id}`,
        {
          name,
          email,
          password: password.trim() ? password : "",
          assignments: editAssignments,
        },
        { headers }
      );
      setStatus({ type: "success", message: "Teacher updated successfully." });
      setEditOpen(false);
      setEditing(null);
      fetchTeachers();
    } catch (err) {
      setStatus({
        type: "error",
        message:
          err.response?.data?.message ||
          err.response?.data?.error ||
          "Failed to update teacher.",
      });
    } finally {
      setSavingEdit(false);
    }
  };

  if (!canAccess) {
    return (
      <div className="teachers-page">
        <div className="teachers-card">
          <h2>Teachers</h2>
          <p className="teachers-desc">Only Admin can access this page.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="teachers-page">
      <div className="teachers-header">
        <h1>Teachers</h1>
        <p className="teachers-desc">Add, view, and delete teacher accounts.</p>
      </div>

      {status.message && (
        <div className={`teachers-alert ${status.type === "success" ? "success" : "error"}`}>
          {status.message}
        </div>
      )}

      <div className="teachers-grid">
        <div className="teachers-card">
          <h2>Add Teacher</h2>
          <form className="teachers-form" onSubmit={handleCreate}>
            <label>Name</label>
            <input
              value={form.name}
              onChange={(e) => {
                const raw = e.target.value || "";
                // Allow only letters and spaces for teacher name
                const cleaned = raw.replace(/[^A-Za-z\s]/g, "");
                setForm((p) => ({ ...p, name: cleaned }));
              }}
              placeholder="Teacher name"
              required
            />
            <label>Email</label>
            <input
              type="email"
              value={form.email}
              onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
              placeholder="teacher@example.com"
              required
            />
            <label>Password</label>
            <input
              type="password"
              value={form.password}
              onChange={(e) => setForm((p) => ({ ...p, password: e.target.value }))}
              placeholder="Min 6 characters"
              minLength={6}
              required
            />

            <div className="teachers-assignments">
              <div className="teachers-assign-title">
                <span>Assign teaching subjects</span>
                <span className="teachers-muted small">
                  {loadingSubjects ? "Loading subject list…" : "Subjects are auto-fetched from the Subject page"}
                </span>
              </div>

              <div className="teachers-assign-row">
                <div className="teachers-field">
                  <label>Course</label>
                  <select
                    value={course}
                    onChange={(e) => {
                      setCourse(e.target.value);
                      setSemester("");
                      setSelectedSubjects([]);
                    }}
                    disabled={loadingSubjects || courses.length === 0}
                  >
                    <option value="">{loadingSubjects ? "Loading…" : "Select course"}</option>
                    {courses.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>

                <div className="teachers-field">
                  <label>Semester</label>
                  <select
                    value={semester}
                    onChange={(e) => {
                      setSemester(e.target.value);
                      setSelectedSubjects([]);
                    }}
                    disabled={!course}
                  >
                    <option value="">{!course ? "Select course first" : "Select semester"}</option>
                    {semestersForCourse.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>

                <div className="teachers-field">
                  <label>Division</label>
                  <select
                    value={division}
                    onChange={(e) => {
                      setDivision(e.target.value);
                      setSelectedSubjects([]);
                    }}
                    disabled={!course || !semester}
                  >
                    {["A", "B", "C", "D"].map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="teachers-field">
                <label>Subjects (multiple)</label>
                <div className={`teachers-subjects-box ${!course || !semester ? "disabled" : ""}`}>
                  {!course || !semester ? (
                    <p className="teachers-muted small">Select course + semester to load subjects.</p>
                    ) : loadingAvailableSubjects ? (
                      <p className="teachers-muted small">Loading available subjects…</p>
                    ) : subjectsForCourseSemester.length === 0 ? (
                      <p className="teachers-muted small">No available subjects (all are already allocated).</p>
                  ) : (
                    <div className="teachers-subjects-grid">
                      {subjectsForCourseSemester.map((sub) => {
                        const checked = selectedSubjects.includes(sub);
                        return (
                          <label key={sub} className={`teachers-subject-chip ${checked ? "active" : ""}`}>
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => {
                                setSelectedSubjects((prev) =>
                                  prev.includes(sub) ? prev.filter((x) => x !== sub) : [...prev, sub]
                                );
                              }}
                            />
                            <span>{sub}</span>
                          </label>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              <div className="teachers-assign-actions">
                <button
                  type="button"
                  className="teachers-btn secondary"
                  onClick={addAssignment}
                  disabled={!course || !semester}
                >
                  Add Subjects
                </button>
              </div>

              {assignments.length > 0 && (
                <div className="teachers-assign-list">
                  {assignments.map((a, idx) => (
                    <div key={`${a.course}-${a.semester}-${idx}`} className="teachers-assign-item">
                      <div className="teachers-assign-meta">
                        <strong>{a.course}</strong> <span className="dot">•</span> {a.semester}{" "}
                        <span className="dot">•</span> {a.division || "A"}
                        {Array.isArray(a.subjects) && a.subjects.length > 0 && (
                        <span className="teachers-assign-subs">
                          {a.subjects.join(", ")}
                        </span>
                        )}
                      </div>
                      <button type="button" className="teachers-x" onClick={() => removeAssignment(idx)}>
                        Remove
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <button className="teachers-btn" type="submit" disabled={submitting}>
              {submitting ? "Adding…" : "Add Teacher"}
            </button>
          </form>
        </div>

        <div className="teachers-card">
          <div className="teachers-list-header">
            <h2>Teacher List</h2>
            <button className="teachers-btn secondary" type="button" onClick={fetchTeachers} disabled={loading}>
              Refresh
            </button>
          </div>

          {loading ? (
            <p className="teachers-muted">Loading…</p>
          ) : teachers.length === 0 ? (
            <p className="teachers-muted">No teachers found.</p>
          ) : (
            <div className="teachers-table-wrap">
              <table className="teachers-table">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Email</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {teachers.map((t) => (
                    <tr key={t._id}>
                      <td>{t.name}</td>
                      <td>{t.email}</td>
                      <td className="actions">
                        <button className="teachers-btn secondary" type="button" onClick={() => openEdit(t)}>
                          Edit
                        </button>
                        <button className="danger" type="button" onClick={() => handleDelete(t)}>
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {editOpen && (
        <div className="teachers-modal-overlay" onClick={closeEdit}>
          <div className="teachers-modal" onClick={(e) => e.stopPropagation()}>
            <div className="teachers-modal-header">
              <h2>Edit Teacher</h2>
              <button className="teachers-x" type="button" onClick={closeEdit}>Close</button>
            </div>

            <form className="teachers-form" onSubmit={saveEdit}>
              <label>Name</label>
              <input
                value={editForm.name}
                onChange={(e) => setEditForm((p) => ({ ...p, name: e.target.value }))}
                required
              />
              <label>Email</label>
              <input
                type="email"
                value={editForm.email}
                onChange={(e) => setEditForm((p) => ({ ...p, email: e.target.value }))}
                required
              />
              <label>New Password (optional)</label>
              <input
                type="password"
                value={editForm.password}
                onChange={(e) => setEditForm((p) => ({ ...p, password: e.target.value }))}
                placeholder="Leave empty to keep current password"
              />

              <div className="teachers-assignments">
                <div className="teachers-assign-title">
                  <span>Edit teaching subjects</span>
                  <span className="teachers-muted small">Update course, semester and subjects for this teacher</span>
                </div>

                <div className="teachers-assign-row">
                  <div className="teachers-field">
                    <label>Course</label>
                    <select
                      value={editCourse}
                      onChange={(e) => {
                        setEditCourse(e.target.value);
                        setEditSemester("");
                        setEditSelectedSubjects([]);
                      }}
                      disabled={loadingSubjects || courses.length === 0}
                    >
                      <option value="">{loadingSubjects ? "Loading…" : "Select course"}</option>
                      {courses.map((c) => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                  </div>

                  <div className="teachers-field">
                    <label>Semester</label>
                    <select
                      value={editSemester}
                      onChange={(e) => {
                        setEditSemester(e.target.value);
                        setEditSelectedSubjects([]);
                      }}
                      disabled={!editCourse}
                    >
                      <option value="">{!editCourse ? "Select course first" : "Select semester"}</option>
                      {editSemestersForCourse.map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                  </div>

                  <div className="teachers-field">
                    <label>Division</label>
                    <select
                      value={editDivision}
                      onChange={(e) => {
                        setEditDivision(e.target.value);
                        setEditSelectedSubjects([]);
                      }}
                      disabled={!editCourse || !editSemester}
                    >
                      {["A", "B", "C", "D"].map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="teachers-field">
                  <label>Subjects (multiple)</label>
                  <div className={`teachers-subjects-box ${!editCourse || !editSemester ? "disabled" : ""}`}>
                    {!editCourse || !editSemester ? (
                      <p className="teachers-muted small">Select course + semester to load subjects.</p>
                    ) : loadingEditAvailableSubjects ? (
                      <p className="teachers-muted small">Loading available subjects…</p>
                    ) : editSubjectsForCourseSemester.length === 0 ? (
                      <p className="teachers-muted small">No available subjects (all are already allocated).</p>
                    ) : (
                      <div className="teachers-subjects-grid">
                        {editSubjectsForCourseSemester.map((sub) => {
                          const checked = editSelectedSubjects.includes(sub);
                          return (
                            <label key={sub} className={`teachers-subject-chip ${checked ? "active" : ""}`}>
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => {
                                  setEditSelectedSubjects((prev) =>
                                    prev.includes(sub) ? prev.filter((x) => x !== sub) : [...prev, sub]
                                  );
                                }}
                              />
                              <span>{sub}</span>
                            </label>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>

                <div className="teachers-assign-actions">
                  <button
                    type="button"
                    className="teachers-btn secondary"
                    onClick={addEditAssignment}
                    disabled={!editCourse || !editSemester}
                  >
                    Add / Replace Subject
                  </button>
                </div>

                {editAssignments.length > 0 && (
                  <div className="teachers-assign-list">
                    {editAssignments.map((a, idx) => (
                      <div key={`${a.course}-${a.semester}-${idx}`} className="teachers-assign-item">
                        <div className="teachers-assign-meta">
                          <strong>{a.course}</strong> <span className="dot">•</span> {a.semester}{" "}
                          <span className="dot">•</span> {a.division || "A"}
                          {Array.isArray(a.subjects) && a.subjects.length > 0 && (
                            <span className="teachers-assign-subs">{a.subjects.join(", ")}</span>
                          )}
                        </div>
                        <button type="button" className="teachers-x" onClick={() => removeEditAssignment(idx)}>
                          Remove
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <button className="teachers-btn" type="submit" disabled={savingEdit}>
                {savingEdit ? "Saving…" : "Save Changes"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default Teachers;

