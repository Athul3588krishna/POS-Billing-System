import React from "react";
import Sidebar from "../components/sidebar";
import { useSettings } from "../context/SettingsContext";
import { formatMoney, groupInvoicesByWeek, getTodayKey, isActiveInvoice, normalizeInvoice, summarizeInvoices, toDateKey, toMonthKey } from "../utils/reports";
import "./dashboard.css";
import "./dashboard-analytics.css";

const DonutChart = ({ segments, size = 180, stroke = 32, children }) => {
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const center = size / 2;

  return (
    <svg width={size} height={size} style={{ transform: "rotate(-90deg)", display: "block" }}>
      <circle cx={center} cy={center} r={radius} fill="none" stroke="#e2e8f0" strokeWidth={stroke} />
      {segments.map((segment, index) => {
        const dash = (segment.pct / 100) * circumference;
        const offset = segments
          .slice(0, index)
          .reduce((sum, current) => sum + current.pct, 0);

        return (
          <circle
            key={index}
            cx={center}
            cy={center}
            r={radius}
            fill="none"
            stroke={segment.color}
            strokeWidth={stroke}
            strokeDasharray={`${dash} ${circumference - dash}`}
            strokeDashoffset={(-offset * circumference) / 100}
            strokeLinecap="round"
            style={{ transition: "stroke-dasharray 0.6s ease" }}
          />
        );
      })}
      {children && (
        <foreignObject x={stroke / 2} y={stroke / 2} width={size - stroke} height={size - stroke}>
          <div style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            width: "100%",
            height: "100%",
            transform: "rotate(90deg)"
          }}>
            {children}
          </div>
        </foreignObject>
      )}
    </svg>
  );
};

const BarChart = ({ data, color = "#2563eb", currencySymbol = "AED" }) => {
  const max = Math.max(...data.map((entry) => entry.value), 1);

  return (
    <div className="bar-chart">
      {data.map((entry, index) => (
        <div key={entry.label} className="bar-item">
          <div className="bar-wrap">
            <div
              className="bar-fill"
              style={{
                height: `${(entry.value / max) * 100}%`,
                background: color,
                opacity: 0.7 + (index / Math.max(data.length, 1)) * 0.3
              }}
            />
          </div>
          <div className="bar-label">{entry.label}</div>
          <div className="bar-value">{currencySymbol} {entry.value.toLocaleString()}</div>
        </div>
      ))}
    </div>
  );
};

const PAYMENT_COLORS = ["#2563eb", "#93c5fd", "#3a5fd9", "#2a7d4f", "#d4820a"];

