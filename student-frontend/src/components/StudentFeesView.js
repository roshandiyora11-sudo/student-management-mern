import React, { useCallback, useEffect, useState } from "react";
import axios from "axios";
import { jsPDF } from "jspdf";
import "./StudentFeesView.css";

function StudentFeesView() {
  const token = localStorage.getItem("token");
  const API_BASE = process.env.REACT_APP_API_URL || "http://localhost:5000";
  const RAZORPAY_KEY_ID =
    process.env.REACT_APP_RAZORPAY_KEY_ID || "rzp_test_S66eNWEbdZYzjX";

  const [fees, setFees] = useState([]);
  const [totalDue, setTotalDue] = useState(0);
  const [loading, setLoading] = useState(true);

  const [payingRazorpay, setPayingRazorpay] = useState(false);
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const fetchFees = useCallback(async () => {
    try {
      setLoading(true);
      const res = await axios.get(`${API_BASE}/api/fees/me`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      const feesArray = Array.isArray(res.data) ? res.data : res.data.fees || [];
      setFees(feesArray);

      const due = feesArray.reduce(
        (sum, f) => sum + (Number(f.amount || 0) - Number(f.paidAmount || 0)),
        0
      );
      setTotalDue(due);
    } catch (err) {
      // keep UI usable even if fetch fails
      console.error("Fetch fees error", err);
      setMessage("Failed to load fees.");
      setMessageType("error");
    } finally {
      setLoading(false);
    }
  }, [API_BASE, token]);

  useEffect(() => {
    fetchFees();
  }, [fetchFees]);

  const payWithRazorpay = async (fee) => {
    const amount = Number(fee.amount || 0) - Number(fee.paidAmount || 0);
    if (amount <= 0) return;

    setMessage("");
    setMessageType("");
    setSuccessMsg("");
    setPayingRazorpay(true);

    try {
      const res = await axios.post(
        `${API_BASE}/api/razorpay/create-order`,
        { amount, feesId: fee._id },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      const { orderId, amount: amountInPaise, keyId, currency } = res.data;

      const options = {
        key: keyId || RAZORPAY_KEY_ID,
        amount: amountInPaise,
        currency: currency || "INR",
        order_id: orderId,
        name: "Student Corner",
        description: `Fees - ${fee.course} Semester ${fee.semester}`,
        handler: async (response) => {
          try {
            await axios.post(
              `${API_BASE}/api/razorpay/verify`,
              {
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature,
                feesId: fee._id,
                amount,
              },
              { headers: { Authorization: `Bearer ${token}` } }
            );
            setSuccessMsg("✅ Payment successful!");
            await fetchFees();
          } catch (err) {
            setMessage(err.response?.data?.message || "Payment verification failed");
            setMessageType("error");
          } finally {
            setPayingRazorpay(false);
          }
        },
        modal: {
          ondismiss: () => setPayingRazorpay(false),
        },
      };

      const rzp = window.Razorpay ? new window.Razorpay(options) : null;
      if (rzp) {
        rzp.open();
      } else {
        setMessage("Razorpay failed to load. Please refresh the page.");
        setMessageType("error");
        setPayingRazorpay(false);
      }
    } catch (err) {
      console.error(err);
      const data = err.response?.data || {};
      const errorMsg = data.error || data.message || "Unable to start payment";
      setMessage(errorMsg);
      setMessageType("error");
      setPayingRazorpay(false);
    }
  };

  const downloadReceipt = (fee) => {
    const PAGE_WIDTH = 595;
    const PAGE_HEIGHT = 720;

    const makePdf = (logoImg, stampImg, signImg) => {
      const doc = new jsPDF({
        unit: "pt",
        format: [PAGE_WIDTH, PAGE_HEIGHT],
      });

      if (logoImg) doc.addImage(logoImg, "PNG", 40, 20, 55, 55);

      doc.setFont("helvetica", "bold");
      doc.setFontSize(20);
      doc.text("Student Corner", 110, 42);

      doc.setFont("helvetica", "normal");
      doc.setFontSize(10);
      doc.text("Jahangirpura, Surat - 395005", 110, 58);

      doc.setFont("helvetica", "bold");
      doc.setFontSize(16);
      doc.text("Fee Payment Receipt", PAGE_WIDTH - 220, 42);

      const infoY = 100;
      doc.setFillColor(245, 245, 245);
      doc.roundedRect(36, infoY - 25, PAGE_WIDTH - 72, 85, 6, 6, "F");

      doc.setFont("helvetica", "normal");
      doc.setFontSize(11);
      doc.setTextColor(70);
      doc.text(`Transaction ID: ${fee.transactionId || "-"}`, 50, infoY);
      doc.text(
        `Date: ${fee.updatedAt ? new Date(fee.updatedAt).toLocaleString() : "-"}`,
        50,
        infoY + 22
      );
      doc.text(`Payment Method: ${fee.paymentMethod || "Razorpay"}`, 50, infoY + 44);

      const fetchedAmount = Number(fee.paidAmount || 0);
      const collegeFee = fetchedAmount / 2;
      const tuitionFee = fetchedAmount / 2;

      const feeData = [
        { name: "College Fees", amount: collegeFee },
        { name: "Tuition Fee", amount: tuitionFee },
        { name: "Bus Fee", amount: 0 },
        { name: "Library / Lab Fee", amount: 0 },
        { name: "Diary", amount: 0 },
        { name: "Extra Curricular Fee", amount: 0 },
        { name: "I-Card", amount: 0 },
      ];

      const totalAmount = feeData.reduce((s, f) => s + f.amount, 0);

      const tableY = infoY + 110;

      doc.setFont("helvetica", "bold");
      doc.setFontSize(12);
      doc.setTextColor(0);
      doc.text("S.No", 50, tableY);
      doc.text("Fee Head", 100, tableY);
      doc.text("Amount (Rs.)", PAGE_WIDTH - 100, tableY, { align: "right" });

      doc.line(36, tableY + 6, PAGE_WIDTH - 36, tableY + 6);

      doc.setFont("helvetica", "normal");
      doc.setFontSize(11);

      let y = tableY + 28;
      feeData.forEach((item, index) => {
        doc.text(String(index + 1), 50, y);
        doc.text(item.name, 100, y);
        doc.text(item.amount.toFixed(2), PAGE_WIDTH - 100, y, { align: "right" });
        y += 22;
      });

      doc.line(36, y, PAGE_WIDTH - 36, y);

      y += 25;
      doc.setFont("helvetica", "bold");
      doc.text("Total Amount:", PAGE_WIDTH - 250, y);
      doc.text(`Rs. ${totalAmount.toFixed(2)}`, PAGE_WIDTH - 100, y, { align: "right" });

      const footerY = PAGE_HEIGHT - 70;
      doc.setDrawColor(220);
      doc.line(36, footerY - 70, PAGE_WIDTH - 36, footerY - 70);

      if (stampImg) doc.addImage(stampImg, "PNG", 50, footerY - 65, 85, 85);
      if (signImg) doc.addImage(signImg, "PNG", PAGE_WIDTH - 210, footerY - 70, 140, 45);

      doc.setDrawColor(0);
      doc.line(PAGE_WIDTH - 230, footerY - 25, PAGE_WIDTH - 50, footerY - 25);

      doc.setFont("helvetica", "bold");
      doc.setFontSize(10);
      doc.text("Authorized Signature", PAGE_WIDTH - 190, footerY - 8);

      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);
      doc.text(
        "This is a system generated receipt. No physical signature required.",
        40,
        PAGE_HEIGHT - 20
      );

      doc.save(`Fee_Receipt_${fee.transactionId || Date.now()}.pdf`);
    };

    const loadImage = (src) =>
      new Promise((resolve) => {
        const img = new Image();
        img.crossOrigin = "anonymous";
        img.src = src;
        img.onload = () => {
          const canvas = document.createElement("canvas");
          canvas.width = img.width;
          canvas.height = img.height;
          canvas.getContext("2d").drawImage(img, 0, 0);
          resolve(canvas.toDataURL("image/png"));
        };
        img.onerror = () => resolve(null);
      });

    Promise.all([loadImage("/logo.png"), loadImage("/stamp.png"), loadImage("/signature.png")]).then(
      ([logo, stamp, sign]) => makePdf(logo, stamp, sign)
    );
  };

  const unpaidFee = fees.find((f) => Number(f.amount || 0) > Number(f.paidAmount || 0));

  if (loading) return <div className="loading">Loading...</div>;

  return (
    <div className="student-fees-view">
      {successMsg && <div className="success">{successMsg}</div>}
      {message && <div className={`alert alert-${messageType}`}>{message}</div>}

      <div className="amount-due-card">
        <h3>Total Amount Due</h3>
        <h2>₹{totalDue.toLocaleString()}</h2>
        {unpaidFee ? (
          <button
            className="btn-pay"
            onClick={() => payWithRazorpay(unpaidFee)}
            disabled={payingRazorpay}
          >
            {payingRazorpay ? "Opening Razorpay..." : "Pay with Razorpay"}
          </button>
        ) : (
          <div className="paid-status">✅ All fees paid</div>
        )}
      </div>

      {fees.length > 0 && (
        <div className="fees-table">
          <h3>My Fees</h3>
          <table>
            <thead>
              <tr>
                <th>Course</th>
                <th>Semester</th>
                <th>Total</th>
                <th>Paid</th>
                <th>Due</th>
                <th>Status</th>
                <th>Pay</th>
              </tr>
            </thead>
            <tbody>
              {fees.map((fee) => {
                const due = Number(fee.amount || 0) - Number(fee.paidAmount || 0);
                return (
                  <tr key={fee._id}>
                    <td>{fee.course}</td>
                    <td>{fee.semester}</td>
                    <td>₹{fee.amount}</td>
                    <td>₹{fee.paidAmount ?? 0}</td>
                    <td>₹{due}</td>
                    <td className={due === 0 ? "success" : "pending"}>
                      {due === 0 ? "Paid" : "Pending"}
                    </td>
                    <td>
                      {due > 0 ? (
                        <button
                          type="button"
                          className="btn-pay-row"
                          onClick={() => payWithRazorpay(fee)}
                          disabled={payingRazorpay}
                        >
                          Pay (Razorpay)
                        </button>
                      ) : (
                        "—"
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {fees.some((f) => f.status === "Paid") && (
        <div className="payment-history">
          <h3>Payment History</h3>
          <table className="history-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Course</th>
                <th>Semester</th>
                <th>Amount Paid</th>
                <th>Method</th>
                <th>Transaction</th>
                <th>Receipt</th>
              </tr>
            </thead>
            <tbody>
              {fees
                .filter((f) => f.status === "Paid")
                .map((fee) => (
                  <tr key={fee._id}>
                    <td>{new Date(fee.updatedAt).toLocaleDateString()}</td>
                    <td>{fee.course}</td>
                    <td>{fee.semester}</td>
                    <td>₹{fee.paidAmount}</td>
                    <td>{fee.paymentMethod}</td>
                    <td>{fee.transactionId}</td>
                    <td>
                      <button className="btn-receipt" onClick={() => downloadReceipt(fee)}>
                        Download PDF
                      </button>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export default StudentFeesView;

