import React, { useMemo, useState, useEffect } from "react";
import axios from "axios";
import "./AttendanceForm.css";

function AttendanceForm() {
  const [students, setStudents] = useState([]);
  const [allocations, setAllocations] = useState([]);
  const [course, setCourse] = useState("");
  const [semester, setSemester] = useState("");
  const [division, setDivision] = useState("");
  const [formData, setFormData] = useState({
    studentId: "",
    date: new Date().toISOString().split("T")[0],
    subject: "",
    status: "Present",
    remarks: "",
  });
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const token = localStorage.getItem("token");

  // Fetch students + teacher allocations
  useEffect(() => {
    const fetchData = async () => {
      try {
        if (!token) {
          setMessage("No authentication token found. Please login again.");
          return;
        }

        const res = await axios.get("http://localhost:5000/api/students", {
          headers: { Authorization: `Bearer ${token}` },
        });
        setStudents(res.data);

        const me = await axios.get("http://localhost:5000/api/teachers/me", {
          headers: { Authorization: `Bearer ${token}` },
        });
        setAllocations(Array.isArray(me.data?.assignments) ? me.data.assignments : []);
      } catch (error) {
        console.error("Error fetching students:", error);
        setMessage(error.response?.data?.message || error.response?.data?.error || "Failed to fetch students");
      }
    };
    fetchData();
  }, [token]);

  const courseOptions = useMemo(() => {
    const set = new Set();
    allocations.forEach((a) => a?.course && set.add(String(a.course)));
    return Array.from(set).sort();
  }, [allocations]);

  const semesterOptions = useMemo(() => {
    if (!course) return [];
    const set = new Set();
    allocations.forEach((a) => {
      if (String(a?.course || "") === String(course) && a?.semester) set.add(String(a.semester));
    });
    return Array.from(set).sort();
  }, [allocations, course]);

  const divisionOptions = useMemo(() => {
    if (!course || !semester) return [];
    const set = new Set();
    allocations.forEach((a) => {
      if (
        String(a?.course || "") === String(course) &&
        String(a?.semester || "") === String(semester) &&
        a?.division
      ) {
        set.add(String(a.division || "A").toUpperCase());
      }
    });
    const arr = Array.from(set).sort();
    return arr.length ? arr : ["A"];
  }, [allocations, course, semester]);

  const subjectOptions = useMemo(() => {
    if (!course || !semester || !division) return [];
    const subs = allocations
      .filter(
        (a) =>
          String(a?.course || "") === String(course) &&
          String(a?.semester || "") === String(semester) &&
          String(a?.division || "A").toUpperCase() === String(division).toUpperCase()
      )
      .flatMap((a) => (Array.isArray(a?.subjects) ? a.subjects : []))
      .map((s) => String(s || "").trim())
      .filter(Boolean);
    return Array.from(new Set(subs)).sort();
  }, [allocations, course, semester, division]);

  const filteredStudents = useMemo(() => {
    if (!course || !semester || !division) return [];
    return (students || []).filter(
      (s) =>
        String(s?.course || "") === String(course) &&
        String(s?.semester || "") === String(semester) &&
        String(s?.division || "").toUpperCase() === String(division).toUpperCase()
    );
  }, [students, course, semester, division]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setMessage("");

    try {
      if (!course || !semester || !division) {
        setMessage("❌ Please select course, semester and division");
        setLoading(false);
        return;
      }
      if (!formData.subject) {
        setMessage("❌ Please select a subject");
        setLoading(false);
        return;
      }
      if (!formData.studentId) {
        setMessage("❌ Please select a student");
        setLoading(false);
        return;
      }

      if (!token) {
        setMessage("❌ Authentication token missing. Please login again.");
        setLoading(false);
        return;
      }

      console.log("Sending attendance data:", formData);
      console.log("Token:", token);

      const response = await axios.post(
        "http://localhost:5000/api/attendance/mark",
        formData,
        {
          headers: { 
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json"
          },
        }
      );

      console.log("Attendance marked successfully:", response.data);
      setMessage("✅ Attendance marked successfully!");
      setFormData({
        studentId: "",
        date: new Date().toISOString().split("T")[0],
        subject: "",
        status: "Present",
        remarks: "",
      });

      setTimeout(() => setMessage(""), 3000);
    } catch (error) {
      console.error("Error marking attendance:", error);
      console.error("Error response data:", error.response?.data);
      console.error("Error response status:", error.response?.status);
      console.error("Error message:", error.message);
      
      const errorMsg = error.response?.data?.message || error.response?.data?.error || error.message || "Failed to mark attendance. Please try again.";
      setMessage(`❌ ${errorMsg}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="attendance-form-container">
      <h2>Mark Student Attendance</h2>

      {message && <div className="message">{message}</div>}

      <form onSubmit={handleSubmit} className="attendance-form">
        <div className="form-group">
          <label>Course</label>
          <select
            value={course}
            onChange={(e) => {
              setCourse(e.target.value);
              setSemester("");
              setDivision("");
              setFormData((p) => ({ ...p, studentId: "", subject: "" }));
            }}
            required
          >
            <option value="">Select course</option>
            {courseOptions.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <div className="form-group">
          <label>Semester</label>
          <select
            value={semester}
            onChange={(e) => {
              setSemester(e.target.value);
              setDivision("");
              setFormData((p) => ({ ...p, studentId: "", subject: "" }));
            }}
            disabled={!course}
            required
          >
            <option value="">{!course ? "Select course first" : "Select semester"}</option>
            {semesterOptions.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        <div className="form-group">
          <label>Division</label>
          <select
            value={division}
            onChange={(e) => {
              setDivision(e.target.value);
              setFormData((p) => ({ ...p, studentId: "", subject: "" }));
            }}
            disabled={!semester}
            required
          >
            <option value="">{!semester ? "Select semester first" : "Select division"}</option>
            {divisionOptions.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </div>

        <div className="form-group">
          <label htmlFor="subject">Subject</label>
          <select
            id="subject"
            name="subject"
            value={formData.subject}
            onChange={handleChange}
            disabled={!division}
            required
          >
            <option value="">{!division ? "Select division first" : "Select subject"}</option>
            {subjectOptions.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        <div className="form-group">
          <label htmlFor="studentId">Student Name</label>
          <select
            id="studentId"
            name="studentId"
            value={formData.studentId}
            onChange={handleChange}
            required
            disabled={!division}
          >
            <option value="">Select a student</option>
            {filteredStudents.map((student) => (
              <option key={student._id} value={student._id}>
                {student.name} - {student.email}
              </option>
            ))}
          </select>
        </div>

        <div className="form-group">
          <label htmlFor="date">Date</label>
          <input
            type="date"
            id="date"
            name="date"
            value={formData.date}
            onChange={handleChange}
            required
          />
        </div>

        <div className="form-group">
          <label htmlFor="status">Status</label>
          <select
            id="status"
            name="status"
            value={formData.status}
            onChange={handleChange}
          >
            <option value="Present">Present</option>
            <option value="Absent">Absent</option>
            <option value="Leave">Leave</option>
          </select>
        </div>

        <div className="form-group">
          <label htmlFor="remarks">Remarks (Optional)</label>
          <textarea
            id="remarks"
            name="remarks"
            value={formData.remarks}
            onChange={handleChange}
            placeholder="Add any remarks"
            rows="3"
          />
        </div>

        <button type="submit" disabled={loading}>
          {loading ? "Marking..." : "Mark Attendance"}
        </button>
      </form>
    </div>
  );
}

export default AttendanceForm;
