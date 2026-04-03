import React, { useState, useEffect, useCallback } from "react";
import axios from "axios";
import "./AttendanceGrid.css";

const API_BASE = "http://localhost:5000/api";
const COURSES = ["BBA", "BCA", "BCOM", "B.ED"];
const SEMESTERS = ["SEM-1", "SEM-2", "SEM-3", "SEM-4", "SEM-5", "SEM-6"];
const DIVISIONS = ["A", "B", "C", "D"];

function getDateStr(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function getDaysInMonth(year, month) {
  const last = new Date(year, month, 0);
  const days = [];
  for (let d = 1; d <= last.getDate(); d++) {
    days.push(new Date(year, month - 1, d));
  }
  return days;
}

// Month bounds for grid filter: current month and 1 month back
function getMonthBounds() {
  const today = new Date();
  const current = new Date(today.getFullYear(), today.getMonth(), 1);
  const prev = new Date(today.getFullYear(), today.getMonth() - 1, 1);
  const toStr = (d) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  return {
    minMonth: toStr(prev),
    maxMonth: toStr(current),
  };
}

function clampMonth(value) {
  const { minMonth, maxMonth } = getMonthBounds();
  if (!value) return maxMonth;
  if (value < minMonth) return minMonth;
  if (value > maxMonth) return maxMonth;
  return value;
}

function AttendanceGrid() {
  const token = localStorage.getItem("token");
  const role = localStorage.getItem("role");
  const [course, setCourse] = useState("");
  const [semester, setSemester] = useState("");
  const [division, setDivision] = useState("");
  const [subject, setSubject] = useState("");
  const [monthYear, setMonthYear] = useState(() => {
    const d = new Date();
    const initial = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    return clampMonth(initial);
  });

  const [allStudentsList, setAllStudentsList] = useState([]);
  const [allSubjectsList, setAllSubjectsList] = useState([]);
  const [teacherAllocations, setTeacherAllocations] = useState([]);
  const [students, setStudents] = useState([]);
  // gridMap: key = `${studentId}|${dateStr}`, value = { status, id }
  const [gridMap, setGridMap] = useState({});
  const [loading, setLoading] = useState(false);
  const [loadingOptions, setLoadingOptions] = useState(true);
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState({});

  const [y, m] = monthYear.split("-").map(Number);
  const dayDates = getDaysInMonth(y, m);
  const numDays = dayDates.length;
  const { minMonth, maxMonth } = getMonthBounds();

  // Allowed edit window: from 1 month ago (same day) up to today
  const today = new Date();
  const todayMidnight = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 0, 0, 0, 0);
  const minEditableDate = new Date(todayMidnight);
  minEditableDate.setMonth(minEditableDate.getMonth() - 1);

  // Fetch students and subjects once to derive course, semester, subject options
  useEffect(() => {
    if (!token) {
      setLoadingOptions(false);
      return;
    }
    const fetchOptions = async () => {
      try {
        const studentsRes = await axios.get(`${API_BASE}/students`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        setAllStudentsList(Array.isArray(studentsRes.data) ? studentsRes.data : []);

        if (role === "admin") {
          const subjectsRes = await axios.get(`${API_BASE}/subjects`, {
            headers: { Authorization: `Bearer ${token}` },
          });
          setAllSubjectsList(Array.isArray(subjectsRes.data) ? subjectsRes.data : []);
          setTeacherAllocations([]);
        } else {
          const meRes = await axios.get(`${API_BASE}/teachers/me`, {
            headers: { Authorization: `Bearer ${token}` },
          });
          const assigns = Array.isArray(meRes.data?.assignments) ? meRes.data.assignments : [];
          setTeacherAllocations(assigns);
          setAllSubjectsList([]);
        }
      } catch {
        setAllStudentsList([]);
        setAllSubjectsList([]);
        setTeacherAllocations([]);
      } finally {
        setLoadingOptions(false);
      }
    };
    fetchOptions();
  }, [token, role]);

  const courseOptions = React.useMemo(() => {
    if (role === "teacher") {
      const names = [...new Set(teacherAllocations.map((a) => a.course).filter(Boolean))].sort();
      return names.length > 0 ? names : COURSES;
    }
    const fromData = [...new Set(allStudentsList.map((s) => s.course).filter(Boolean))].sort();
    return fromData.length > 0 ? fromData : COURSES;
  }, [allStudentsList, role, teacherAllocations]);

  const semestersForCourse = React.useMemo(() => {
    if (!course) return [];
    if (role === "teacher") {
      const fromAlloc = [
        ...new Set(
          teacherAllocations
            .filter((a) => String(a.course || "") === String(course))
            .map((a) => a.semester)
            .filter(Boolean)
        ),
      ].sort();
      return fromAlloc.length > 0 ? fromAlloc : SEMESTERS;
    }
    const fromData = [
      ...new Set(
        allStudentsList.filter((s) => s.course === course).map((s) => s.semester).filter(Boolean)
      ),
    ].sort();
    return fromData.length > 0 ? fromData : SEMESTERS;
  }, [course, allStudentsList, role, teacherAllocations]);

  const divisionsForCourseSemester = React.useMemo(() => {
    if (!course || !semester) return [];
    if (role === "teacher") {
      const fromAlloc = [
        ...new Set(
          teacherAllocations
            .filter(
              (a) =>
                String(a.course || "") === String(course) &&
                String(a.semester || "") === String(semester) &&
                a.division
            )
            .map((a) => String(a.division || "A"))
            .filter(Boolean)
        ),
      ].sort();
      return fromAlloc.length > 0 ? fromAlloc : DIVISIONS;
    }
    const fromData = [
      ...new Set(
        allStudentsList
          .filter((s) => s.course === course && s.semester === semester)
          .map((s) => String(s.division || "").toUpperCase())
          .filter(Boolean)
      ),
    ].sort();
    return fromData.length > 0 ? fromData : DIVISIONS;
  }, [course, semester, allStudentsList, role, teacherAllocations]);

  const subjectsForCourseSemester = React.useMemo(() => {
    if (!course || !semester) return [];
    if (role === "teacher") {
      const subs = teacherAllocations
        .filter(
          (a) =>
            String(a.course || "") === String(course) &&
            String(a.semester || "") === String(semester) &&
            String(a.division || "A") === String(division || "A")
        )
        .flatMap((a) => (Array.isArray(a.subjects) ? a.subjects : []))
        .map((s) => String(s || "").trim())
        .filter(Boolean);
      return [...new Set(subs)].sort();
    }
    const filtered = allSubjectsList.filter(
      (s) => (s.course || "") === course && (s.semester || "") === semester
    );
    const names = [...new Set(filtered.map((s) => s.name).filter(Boolean))].sort();
    return names;
  }, [course, semester, division, allSubjectsList, role, teacherAllocations]);

  const onCourseChange = (value) => {
    setCourse(value);
    setSemester("");
    setDivision("");
    setSubject("");
  };

  const onSemesterChange = (value) => {
    setSemester(value);
    setDivision("");
    setSubject("");
  };

  const fetchGrid = useCallback(async () => {
    if (!course || !semester || !division || !subject || !token) return;
    const [yr, mo] = monthYear.split("-").map(Number);
    const days = getDaysInMonth(yr, mo);
    if (days.length === 0) return;
    setLoading(true);
    setMessage("");
    try {
      const res = await axios.get(`${API_BASE}/attendance/grid`, {
        params: {
          startDate: getDateStr(days[0]),
          endDate: getDateStr(days[days.length - 1]),
          subject,
          course,
          semester,
          division,
        },
        headers: { Authorization: `Bearer ${token}` },
      });
      setStudents(res.data.students || []);
      const map = {};
      (res.data.grid || []).forEach((r) => {
        const key = `${r.studentId}|${r.date}`;
        map[key] = { status: r.status, id: r.id || null };
      });
      setGridMap(map);
    } catch (err) {
      setMessage(err.response?.data?.message || "Failed to load attendance.");
      setStudents([]);
      setGridMap({});
    } finally {
      setLoading(false);
    }
  }, [course, semester, division, subject, monthYear, token]);

  useEffect(() => {
    fetchGrid();
  }, [fetchGrid]);

  const getCell = (studentId, dateStr) => {
    const key = `${studentId}|${dateStr}`;
    return gridMap[key] || { status: null, id: null };
  };

  const setCell = (studentId, dateStr, updates) => {
    const key = `${studentId}|${dateStr}`;
    setGridMap((prev) => {
      const existing = prev[key] || { status: null, id: null };
      const next = { ...existing, ...updates };
      if (!next.status && !next.id) {
        const copy = { ...prev };
        delete copy[key];
        return copy;
      }
      return { ...prev, [key]: next };
    });
  };

  const handleCycleStatus = async (studentId, dateStr) => {
    // Admin is read-only: no changes
    if (role !== "teacher") return;
    const cellKey = `${studentId}|${dateStr}`;
    const current = getCell(studentId, dateStr);
    const currentStatus = current.status;

    // Do not change Leave cells from the grid
    if (currentStatus === "Leave") return;

    let nextStatus = null;
    if (!currentStatus) {
      nextStatus = "Present"; // 1st click
    } else if (currentStatus === "Present") {
      nextStatus = "Absent"; // 2nd click
    } else if (currentStatus === "Absent") {
      nextStatus = null; // 3rd click -> default (no record)
    }

    setSaving((prev) => ({ ...prev, [cellKey]: true }));
    setMessage("");

    // Optimistic UI update
    setCell(studentId, dateStr, { status: nextStatus });

    try {
      if (nextStatus === null) {
        // Default state: delete existing record if there is one
        if (current.id) {
          await axios.delete(`${API_BASE}/attendance/${current.id}`, {
            headers: { Authorization: `Bearer ${token}` },
          });
        }
        setCell(studentId, dateStr, { status: null, id: null });
      } else {
        const res = await axios.post(
          `${API_BASE}/attendance/mark`,
          {
            studentId,
            date: dateStr,
            subject,
            status: nextStatus,
            remarks: "",
          },
          { headers: { Authorization: `Bearer ${token}` } }
        );
        const newId = res.data?._id || res.data?.id || current.id || null;
        setCell(studentId, dateStr, { status: nextStatus, id: newId });
      }
    } catch (err) {
      // Roll back UI
      setCell(studentId, dateStr, { status: currentStatus, id: current.id || null });
      setMessage(err.response?.data?.message || "Failed to save. Try again.");
    } finally {
      setSaving((prev) => ({ ...prev, [cellKey]: false }));
    }
  };

  const hasFilters = course && semester && division && subject;

  return (
    <div className="attendance-grid-container">
      <div className="attendance-grid-header">
        <div className="grid-filters">
          <div className="grid-filter-group">
            <label htmlFor="grid-course">Course name</label>
            <select
              id="grid-course"
              value={course}
              onChange={(e) => onCourseChange(e.target.value)}
              className="grid-select"
              disabled={loadingOptions}
            >
              <option value="">{loadingOptions ? "Loading…" : "Select course"}</option>
              {courseOptions.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
          <div className="grid-filter-group">
            <label htmlFor="grid-semester">Semester</label>
            <select
              id="grid-semester"
              value={semester}
              onChange={(e) => onSemesterChange(e.target.value)}
              className="grid-select"
              disabled={!course}
            >
              <option value="">{!course ? "Select course first" : "Select semester"}</option>
              {semestersForCourse.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>
          <div className="grid-filter-group">
            <label htmlFor="grid-division">Division</label>
            <select
              id="grid-division"
              value={division}
              onChange={(e) => {
                setDivision(e.target.value);
                setSubject("");
              }}
              className="grid-select"
              disabled={!semester}
            >
              <option value="">{!semester ? "Select semester first" : "Select division"}</option>
              {divisionsForCourseSemester.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>
          <div className="grid-filter-group">
            <label htmlFor="grid-subject">Subject</label>
            <select
              id="grid-subject"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="grid-select"
              disabled={!semester || !division}
            >
              <option value="">{!division ? "Select division first" : "Select subject"}</option>
              {subjectsForCourseSemester.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>
          <div className="grid-filter-group">
            <label htmlFor="grid-month">Month</label>
            <input
              id="grid-month"
              type="month"
              value={monthYear}
              min={minMonth}
              max={maxMonth}
              onChange={(e) => setMonthYear(clampMonth(e.target.value))}
              className="grid-input"
            />
          </div>
        </div>
      </div>

      {message && <div className="attendance-grid-message">{message}</div>}

      {!hasFilters && (
        <p className="attendance-grid-hint">Select course, semester and subject to load the attendance table.</p>
      )}

      {hasFilters && loading && (
        <p className="attendance-grid-loading">Loading…</p>
      )}

      {hasFilters && !loading && (
        <div className="attendance-grid-wrap">
          <p className="attendance-sheet-title">Monthly Attendance Sheet — {new Date(y, m - 1, 1).toLocaleString("default", { month: "long", year: "numeric" })}</p>
          <div className="attendance-grid-scroll">
            <div className="attendance-grid-scroll-inner">
            <table className="attendance-grid-table">
              <thead>
                <tr>
                  <th className="col-student">Student name</th>
                  {dayDates.map((d, i) => (
                    <th key={i} className="col-day">
                      {d.getDate()}
                      <span className="day-date">{getDateStr(d).slice(5)}</span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {students.length === 0 ? (
                  <tr>
                    <td colSpan={numDays + 1} className="no-students">No students for this course and semester.</td>
                  </tr>
                ) : (
                students.map((student) => {
                  const sid = String(student._id);
                  return (
                  <tr key={sid}>
                    <td className="col-student name">{student.name}</td>
                    {dayDates.map((d, i) => {
                      const dateStr = getDateStr(d);
                      const isEditableDate = d >= minEditableDate && d <= todayMidnight;
                      const cell = getCell(sid, dateStr);
                      const status = cell.status;
                      const isPresent = status === "Present";
                      const isAbsent = status === "Absent";
                      const isLeave = status === "Leave";
                      const cellKey = `${sid}|${dateStr}`;
                      const isSaving = saving[cellKey];
                      const label = isPresent ? "P" : isAbsent ? "A" : "";
                      const statusClass = isPresent ? "present" : isAbsent ? "absent" : "default";
                      return (
                        <td key={i} className="col-day">
                          {isLeave ? (
                            <div className="leave-cell" title="Approved leave">
                              <span className="leave-code">L</span>
                            </div>
                          ) : (
                            <button
                              type="button"
                              className={`attendance-toggle attendance-toggle-${statusClass}`}
                              disabled={isSaving || !isEditableDate}
                              onClick={() => handleCycleStatus(sid, dateStr)}
                              title={
                                !status
                                  ? "Default (click for Present)"
                                  : status === "Present"
                                  ? "Present (click for Absent)"
                                  : "Absent (click for default)"
                              }
                            >
                              {label}
                            </button>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                );
                })
              )}
              </tbody>
            </table>
            </div>
          </div>
          <div className="attendance-grid-legend">
            <span className="legend-item"><span className="box present">✓</span> Present</span>
            <span className="legend-item"><span className="box absent"></span> Absent</span>
            <span className="legend-item"><span className="box leave">L</span> Leave</span>
          </div>
        </div>
      )}
    </div>
  );
}

export default AttendanceGrid;
