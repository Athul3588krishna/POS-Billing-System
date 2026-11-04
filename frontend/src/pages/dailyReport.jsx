import React, { useMemo, useState } from "react";
import { Download } from "lucide-react";
import Sidebar from "../components/sidebar";
import { useSettings } from "../context/SettingsContext";
import { exportToCsv, formatMoney, getTodayKey, isActiveInvoice, normalizeInvoice, summarizeInvoices, toDateKey } from "../utils/reports";
import "./dashboard.css";

const DailyReport = ({ invoices = [] }) => {
  const { settings } = useSettings();
  const [selectedDate, setSelectedDate] = useState(getTodayKey());

  const dailyInvoices = useMemo(() => {
    return invoices
      .filter(isActiveInvoice)
      .map(normalizeInvoice)
      .filter((invoice) => toDateKey(invoice.date) === selectedDate);
  }, [invoices, selectedDate]);
  const summary = summarizeInvoices(dailyInvoices);
  const taxLabel = settings?.taxLabel || "VAT";

  return (
    <div className="page-layout">
      <Sidebar />
      <div className="page-main">
        <div className="page-header">
          <div>
            <h2 className="page-title">Daily Report</h2>
            <p className="page-subtitle">All active invoices issued on the selected date</p>
          </div>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
            <input type="date" value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              style={{ padding: "9px 14px", border: "1.5px solid #e2e8f0",
                borderRadius: "8px", fontSize: 13, fontFamily: "DM Sans,sans-serif",
                outline: "none" }} />
            <button
              className="btn-secondary"
              disabled={dailyInvoices.length === 0}
              onClick={() =>
                exportToCsv(
                  `daily-report-${selectedDate}.csv`,
                  ["Invoice No", "Customer", "Subtotal", taxLabel, "Grand Total", "Payment"],
                  dailyInvoices.map((inv) => [
                    inv.invNo,
                    inv.customer,
                    inv.total.toFixed(2),
                    inv.vat.toFixed(2),
                    inv.grand.toFixed(2),
                    inv.payment
                  ])
                )
              }
            >
              <Download size={15} /> Export CSV
            </button>
          </div>
        </div>

        <div className="stats-grid" style={{ marginBottom: 16 }}>
          <div className="stat-card">
            <div className="stat-icon" style={{ background: "#eff6ff", color: "#2563eb" }}>#</div>
            <div><div className="stat-value">{summary.invoices}</div><div className="stat-label">Invoices</div></div>
          </div>
          <div className="stat-card">
            <div className="stat-icon" style={{ background: "#f0fff6", color: "#2a7d4f" }}>{settings?.currencySymbol || "AED"}</div>
            <div><div className="stat-value">{formatMoney(summary.grand, settings)}</div><div className="stat-label">Total Revenue</div></div>
          </div>
          <div className="stat-card">
            <div className="stat-icon" style={{ background: "#fff8ed", color: "#d4820a" }}>%</div>
            <div><div className="stat-value">{formatMoney(summary.vat, settings)}</div><div className="stat-label">{taxLabel} Collected</div></div>
          </div>
        </div>

        <div className="card">
          <div className="table-scroll">
            <table className="products-table">
              <thead>
                <tr>
                  <th>Inv. No</th><th>Customer</th><th>Subtotal</th>
                  <th>{taxLabel}</th><th>Grand Total</th><th>Payment</th>
                </tr>
              </thead>
              <tbody>
                {dailyInvoices.map((invoice) => (
                  <tr key={invoice.id}>
                    <td style={{ fontWeight: 600, color: "#2563eb" }}>{invoice.invNo}</td>
                    <td>{invoice.customer}</td>
                    <td>{formatMoney(invoice.total, settings)}</td>
                    <td>{formatMoney(invoice.vat, settings)}</td>
                    <td style={{ fontWeight: 700 }}>{formatMoney(invoice.grand, settings)}</td>
                    <td>
                      <span style={{
                        background: invoice.payment === "Cash" ? "#f0fff6" : "#f0f4ff",
                        color: invoice.payment === "Cash" ? "#2a7d4f" : "#3a5fd9",
                        padding: "3px 10px", borderRadius: 20, fontSize: 12, fontWeight: 600
                      }}>{invoice.payment}</span>
                    </td>
                  </tr>
                ))}
                {dailyInvoices.length === 0 && (
                  <tr>
                    <td colSpan={6} style={{ textAlign: "center", color: "#999", padding: 18 }}>
                      No active invoices found for this date.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};

export default DailyReport;