const Dashboard = ({ products = [], invoices = [] }) => {
  const { settings } = useSettings();
  const currency = settings?.currencySymbol || settings?.currencyCode || "AED";
  const taxLabel = settings?.taxLabel || "VAT";

  const todayLabel = new Date().toLocaleDateString("en-US", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric"
  });

  const activeInvoices = invoices.filter(isActiveInvoice).map(normalizeInvoice);
  const todayInvoices = activeInvoices.filter((invoice) => toDateKey(invoice.date) === getTodayKey());
  const monthKey = toMonthKey(new Date());
  const monthlyInvoices = activeInvoices.filter((invoice) => toMonthKey(invoice.date) === monthKey);

  const daySummary = summarizeInvoices(todayInvoices);
  const monthlySummary = summarizeInvoices(monthlyInvoices);
  const monthlyWeeks = groupInvoicesByWeek(monthlyInvoices);
  const lowStockProducts = products.filter((p) => Number(p.stock || 0) <= 5);

  const paymentMap = new Map();
  todayInvoices.forEach((inv) => {
    const method = inv.payment || "Cash";
    paymentMap.set(method, (paymentMap.get(method) || 0) + inv.grand);
  });
  const paymentEntries = Array.from(paymentMap.entries()).map(([method, amount], index) => ({
    method,
    amount,
    pct: daySummary.grand ? Math.round((amount / daySummary.grand) * 100) : 0,
    color: PAYMENT_COLORS[index % PAYMENT_COLORS.length]
  }));

  const weekPercents = monthlyWeeks.map((week, index) => {
    if (!monthlySummary.grand) return 0;
    if (index === monthlyWeeks.length - 1) {
      return Math.max(100 - monthlyWeeks.slice(0, -1).reduce((sum, entry) => sum + Math.round((entry.grand / monthlySummary.grand) * 100), 0), 0);
    }
    return Math.round((week.grand / monthlySummary.grand) * 100);
  });
  const weekColors = ["#2563eb", "#60a5fa", "#93c5fd", "#bfdbfe", "#e0f2fe"];

  return (
    <div className="page-layout">
      <Sidebar />

      <div className="page-main">
        <div className="page-header">
          <div>
            <h2 className="page-title">Analytics Dashboard</h2>
            <p className="page-subtitle">{todayLabel}</p>
          </div>
          <div className="da-badge">{settings?.shopName || "Owner View"}</div>
        </div>

        <div className="da-stats-row">
          <div className="da-stat-card">
            <div className="da-stat-icon" style={{ background: "#eff6ff", color: "#2563eb" }}>{currency}</div>
            <div>
              <div className="da-stat-value">{formatMoney(daySummary.grand, settings)}</div>
              <div className="da-stat-label">Today's Revenue</div>
            </div>
          </div>
          <div className="da-stat-card">
            <div className="da-stat-icon" style={{ background: "#f0fff6", color: "#2a7d4f" }}>{products.length}</div>
            <div>
              <div className="da-stat-value">{daySummary.items}</div>
              <div className="da-stat-label">Products Sold Today</div>
            </div>
          </div>
          <div className="da-stat-card">
            <div className="da-stat-icon" style={{ background: "#fff8ed", color: "#d4820a" }}>%</div>
            <div>
              <div className="da-stat-value">{formatMoney(daySummary.vat, settings)}</div>
              <div className="da-stat-label">{taxLabel} Collected Today</div>
            </div>
          </div>
          <div className="da-stat-card">
            <div className="da-stat-icon" style={{ background: "#f5f0ff", color: "#7c3aed" }}>M</div>
            <div>
              <div className="da-stat-value">{formatMoney(monthlySummary.grand, settings)}</div>
              <div className="da-stat-label">Monthly Revenue</div>
            </div>
          </div>
        </div>

        <div className="da-charts-row">
          <div className="da-chart-card">
            <div className="da-chart-title">
              Daily Payment Split
              <span className="da-chart-sub">Today's active invoices</span>
            </div>

            <div className="da-donut-wrap">
              <DonutChart
                size={180}
                stroke={30}
                segments={paymentEntries.length ? paymentEntries : [{ pct: 0, color: "#e2e8f0" }]}
              >
                <div style={{ fontWeight: 700, fontSize: 22, color: "#2563eb", lineHeight: 1 }}>{todayInvoices.length}</div>
                <div style={{ fontSize: 11, color: "#999", marginTop: 2 }}>Invoices</div>
              </DonutChart>

              <div className="da-legend">
                {paymentEntries.map((entry) => (
                  <div key={entry.method} className="da-legend-item">
                    <span className="da-dot" style={{ background: entry.color }} />
                    <div>
                      <div className="da-leg-label">{entry.method}</div>
                      <div className="da-leg-val">{formatMoney(entry.amount, settings)} <em>({entry.pct}%)</em></div>
                    </div>
                  </div>
                ))}
                {paymentEntries.length === 0 && <div className="da-leg-val">No invoices today.</div>}
                <div className="da-legend-item">
                  <span className="da-dot" style={{ background: "#f5f0ff" }} />
                  <div>
                    <div className="da-leg-label">Items Sold</div>
                    <div className="da-leg-val">{daySummary.items} products</div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="da-chart-card">
            <div className="da-chart-title">
              Monthly Week Breakdown
              <span className="da-chart-sub">{monthlySummary.invoices} invoices this month</span>
            </div>

            <div className="da-donut-wrap">
              <DonutChart
                size={180}
                stroke={30}
                segments={monthlyWeeks.map((week, index) => ({
                  pct: weekPercents[index] || 0,
                  color: weekColors[index] || "#e0f2fe"
                }))}
              >
                <div style={{ fontWeight: 700, fontSize: 20, color: "#2563eb", lineHeight: 1 }}>
                  {monthlySummary.invoices}
                </div>
                <div style={{ fontSize: 11, color: "#999", marginTop: 2 }}>Total Inv.</div>
              </DonutChart>

              <div className="da-legend">
                {monthlyWeeks.map((week, index) => (
                  <div key={week.week} className="da-legend-item">
                    <span className="da-dot" style={{ background: weekColors[index] || "#e0f2fe" }} />
                    <div>
                      <div className="da-leg-label">{week.week} - {week.invoices} inv.</div>
                      <div className="da-leg-val">{formatMoney(week.grand, settings)} <em>({weekPercents[index] || 0}%)</em></div>
                    </div>
                  </div>
                ))}
                {monthlyWeeks.length === 0 && <div className="da-leg-val">No invoices this month.</div>}
              </div>
            </div>
          </div>

          <div className="da-chart-card da-bar-card">
            <div className="da-chart-title">
              Monthly Revenue Bars
              <span className="da-chart-sub">Week-by-week breakdown</span>
            </div>
            <BarChart
              data={(monthlyWeeks.length ? monthlyWeeks : [{ week: "Week 1", grand: 0 }]).map((week) => ({
                label: week.week,
                value: week.grand
              }))}
              color="#2563eb"
              currencySymbol={currency}
            />
            <div className="da-bar-total">
              Total: <strong>{formatMoney(monthlySummary.grand, settings)}</strong>
              &nbsp;-&nbsp; {taxLabel}: <strong>{formatMoney(monthlySummary.vat, settings)}</strong>
            </div>
          </div>
        </div>

        {lowStockProducts.length > 0 && (
          <div className="card" style={{ marginBottom: 20, borderLeft: "4px solid #2563eb" }}>
            <div className="da-table-header">
              <h3 className="products-heading" style={{ margin: 0, color: "#2563eb" }}>
                Low Stock Alerts ({lowStockProducts.length})
              </h3>
              <span className="da-inv-count">Stock ≤ 5</span>
            </div>
            <div className="table-scroll" style={{ marginTop: 12 }}>
              <table className="products-table">
                <thead>
                  <tr>
                    <th>Product</th>
                    <th>SKU</th>
                    <th>Category</th>
                    <th>Remaining Stock</th>
                  </tr>
                </thead>
                <tbody>
                  {lowStockProducts.slice(0, 8).map((p) => (
                    <tr key={p._id || p.id}>
                      <td style={{ fontWeight: 600 }}>{p.name}</td>
                      <td>{p.sku || "—"}</td>
                      <td>{p.category || "General"}</td>
                      <td>
                        <span style={{
                          padding: "3px 10px",
                          borderRadius: 20,
                          fontSize: 12,
                          fontWeight: 700,
                          background: p.stock === 0 ? "#fde8ec" : "#fff4e5",
                          color: p.stock === 0 ? "#2563eb" : "#b45309"
                        }}>
                          {p.stock === 0 ? "Out of Stock (0)" : `${p.stock} left`}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        <div className="card">
          <div className="da-table-header">
            <h3 className="products-heading" style={{ margin: 0 }}>Today's Invoices</h3>
            <span className="da-inv-count">{todayInvoices.length} records</span>
          </div>
          <div className="table-scroll" style={{ marginTop: 14 }}>
            <table className="products-table">
              <thead>
                <tr>
                  <th>Inv. No</th>
                  <th>Customer</th>
                  <th>Items</th>
                  <th>Subtotal</th>
                  <th>{taxLabel}</th>
                  <th>Grand Total</th>
                  <th>Payment</th>
                </tr>
              </thead>
              <tbody>
                {todayInvoices.map((invoice) => (
                  <tr key={invoice.id}>
                    <td style={{ fontWeight: 600, color: "#2563eb" }}>{invoice.invNo}</td>
                    <td>{invoice.customer}</td>
                    <td style={{ textAlign: "center" }}>{invoice.items}</td>
                    <td>{formatMoney(invoice.total, settings)}</td>
                    <td>{formatMoney(invoice.vat, settings)}</td>
                    <td style={{ fontWeight: 700 }}>{formatMoney(invoice.grand, settings)}</td>
                    <td>
                      <span style={{
                        background: invoice.payment === "Cash" ? "#f0fff6" : "#f0f4ff",
                        color: invoice.payment === "Cash" ? "#2a7d4f" : "#3a5fd9",
                        padding: "3px 10px",
                        borderRadius: 20,
                        fontSize: 12,
                        fontWeight: 600
                      }}>{invoice.payment}</span>
                    </td>
                  </tr>
                ))}
                {todayInvoices.length === 0 && (
                  <tr>
                    <td colSpan={7} style={{ textAlign: "center", color: "#999", padding: 18 }}>
                      No active invoices found for today.
                    </td>
                  </tr>
                )}
              </tbody>
              <tfoot>
                <tr style={{ background: "#eff6ff", fontWeight: 700 }}>
                  <td colSpan={2}>Total</td>
                  <td style={{ textAlign: "center" }}>{daySummary.items}</td>
                  <td>{formatMoney(daySummary.total, settings)}</td>
                  <td>{formatMoney(daySummary.vat, settings)}</td>
                  <td>{formatMoney(daySummary.grand, settings)}</td>
                  <td></td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
