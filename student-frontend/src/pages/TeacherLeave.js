import React from "react";
import ApplyTeacherLeave from "../components/ApplyTeacherLeave";
import TeacherLeaveStatus from "../components/TeacherLeaveStatus";
import "./Attendance.css"; // Reuse the CSS

function TeacherLeave() {
  return (
    <div className="attendance-page">
      <div className="student-view">
        <h1>Teacher Leave</h1>
        <section className="attendance-section">
          <ApplyTeacherLeave />
        </section>
        <section className="attendance-section">
          <TeacherLeaveStatus />
        </section>
      </div>
    </div>
  );
}

export default TeacherLeave;