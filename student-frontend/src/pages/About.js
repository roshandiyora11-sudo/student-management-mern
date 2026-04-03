import React from "react";
import "./About.css";

function About() {
  return (
    <div className="about-page">
      <h1>About School & College</h1>
      <p className="page-subtitle">Student Management System</p>
      <div className="about-card">
        <p>This Student Management System is designed for schools and colleges to manage students, attendance, fees, subjects, and results efficiently.</p>
        <p>Built with React, Node.js, and MongoDB — you can add, edit, delete, and view student details with ease. Teachers can manage attendance, fees, subjects, and marks while students can view their profile, fees, attendance, and results.</p>
      </div>
    </div>
  );
}

export default About;

