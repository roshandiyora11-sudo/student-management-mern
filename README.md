# 🎓 Student Management System with Razorpay Integration
![MERN Stack](https://img.shields.io/badge/Stack-MERN-blue)
![License](https://img.shields.io/badge/License-MIT-green)
![Status](https://img.shields.io/badge/Status-Completed-success)

A robust, full-stack Academic Management Portal designed to digitize student records and automate fee collection. This project features a seamless **Razorpay Payment Gateway** and role-based access control for a complete school/college ecosystem.

---

## 🌟 Key Highlights
- 💳 **Payment Gateway:** Secure online fee payments via Razorpay with automated status updates.
- 🔐 **Role-Based Access:** Dedicated dashboards for **Admins**, **Teachers**, and **Students**.
- 📊 **Real-time Tracking:** Live attendance monitoring and grade management.
- 🛡️ **Secure Auth:** Industry-standard JWT authentication and encrypted password storage.
- 📱 **Responsive UI:** Clean, modern interface built with React and Tailwind CSS.

---

## 🛠️ Tech Stack

| Frontend | Backend | Database | Payments |
| :--- | :--- | :--- | :--- |
| React.js | Node.js | MongoDB | Razorpay SDK |
| CSS | Express.js | Mongoose | Node-Crypto |
| Axios | JWT | Atlas | --- |

---

## 📂 Project Structure
```text
├── 📁 client/          # React Frontend & UI Components
├── 📁 server/          # Node.js API & Business Logic
├── 📄 .gitignore       # Critical: Ignores node_modules & .env
└── 📄 README.md        # Documentation



💳 Payment Integration Logic
Request: Student triggers a "Pay Fee" request.

Order: Backend communicates with Razorpay API to generate a unique Order ID.

Checkout: Razorpay's secure modal handles the transaction.

Validation: Backend verifies the razorpay_signature using HMAC SHA256 to ensure data integrity before updating the database.


👤 Author
Roshan

✨ BCA Student | 6th Semester

💻 Full Stack Developer