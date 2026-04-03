import React, { useState, useEffect, useCallback } from "react";
import axios from "axios";
import StudentForm from "../components/StudentForm";
import "./Students.css";


function Students() {
  const [, setStudents] = useState([]);
  const [editingId, setEditingId] = useState(null);
  const [status, setStatus] = useState({ type: "", message: "" });
  const [form, setForm] = useState({
    name: "",
    dob: "",
    email: "",
    course: "",
    password: "",
    phone: "",
    address: "",
    semester: "",
    division: "",
    exams: [], // exams structure used by StudentForm
  });

  const token = localStorage.getItem("token");

  // Fetch all students
  const fetchStudents = useCallback(async () => {
    try {
      const res = await axios.get("http://localhost:5000/api/students", {
        headers: { Authorization: `Bearer ${token}` },
      });
      setStudents(res.data);
    } catch (err) {
      console.error(err);
    }
  }, [token]);

  useEffect(() => {
    fetchStudents();
  }, [fetchStudents]);

  // Add / Update
  const handleSubmit = async (e) => {
    e.preventDefault();
    setStatus({ type: "", message: "" });
    try {
      if (editingId) {
        await axios.put(`http://localhost:5000/api/students/${editingId}`, form, {
          headers: { Authorization: `Bearer ${token}` },
        });
      } else {
        await axios.post("http://localhost:5000/api/students", form, {
          headers: { Authorization: `Bearer ${token}` },
        });
      }
      setForm({
        name: "",
        dob: "",
        email: "",
        course: "",
        password: "",
        phone: "",
        address: "",
        semester: "",
        division: "",
        exams: [],
      });
      setEditingId(null);
      fetchStudents();
      setStatus({ type: "success", message: editingId ? "Student updated successfully." : "Student added successfully." });
    } catch (err) {
      console.error(err);
      const msg =
        err.response?.data?.message ||
        err.response?.data?.error ||
        "Failed to save student. Please check the details and try again.";
      setStatus({ type: "error", message: msg });
    }
  };

  const handleCancelEdit = () => {
    setForm({
      name: "",
      dob: "",
      email: "",
      course: "",
      password: "",
      phone: "",
      address: "",
      semester: "",
      division: "",
      exams: [],
    });
    setEditingId(null);
  };

  return (
    <div className="students-container">
      
      {status.message && (
        <p
          style={{
            textAlign: "center",
            marginBottom: "1rem",
            color: status.type === "success" ? "green" : "red",
            fontWeight: 500,
          }}
        >
          {status.message}
        </p>
      )}
      <StudentForm
        form={form}
        setForm={setForm}
        handleSubmit={handleSubmit}
        editingId={editingId}
        handleCancelEdit={handleCancelEdit}
      />
    </div>
  );
}

export default Students;


