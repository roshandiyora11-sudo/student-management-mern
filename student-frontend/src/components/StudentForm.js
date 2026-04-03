
import React, { useState } from "react";
import { FaUser, FaGraduationCap } from "react-icons/fa";
import "./StudentForm.css";

function StudentForm({ form, setForm, handleSubmit, editingId, handleCancelEdit }) {
  const [errors, setErrors] = useState({});

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm({ ...form, [name]: value });
  };

  const handleFormSubmit = (e) => {
    e.preventDefault();

    // Basic front-end validation
    const name = String(form.name || "").trim();
    const email = String(form.email || "").trim();
    const phone = String(form.phone || "").trim();
    const address = String(form.address || "").trim();
    const newErrors = {};

    // Full name: only letters and spaces, no numbers/symbols/emojis
    const nameRegex = /^[A-Za-z ]+$/;
    if (!name || !nameRegex.test(name)) {
      newErrors.name =
        "Full Name must contain only letters and spaces (no numbers, symbols, or emojis).";
    }

    // Email: required, must end with @gmail.com
    const gmailRegex = /^[a-zA-Z0-9._%+-]+@gmail\.com$/i;
    if (!email) {
      newErrors.email = "Email is required.";
    } else if (!gmailRegex.test(email)) {
      newErrors.email = "Email must be a valid Gmail address (e.g. name@gmail.com).";
    }

    // Phone: exactly 10 digits
    const phoneRegex = /^\d{10}$/;
    if (!phoneRegex.test(phone)) {
      newErrors.phone = "Phone number must be exactly 10 digits.";
    }

    // Address: at least 10 allowed characters (letters, numbers, spaces), no symbols/emojis
    const addressRegex = /^[A-Za-z0-9 ]+$/;
    if (!address || address.length < 10 || !addressRegex.test(address)) {
      newErrors.address =
        "Address must be at least 10 characters, using only letters, numbers, and spaces (no symbols or emojis).";
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    setErrors({});
    handleSubmit(e);
  };

  return (
    <div className="form-container">
      <div className="form-header">
        <h2>{editingId ? "Edit Student" : "Add New Student"}</h2>
      </div>

      <form onSubmit={handleFormSubmit} className="student-form">
        <div className="form-grid">
          
          <div className="form-section">
            <h3><FaUser /> Personal Information</h3>
            <div className="input-group">
              <label>Full Name</label>
              <input
                name="name"
                value={form.name}
                onChange={handleChange}
                className={errors.name ? "error" : ""}
              />
              {errors.name && <div className="error-message">{errors.name}</div>}
            </div>
            <div className="input-group input-group-email">
              <label htmlFor="student-form-email">Email</label>
              <input
                id="student-form-email"
                name="email"
                type="email"
                value={form.email || ""}
                onChange={handleChange}
                placeholder="name@gmail.com"
                className={errors.email ? "error" : ""}
                autoComplete="email"
                aria-invalid={!!errors.email}
                aria-describedby={errors.email ? "student-form-email-error" : undefined}
              />
              {errors.email && <div id="student-form-email-error" className="error-message" role="alert">{errors.email}</div>}
            </div>
            <div className="input-group">
              <label>Phone</label>
              <input
                name="phone"
                value={form.phone}
                onChange={(e) => handleChange({ target: { name: "phone", value: e.target.value.replace(/\D/g, "") } })}
                maxLength={10}
                className={errors.phone ? "error" : ""}
              />
              {errors.phone && <div className="error-message">{errors.phone}</div>}
            </div>
            <div className="input-group">
              <label>Date of Birth</label>
              <input
                type="date"
                name="dob"
                value={form.dob}
                onChange={handleChange}
                min="1980-01-01"
                max="2010-12-31"
              />
            </div>
            <div className="input-group">
              <label>Address</label>
              <textarea
                name="address"
                value={form.address}
                onChange={handleChange}
                className={errors.address ? "error" : ""}
              ></textarea>
              {errors.address && <div className="error-message">{errors.address}</div>}
            </div>
          </div>

         
          <div className="form-section">
            <h3><FaGraduationCap /> Academic Information</h3>
            <div className="input-group">
              <label>Course</label>
              <select name="course" value={form.course} onChange={handleChange}>
                <option value="">Select</option>
                <option value="BBA">BBA</option>
                <option value="BCA">BCA</option>
                <option value="BCOM">BCOM</option>
                <option value="B.ED">B.ED</option>
              </select>
            </div>
            <div className="input-group">
              <label>Semester</label>
              <select name="semester" value={form.semester} onChange={handleChange}>
                <option value="">Select</option>
                <option value="SEM-1">SEM-1</option>
                <option value="SEM-2">SEM-2</option>
                <option value="SEM-3">SEM-3</option>
                <option value="SEM-4">SEM-4</option>
                <option value="SEM-5">SEM-5</option>
                <option value="SEM-6">SEM-6</option>
              </select>
            </div>
            <div className="input-group">
              <label>Division</label>
              <select name="division" value={form.division} onChange={handleChange}>
                <option value="">Select</option>
                <option value="A">A</option>
                <option value="B">B</option>
                <option value="C">C</option>
                <option value="D">D</option>
              </select>
            </div>
            {!editingId && (
              <div className="input-group">
                <label>Password</label>
                <input type="password" name="password" value={form.password} onChange={handleChange} />
              </div>
            )}
          </div>
        </div>

        <div className="form-buttons">
          <button type="submit" className="submit-btn">{editingId ? "Update Student" : "Add Student"}</button>
          {editingId && <button type="button" className="cancel-btn" onClick={handleCancelEdit}>Cancel</button>}
        </div>
      </form>
    </div>
  );
}

export default StudentForm;






