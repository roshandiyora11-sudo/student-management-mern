import React, { useEffect, useMemo, useState } from "react";
import axios from "axios";
import "./Timetable.css";

export default function Timetable() {
  const role = localStorage.getItem("role");
  const token = localStorage.getItem("token");
  const [subjectsAll, setSubjectsAll] = useState([]);
  const [loadingSubjects, setLoadingSubjects] = useState(true);
  const [teacherAllocations, setTeacherAllocations] = useState([]);
  const [course, setCourse] = useState("");
  const [semester, setSemester] = useState("");
  const [division, setDivision] = useState("A");
  const [grid, setGrid] = useState({});
  const [loadingGrid, setLoadingGrid] = useState(false);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState({ type: "", message: "" });

  const isAdmin = role === "admin";
  const isTeacher = role === "teacher";
  const isStudent = role === "student";

  useEffect(() => {
    if (!token) {
      setLoadingSubjects(false);
      return;
    }

    const fetchData = async () => {
      try {
        if (isAdmin) {
          const res = await axios.get("http://localhost:5000/api/subjects", {
            headers: { Authorization: `Bearer ${token}` },
          });
          setSubjectsAll(Array.isArray(res.data) ? res.data : []);
        }
        if (isTeacher) {
          const me = await axios.get("http://localhost:5000/api/teachers/me", {
            headers: { Authorization: `Bearer ${token}` },
          });
          const assigns = Array.isArray(me.data?.assignments) ? me.data.assignments : [];
          setTeacherAllocations(assigns);
          // Auto-select first allocated course/semester
          if (assigns.length > 0 && !course && !semester) {
            const first = assigns[0];
            if (first.course && first.semester) {
              setCourse(String(first.course));
              setSemester(String(first.semester));
              setDivision(String(first.division || "A"));
            }
          }
        }
        if (isStudent) {
          const me = await axios.get("http://localhost:5000/api/students/me", {
            headers: { Authorization: `Bearer ${token}` },
          });
          const c = String(me.data?.course || "").trim();
          const sem = String(me.data?.semester || "").trim();
          const div = String(me.data?.division || "A").trim() || "A";
          if (c && sem) {
            if (!course) setCourse(c);
            if (!semester) setSemester(sem);
            setDivision(div);
          }
        }
      } catch {
        setSubjectsAll([]);
        setTeacherAllocations([]);
      } finally {
        setLoadingSubjects(false);
      }
    };

    fetchData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, isAdmin, isTeacher]);

  const courses = useMemo(() => {
    const set = new Set();
    if (isAdmin) {
      subjectsAll.forEach((s) => {
        if (s && s.course) set.add(String(s.course));
      });
    } else if (isTeacher) {
      teacherAllocations.forEach((a) => {
        if (a && a.course) set.add(String(a.course));
      });
    } else if (isStudent) {
      if (course) set.add(String(course));
    }
    return Array.from(set).sort();
  }, [subjectsAll, teacherAllocations, isAdmin, isTeacher, isStudent, course]);

  const semestersForCourse = useMemo(() => {
    if (!course) return [];
    const set = new Set();
    if (isAdmin) {
      subjectsAll.forEach((s) => {
        if (s && String(s.course) === String(course) && s.semester) set.add(String(s.semester));
      });
    } else if (isTeacher) {
      teacherAllocations.forEach((a) => {
        if (a && String(a.course) === String(course) && a.semester) set.add(String(a.semester));
      });
    } else if (isStudent) {
      if (semester) set.add(String(semester));
    }
    return Array.from(set).sort();
  }, [subjectsAll, teacherAllocations, course, semester, isAdmin, isTeacher, isStudent]);

  const divisionsForCourseSemester = useMemo(() => {
    if (!course || !semester) return [];
    const set = new Set();
    if (isAdmin) {
      ["A", "B", "C", "D"].forEach((d) => set.add(d));
    } else if (isTeacher) {
      teacherAllocations.forEach((a) => {
        if (
          a &&
          String(a.course) === String(course) &&
          String(a.semester) === String(semester) &&
          a.division
        ) {
          set.add(String(a.division || "A"));
        }
      });
    } else if (isStudent) {
      if (division) set.add(String(division));
    }
    const arr = Array.from(set).filter(Boolean).sort();
    return arr.length ? arr : ["A"];
  }, [teacherAllocations, course, semester, division, isAdmin, isTeacher, isStudent]);

  useEffect(() => {
    if (!course || !semester) return;
    if (!divisionsForCourseSemester.includes(String(division || "A"))) {
      setDivision(divisionsForCourseSemester[0] || "A");
    }
  }, [course, semester, division, divisionsForCourseSemester]);

  const subjectsForCourseSemester = useMemo(() => {
    if (!course || !semester) return [];
    if (!isAdmin) return []; // subjects only needed for admin editing
    const set = new Set();
    subjectsAll.forEach((s) => {
      if (s && String(s.course) === String(course) && String(s.semester) === String(semester) && s.name) {
        set.add(String(s.name));
      }
    });
    return Array.from(set).sort();
  }, [subjectsAll, course, semester, isAdmin]);

  const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  const PERIODS = [1, 2, 3, 4];

  const teacherSubjectsForCurrent = useMemo(() => {
    if (!isTeacher || !course || !semester) return new Set();
    const set = new Set();
    teacherAllocations.forEach((a) => {
      if (
        a &&
        String(a.course) === String(course) &&
        String(a.semester) === String(semester) &&
        String(a.division || "A") === String(division || "A") &&
        Array.isArray(a.subjects)
      ) {
        a.subjects.forEach((s) => {
          const name = String(s || "").trim();
          if (name) set.add(name);
        });
      }
    });
    return set;
  }, [isTeacher, teacherAllocations, course, semester, division]);

  const ensureGridShape = (gridData) => {
    const next = {};
    DAYS.forEach((day) => {
      next[day] = {};
      PERIODS.forEach((p) => {
        next[day][p] = gridData?.[day]?.[p] || "";
      });
    });
    return next;
  };

  const fetchGrid = async (c, s, d) => {
    if (!token || !c || !s) return;
    setLoadingGrid(true);
    setStatus({ type: "", message: "" });
    try {
      const res = await axios.get("http://localhost:5000/api/timetable", {
        params: { course: c, semester: s, division: d || "A" },
        headers: { Authorization: `Bearer ${token}` },
      });
      setGrid(ensureGridShape(res.data?.grid || {}));
    } catch (err) {
      setGrid(ensureGridShape({}));
      const msg = err.response?.status === 400 ? "" : err.response?.data?.message || "";
      if (msg) {
        setStatus({ type: "error", message: msg });
      }
    } finally {
      setLoadingGrid(false);
    }
  };

  useEffect(() => {
    if (!course || !semester) {
      setGrid(ensureGridShape({}));
      return;
    }
    fetchGrid(course, semester, division);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [course, semester, division]);

  const handleChangeCell = (day, period, value) => {
    // Admin can adjust subjects; teachers are read-only
    if (!isAdmin) return;
    setGrid((prev) => {
      const copy = ensureGridShape(prev);
      copy[day][period] = value;
      return { ...copy };
    });
  };

  const handleSave = async () => {
    if (!isAdmin) return;
    if (!course || !semester) {
      setStatus({ type: "error", message: "Select course and semester first." });
      return;
    }
    setSaving(true);
    setStatus({ type: "", message: "" });
    try {
      const entries = [];
      DAYS.forEach((day) => {
        PERIODS.forEach((p) => {
          const subject = String(grid?.[day]?.[p] || "").trim();
          if (subject) {
            entries.push({ day, period: p, subject });
          }
        });
      });
      await axios.put(
        "http://localhost:5000/api/timetable",
        { course, semester, division, entries },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setStatus({ type: "success", message: "Timetable saved successfully." });
    } catch (err) {
      setStatus({
        type: "error",
        message: err.response?.data?.message || "Failed to save timetable.",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="timetable-page">
      <div className="timetable-card">
        <h1>Timetable</h1>
        <p className="timetable-subtitle">
          {isAdmin
            ? "Create and manage timetable per course and semester. 4 periods per day, Sunday is a holiday."
            : "View timetable for your allocated course and semester (4 periods per day, Sunday is a holiday)."}
        </p>

        {status.message && (
          <div className={`timetable-alert ${status.type === "success" ? "success" : "error"}`}>
            {status.message}
          </div>
        )}

        <div className="timetable-filters">
          <div className="timetable-field">
            <label>Course</label>
            <select
              value={course}
              onChange={(e) => {
                setCourse(e.target.value);
                setSemester("");
                setDivision("A");
              }}
              disabled={loadingSubjects || courses.length === 0 || isStudent}
            >
              <option value="">{loadingSubjects ? "Loading…" : "Select course"}</option>
              {courses.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
          <div className="timetable-field">
            <label>Semester</label>
            <select
              value={semester}
              onChange={(e) => {
                setSemester(e.target.value);
                setDivision("A");
              }}
              disabled={!course || isStudent}
            >
              <option value="">{!course ? "Select course first" : "Select semester"}</option>
              {semestersForCourse.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>

          <div className="timetable-field">
            <label>Division</label>
            <select
              value={division}
              onChange={(e) => setDivision(e.target.value)}
              disabled={!course || !semester || isStudent}
            >
              {divisionsForCourseSemester.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>
          {isAdmin && (
            <div className="timetable-actions">
              <button
                type="button"
                className="timetable-btn"
                onClick={handleSave}
                disabled={saving || !course || !semester || !division}
              >
                {saving ? "Saving…" : "Save Timetable"}
              </button>
            </div>
          )}
        </div>

        {(!course || !semester) && (
          <div className="timetable-placeholder">
            Select course and semester to view the timetable.
          </div>
        )}

        {course && semester && (
          <div className="timetable-grid-wrap">
            <div className="timetable-note">Sunday: Holiday (no periods).</div>
            {loadingGrid ? (
              <div className="timetable-placeholder">Loading timetable…</div>
            ) : (
              <table className="timetable-grid">
                <thead>
                  <tr>
                    <th>Day</th>
                    {PERIODS.map((p) => (
                      <th key={p}>Period {p}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {DAYS.map((day) => (
                    <tr key={day}>
                      <td className="timetable-day">{day}</td>
                      {PERIODS.map((p) => {
                        const val = grid?.[day]?.[p] || "";
                        const isOwnSubject = isTeacher && val && teacherSubjectsForCurrent.has(String(val));
                        return (
                          <td key={p}>
                            {isAdmin ? (
                              <select
                                className="timetable-cell-select"
                                value={val}
                                onChange={(e) => handleChangeCell(day, p, e.target.value)}
                              >
                                <option value="">Free</option>
                                {subjectsForCourseSemester.map((subj) => (
                                  <option key={subj} value={subj}>{subj}</option>
                                ))}
                              </select>
                            ) : (
                              <span className={`timetable-cell-text${isOwnSubject ? " timetable-cell-text-own" : ""}`}>
                                {val || "Free"}
                              </span>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

