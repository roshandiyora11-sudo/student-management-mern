import React from "react";
import FeesForm from "../components/FeesForm";
import StudentFeesView from "../components/StudentFeesView";
import FeesManagement from "../components/FeesManagement";
import "./Fees.css";

function Fees() {
  const userRole = localStorage.getItem("role");
  const isAdmin = userRole === "admin";
  const isStudent = userRole === "student";

  return (
    <div className="fees-page">
      <div className="fees-header">
        <h1>{isAdmin ? "Fees Management" : "Fees"}</h1>
        <p>
          {isAdmin
            ? "Create and manage student fees, record payments, and track collection status"
            : isStudent
            ? "View your fee records and payment status"
            : "You do not have access to fees management."}
        </p>
      </div>

      <div className="fees-content">
        {isAdmin ? (
          <>
            {/* Admin View */}
            <div className="fees-section">
              <div className="section-title">
                <h2>Create New Fee</h2>
              </div>
              <FeesForm />
            </div>

            <div className="fees-section">
              <div className="section-title">
                <h2>Manage Fees & Payments</h2>
              </div>
              <FeesManagement />
            </div>
          </>
        ) : isStudent ? (
          <>
            {/* Student View */}
            <div className="fees-section">
              <div className="section-title">
                <h2>My Fees</h2>
              </div>
              <StudentFeesView />
            </div>
          </>
        ) : (
          <div className="fees-section">
            <p>Only admins and students can view fees.</p>
          </div>
        )}
      </div>
    </div>
  );
}

export default Fees;
