import React, { useState, useMemo } from "react";
import { Eye, Printer, Search, ShieldAlert, X, Download } from "lucide-react";
import Sidebar from "../components/sidebar";
import PrintableInvoice from "../components/PrintableInvoice";
import { readSession } from "../api/client";
import { useSettings } from "../context/SettingsContext";
import { exportToCsv, formatMoney } from "../utils/reports";
import "./invoicesHistory.css";
import "./dashboard.css";

const EMPTY_ROWS = 13;

const InvoicesHistory = ({ invoices = [], onRefresh, api }) => {
  const { settings } = useSettings();
  const session = readSession();
  const userRole = session?.user?.role || localStorage.getItem("userRole");
  const isOwner = userRole === "owner";
  const taxLabel = settings?.taxLabel || "VAT";
  const currency = settings?.currencySymbol || settings?.currencyCode || "AED";

  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const [selectedInvoice, setSelectedInvoice] = useState(null);
  const [message, setMessage] = useState("");
  const [isActionLoading, setIsActionLoading] = useState(false);

  // Filtered invoices
  const filteredInvoices = useMemo(() => {
    return invoices.filter((inv) => {
      const invNum = (inv.invoiceNumber || "").toLowerCase();
      const custName = (inv.customer?.name || "").toLowerCase();
      const custContact = (inv.customer?.contact || "").toLowerCase();
      const custTrn = (inv.customer?.trn || "").toLowerCase();
      const term = searchTerm.toLowerCase();

      const matchesSearch =
        invNum.includes(term) ||
        custName.includes(term) ||
        custContact.includes(term) ||
        custTrn.includes(term);

      const matchesStatus =
        statusFilter === "All" ||
        inv.status === statusFilter;

      const invDate = inv.date ? new Date(inv.date).toISOString().split("T")[0] : "";
      const matchesStartDate = !startDate || invDate >= startDate;
      const matchesEndDate = !endDate || invDate <= endDate;

      return matchesSearch && matchesStatus && matchesStartDate && matchesEndDate;
    });
  }, [invoices, searchTerm, statusFilter, startDate, endDate]);

  const handleVoid = async (id) => {
    if (!window.confirm("Are you sure you want to VOID this invoice? This action is permanent and will restore product stock levels.")) {
      return;
    }

    setIsActionLoading(true);
    setMessage("");
    try {
      await api.voidInvoice(id);
      setMessage("Invoice voided successfully!");
      // If the voided invoice is currently opened in print modal, update its status in selectedInvoice state
      if (selectedInvoice && selectedInvoice._id === id) {
        setSelectedInvoice((prev) => ({ ...prev, status: "Voided" }));
      }
      await onRefresh?.();
    } catch (err) {
      setMessage(err.message || "Failed to void invoice.");
    } finally {
      setIsActionLoading(false);
    }
  };

  const openPrintModal = (invoice) => {
    setSelectedInvoice(invoice);
    setMessage("");
  };

  const closePrintModal = () => {
    setSelectedInvoice(null);
    setMessage("");
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="page-layout">
      <Sidebar />

      <div className="page-main">
        <div className="page-header">
          <div>
            <h2 className="page-title">Invoice Registry</h2>
            <p className="page-subtitle">Search, view, reprint, or void invoices</p>
          </div>
          <button
            className="btn-secondary"
            disabled={filteredInvoices.length === 0}
            onClick={() =>
              exportToCsv(
                `invoices-${new Date().toISOString().slice(0, 10)}.csv`,
                ["Invoice No", "Date", "Customer", "Contact", "Tax ID", "Subtotal", taxLabel, "Discount", "Grand Total", "Payment", "Status"],
                filteredInvoices.map((inv) => [
                  inv.invoiceNumber,
                  inv.date ? new Date(inv.date).toISOString().split("T")[0] : "",
                  inv.customer?.name || "Walk-in",
                  inv.customer?.contact || "",
                  inv.customer?.trn || "",
                  Number(inv.subtotal || 0).toFixed(2),
                  Number(inv.vatTotal || 0).toFixed(2),
                  Number(inv.discount || 0).toFixed(2),
                  Number(inv.grandTotal || 0).toFixed(2),
                  inv.paymentMethod || "",
                  inv.status || "Active"
                ])
              )
            }
          >
            <Download size={15} /> Export CSV
          </button>
        </div>

        {message && !selectedInvoice && (
          <div style={{
            background: message.includes("success") ? "#e6f6ec" : "#fdf0f2",
            color: message.includes("success") ? "#2a7d4f" : "#2563eb",
            padding: "12px 16px",
            borderRadius: "8px",
            fontWeight: "600",
            fontSize: "14px",
            marginBottom: "15px"
          }}>
            {message}
          </div>
        )}

        {/* Filters Panel */}
        <div className="card filters-card">
          <div className="filter-group">
            <label>Search</label>
            <div style={{ position: "relative" }}>
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Invoice No, customer, phone, TRN..."
                className="filter-input"
                style={{ width: "100%" }}
              />
            </div>
          </div>

          <div className="filter-group">
            <label>Status</label>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="filter-input"
            >
              <option value="All">All Invoices</option>
              <option value="Active">Active</option>
              <option value="Voided">Voided</option>
            </select>
          </div>

          <div className="filter-group">
            <label>From Date</label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="filter-input"
            />
          </div>

          <div className="filter-group">
            <label>To Date</label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="filter-input"
            />
          </div>
        </div>

        {/* Invoice List Table */}
        <div className="card" style={{ marginTop: "20px" }}>
          <div className="da-table-header">
            <h3 className="products-heading" style={{ margin: 0 }}>All Records</h3>
            <span className="da-inv-count">{filteredInvoices.length} found</span>
          </div>
          <div className="table-scroll" style={{ marginTop: "14px" }}>
            <table className="products-table">
              <thead>
                <tr>
                  <th>Inv. No</th>
                  <th>Date</th>
                  <th>Customer</th>
                  <th>Location</th>
                  <th>Grand Total</th>
                  <th>Payment</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredInvoices.map((invoice) => (
                  <tr key={invoice._id} style={{ opacity: invoice.status === "Voided" ? 0.6 : 1 }}>
                    <td style={{ fontWeight: 600, color: "#2563eb" }}>{invoice.invoiceNumber}</td>
                    <td>{invoice.date ? new Date(invoice.date).toLocaleDateString("en-AE") : "—"}</td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{invoice.customer?.name || "Walk-in Customer"}</div>
                      {invoice.customer?.trn && (
                        <div style={{ fontSize: "11px", color: "#666" }}>Tax ID: {invoice.customer.trn}</div>
                      )}
                    </td>
                    <td>{invoice.customer?.location || "—"}</td>
                    <td style={{ fontWeight: 700 }}>{formatMoney(invoice.grandTotal || 0, settings)}</td>
                    <td>
                      <span style={{
                        background: "#f0f4ff",
                        color: "#3a5fd9",
                        padding: "3px 10px",
                        borderRadius: 20,
                        fontSize: 12,
                        fontWeight: 600
                      }}>
                        {invoice.paymentMethod}
                      </span>
                    </td>
                    <td>
                      <span className={`status-badge ${invoice.status?.toLowerCase() || "active"}`}>
                        {invoice.status || "Active"}
                      </span>
                    </td>
                    <td>
                      <div style={{ display: "flex", gap: "8px" }}>
                        <button
                          className="btn-action-view"
                          onClick={() => openPrintModal(invoice)}
                          title="View & Print Invoice"
                        >
                          <Eye size={13} /> View / Print
                        </button>
                        {isOwner && invoice.status !== "Voided" && (
                          <button
                            className="btn-void"
                            onClick={() => handleVoid(invoice._id)}
                            title="Void Invoice"
                          >
                            <ShieldAlert size={13} /> Void
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
                {filteredInvoices.length === 0 && (
                  <tr>
                    <td colSpan={8} style={{ textAlign: "center", color: "#999", padding: 24 }}>
                      No invoices found matching criteria.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* ── PRINT & VIEW DIALOG MODAL ── */}
      {selectedInvoice && (
        <div className="modal-overlay" onClick={closePrintModal}>
          <div className="modal-content-wrapper" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Invoice Details ({selectedInvoice.invoiceNumber})</h3>
              <button className="modal-close-btn" onClick={closePrintModal}>
                <X size={20} />
              </button>
            </div>

            <div className="modal-body">
              {message && (
                <div style={{
                  color: message.includes("success") ? "#2a7d4f" : "#2563eb",
                  fontSize: 13,
                  fontWeight: 600,
                  marginBottom: "15px",
                  padding: "8px 12px",
                  background: message.includes("success") ? "#e6f6ec" : "#fdf0f2",
                  borderRadius: "6px"
                }}>
                  {message}
                </div>
              )}

              {/* ── PRINTABLE A4 (Rendered inside the modal) ── */}
              <div style={{ border: "1px solid #ddd", margin: "0 auto", boxShadow: "none" }}>
                <PrintableInvoice invoice={selectedInvoice} settings={settings} />
              </div>
            </div>

            <div className="modal-footer-actions">
              {isOwner && selectedInvoice.status !== "Voided" && (
                <button
                  className="btn-void"
                  onClick={() => handleVoid(selectedInvoice._id)}
                  disabled={isActionLoading}
                  style={{ marginRight: "auto" }}
                >
                  <ShieldAlert size={15} /> Void Invoice
                </button>
              )}
              <button className="btn-secondary" onClick={closePrintModal}>
                Close
              </button>
              <button className="btn-primary" onClick={handlePrint}>
                <Printer size={15} /> Print Invoice
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default InvoicesHistory;
