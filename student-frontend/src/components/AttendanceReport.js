import React, { useState, useEffect } from "react";
import axios from "axios";
import "./AttendanceReport.css";

function getCurrentYearBounds() {
  const now = new Date();
  const year = now.getFullYear();
  const minDate = `${year}-01-01`;
  const maxDate = `${year}-12-31`;
  return { minDate, maxDate, year };
}

function clampToCurrentYear(value) {
  const { minDate, maxDate } = getCurrentYearBounds();
  if (!value) return "";
  if (value < minDate) return minDate;
  if (value > maxDate) return maxDate;
  return value;
}

function AttendanceReport() {
  const { minDate, maxDate } = getCurrentYearBounds();
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [students, setStudents] = useState([]);
  const [courses, setCourses] = useState([]);
  const [divisions, setDivisions] = useState([]);
  const [semesters, setSemesters] = useState([]);
  const [searchName, setSearchName] = useState("");

  const [filters, setFilters] = useState(() => {
    const today = new Date();
    const yearStart = `${today.getFullYear()}-01-01`;
    const todayStr = today.toISOString().split("T")[0];
    return {
      startDate: clampToCurrentYear(yearStart),
      endDate: clampToCurrentYear(todayStr),
      course: "",
      semester: "",
      division: "",
    };
  });

  const token = localStorage.getItem("token");

  // Fetch students and extract unique courses/divisions
  useEffect(() => {
    const fetchStudents = async () => {
      try {
        const res = await axios.get("http://localhost:5000/api/students", {
          headers: { Authorization: `Bearer ${token}` },
        });
        setStudents(res.data);

        // Extract unique courses
        const uniqueCourses = [
          ...new Set(res.data.map((s) => s.course).filter(Boolean)),
        ];
        setCourses(uniqueCourses);
      } catch (err) {
        console.error("Error fetching students:", err);
      }
    };

    fetchStudents();
  }, [token, filters.course]);

  // Update semesters and divisions when course/semester changes
  useEffect(() => {
    if (filters.course) {
      const uniqueSemesters = [
        ...new Set(
          students
            .filter((s) => s.course === filters.course)
            .map((s) => s.semester)
            .filter(Boolean)
        ),
      ];
      setSemesters(uniqueSemesters);

      const uniqueDivisions = [
        ...new Set(
          students
            .filter((s) =>
              s.course === filters.course &&
              (!filters.semester || s.semester === filters.semester)
            )
            .map((s) => s.division)
            .filter(Boolean)
        ),
      ];
      setDivisions(uniqueDivisions);
    } else {
      setSemesters([]);
      setDivisions([]);
    }
  }, [filters.course, filters.semester, students]);

  // Generate attendance report
  const generateReport = async () => {
    try {
      setLoading(true);
      setError("");

      if (!filters.startDate || !filters.endDate) {
        setError("Please select both start and end dates");
        setLoading(false);
        return;
      }

      if (new Date(filters.startDate) > new Date(filters.endDate)) {
        setError("Start date must be before end date");
        setLoading(false);
        return;
      }

      // Get attendance records
      const res = await axios.get("http://localhost:5000/api/attendance/report", {
        headers: { Authorization: `Bearer ${token}` },
      });

      let filteredRecords = res.data;

      // Filter by date range (accounting for timezone)
      const startDate = new Date(filters.startDate);
      const endDate = new Date(filters.endDate);
      // Set end date to end of day
      endDate.setHours(23, 59, 59, 999);

      filteredRecords = filteredRecords.filter((record) => {
        const recordDate = new Date(record.date);
        return recordDate >= startDate && recordDate <= endDate;
      });

      // Filter by course, semester and division
      filteredRecords = filteredRecords.filter((record) => {
        const student = record.studentId;
        if (filters.course && student?.course !== filters.course) return false;
        if (filters.semester && student?.semester !== filters.semester) return false;
        if (filters.division && student?.division !== filters.division) return false;
        if (searchName) {
          const name = (student?.name || "").toLowerCase();
          const q = searchName.trim().toLowerCase();
          if (!name.includes(q)) return false;
        }
        return true;
      });

      // Group by student and generate summary
      const reportData = {};
      filteredRecords.forEach((record) => {
        const studentId = record.studentId?._id;
        const studentName = record.studentId?.name;
        const studentEmail = record.studentId?.email;
        const course = record.studentId?.course;
        const division = record.studentId?.division;
        const semester = record.studentId?.semester;

        if (!reportData[studentId]) {
          reportData[studentId] = {
            studentId,
            name: studentName,
            email: studentEmail,
            course,
            division,
            semester,
            total: 0,
            present: 0,
            absent: 0,
            leave: 0,
            percentage: 0,
            records: [],
          };
        }

        reportData[studentId].total++;
        if (record.status === "Present") reportData[studentId].present++;
        else if (record.status === "Absent") reportData[studentId].absent++;
        else if (record.status === "Leave") reportData[studentId].leave++;

        reportData[studentId].records.push(record);
      });

      // Calculate percentages
      Object.values(reportData).forEach((student) => {
        student.percentage =
          student.total > 0
            ? ((student.present / student.total) * 100).toFixed(2)
            : 0;
      });

      // Sort students by Course → Semester → Division → Name
      const sortedReports = Object.values(reportData).sort((a, b) => {
        const courseA = (a.course || "").localeCompare(b.course || "");
        if (courseA !== 0) return courseA;

        const semA = (a.semester || "").localeCompare(b.semester || "");
        if (semA !== 0) return semA;

        const divA = (a.division || "").localeCompare(b.division || "");
        if (divA !== 0) return divA;

        return (a.name || "").localeCompare(b.name || "");
      });

      setReports(sortedReports);
    } catch (err) {
      console.error("Error generating report:", err);
      setError(
        err.response?.data?.message ||
          err.response?.data?.error ||
          "Failed to generate report"
      );
    } finally {
      setLoading(false);
    }
  };

  // Download as CSV
  const downloadCSV = () => {
    if (reports.length === 0) {
      setError("No data to download. Generate a report first.");
      return;
    }

    let csvContent = "data:text/csv;charset=utf-8,";
    csvContent +=
      "Student Name,Email,Course,Division,Semester,Total Classes,Present,Absent,Leave,Attendance %\n";

    reports.forEach((student) => {
      csvContent += `"${student.name}","${student.email}","${student.course}","${student.division}","${student.semester}",${student.total},${student.present},${student.absent},${student.leave},${student.percentage}%\n`;
    });

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute(
      "download",
      `attendance_report_${filters.startDate}_to_${filters.endDate}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleFilterChange = (e) => {
    const { name, value } = e.target;
    const nextValue =
      name === "startDate" || name === "endDate"
        ? clampToCurrentYear(value)
        : value;
    setFilters((prev) => ({
      ...prev,
      [name]: nextValue,
    }));
  };

  const renderReportRows = () => {
    const rows = [];
    let lastCourse = "";
    let lastSemester = "";
    let lastDivision = "";

    reports.forEach((student) => {
      const course = student.course || "Unknown Course";
      const semester = student.semester || "Unknown Semester";
      const division = student.division || "Unknown Division";

      if (course !== lastCourse) {
        rows.push(
          <tr className="group-row course-row" key={`course-${course}`}>
            <td colSpan={10}>Course: {course}</td>
          </tr>
        );
        lastCourse = course;
        lastSemester = "";
        lastDivision = "";
      }

      if (semester !== lastSemester) {
        rows.push(
          <tr
            className="group-row semester-row"
            key={`course-${course}-sem-${semester}`}
          >
            <td colSpan={10}>Semester: {semester}</td>
          </tr>
        );
        lastSemester = semester;
        lastDivision = "";
      }

      if (division !== lastDivision) {
        rows.push(
          <tr
            className="group-row division-row"
            key={`course-${course}-sem-${semester}-div-${division}`}
          >
            <td colSpan={10}>Division: {division}</td>
          </tr>
        );
        lastDivision = division;
      }

      rows.push(
        <tr
          key={student.studentId}
          className={
            student.percentage >= 75 ? "high-attendance" : "low-attendance"
          }
        >
          <td className="student-name">{student.name}</td>
          <td>{student.email}</td>
          <td>{student.course}</td>
          <td>{student.division}</td>
          <td>{student.semester}</td>
          <td className="total">{student.total}</td>
          <td className="present">{student.present}</td>
          <td className="absent">{student.absent}</td>
          <td className="leave">{student.leave}</td>
          <td className="percentage">
            <span
              className={
                student.percentage >= 75 ? "badge-high" : "badge-low"
              }
            >
              {student.percentage}%
            </span>
          </td>
        </tr>
      );
    });

    return rows;
  };

  return (
    <div className="attendance-report-container">
      <h2>Attendance Report & Export</h2>

      {error && <div className="error-message">{error}</div>}

      {/* Filter Section */}
      <div className="report-filter-section">
        <div className="filter-row">
          <div className="filter-group full-width">
            <label htmlFor="searchName">Search by Student Name:</label>
            <input
              type="text"
              id="searchName"
              placeholder="Type a name and click Generate Report"
              value={searchName}
              onChange={(e) => setSearchName(e.target.value)}
            />
          </div>
        </div>

        <div className="filter-row">
          <div className="filter-group">
            <label htmlFor="startDate">From Date:</label>
            <input
              type="date"
              id="startDate"
              name="startDate"
              value={filters.startDate}
              onChange={handleFilterChange}
              min={minDate}
              max={maxDate}
            />
          </div>

          <div className="filter-group">
            <label htmlFor="endDate">To Date:</label>
            <input
              type="date"
              id="endDate"
              name="endDate"
              value={filters.endDate}
              onChange={handleFilterChange}
              min={minDate}
              max={maxDate}
            />
          </div>

          <div className="filter-group">
            <label htmlFor="course">Course:</label>
            <select
              id="course"
              name="course"
              value={filters.course}
              onChange={handleFilterChange}
            >
              <option value="">All Courses</option>
              {courses.map((course) => (
                <option key={course} value={course}>
                  {course}
                </option>
              ))}
            </select>
          </div>

          <div className="filter-group">
            <label htmlFor="semester">Semester:</label>
            <select
              id="semester"
              name="semester"
              value={filters.semester}
              onChange={handleFilterChange}
              disabled={!filters.course}
            >
              <option value="">All Semesters</option>
              {semesters.map((sem) => (
                <option key={sem} value={sem}>
                  {sem}
                </option>
              ))}
            </select>
          </div>

          <div className="filter-group">
            <label htmlFor="division">Division:</label>
            <select
              id="division"
              name="division"
              value={filters.division}
              onChange={handleFilterChange}
              disabled={!filters.course}
            >
              <option value="">All Divisions</option>
              {divisions.map((division) => (
                <option key={division} value={division}>
                  {division}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="button-group">
          <button
            className="btn-generate"
            onClick={generateReport}
            disabled={loading}
          >
            {loading ? "Generating..." : "Generate Report"}
          </button>
          <button
            className="btn-download"
            onClick={downloadCSV}
            disabled={reports.length === 0}
          >
            📥 Download CSV
          </button>
        </div>
      </div>

      {/* Report Table */}
      {reports.length > 0 ? (
        <div className="report-wrapper">
          <div className="report-summary">
            <div className="summary-stat">
              <span className="label">Total Students:</span>
              <span className="value">{reports.length}</span>
            </div>
            <div className="summary-stat">
              <span className="label">Date Range:</span>
              <span className="value">
                {new Date(filters.startDate).toLocaleDateString()} to{" "}
                {new Date(filters.endDate).toLocaleDateString()}
              </span>
            </div>
            {filters.course && (
              <div className="summary-stat">
                <span className="label">Course:</span>
                <span className="value">{filters.course}</span>
              </div>
            )}
            {filters.semester && (
              <div className="summary-stat">
                <span className="label">Semester:</span>
                <span className="value">{filters.semester}</span>
              </div>
            )}
            {filters.division && (
              <div className="summary-stat">
                <span className="label">Division:</span>
                <span className="value">{filters.division}</span>
              </div>
            )}
          </div>

          <div className="report-table-wrapper">
            <table className="report-table">
              <thead>
                <tr>
                  <th>Student Name</th>
                  <th>Email</th>
                  <th>Course</th>
                  <th>Division</th>
                  <th>Semester</th>
                  <th>Total</th>
                  <th className="present">Present</th>
                  <th className="absent">Absent</th>
                  <th className="leave">Leave</th>
                  <th className="percentage">Attendance %</th>
                </tr>
              </thead>
              <tbody>
                {renderReportRows()}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="no-report">
          <p>Click "Generate Report" to see attendance data</p>
        </div>
      )}
    </div>
  );
}

export default AttendanceReport;
