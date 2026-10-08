import React from "react";

const EMPTY_ROWS = 13;

const PrintableInvoice = ({ invoice, settings }) => {
  if (!invoice) return null;

  const shopName = settings?.shopName || "My Store";
  const shopTagline = settings?.shopTagline || "";
  const address = settings?.address || "";
  const phone = settings?.phone || "";
  const email = settings?.email || "";
  const taxLabel = settings?.taxLabel || "VAT";
  const taxId = settings?.taxId || "";
  const currency = settings?.currencySymbol || settings?.currencyCode || "AED";
  const showArabic = Boolean(settings?.showArabicLabels);
  const showB2B = Boolean(settings?.enableB2BFields);
  const showWarranty = Boolean(settings?.enableWarrantyFields);
  const logoSrc = settings?.logoDataUrl || "";
  const footerNote = settings?.receiptFooter || "Thank you for your business!";

  const items = Array.isArray(invoice.items) ? invoice.items : [];
  const subtotal = Number(invoice.subtotal || 0);
  const vatTotal = Number(invoice.vatTotal || 0);
  const discount = Number(invoice.discount || 0);
  const grandTotal = Number(invoice.grandTotal || 0);
  const discountType = invoice.discountType || "flat";
  const paymentMethod = invoice.paymentMethod || "";
  const formattedDate = invoice.date
    ? (typeof invoice.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(invoice.date)
      ? invoice.date
      : new Date(invoice.date).toISOString().split("T")[0])
    : "";

  if (settings?.printFormat === "thermal") {
    const discountAmount = discountType === "percentage" ? subtotal * (discount / 100) : discount;
    return (
      <div className="printable-invoice thermal-receipt">
        {invoice.status === "Voided" && (
          <div className="thermal-void-banner">*** VOIDED ***</div>
        )}
        <div className="thermal-center">
          {settings?.logoDataUrl && (
            <img src={logoSrc} alt="logo" style={{ maxHeight: 42, marginBottom: 4 }} />
          )}
          <div className="thermal-shop-name">{shopName}</div>
          {shopTagline && <div className="thermal-sub">{shopTagline}</div>}
          {address && <div className="thermal-sub">{address}</div>}
          {phone && <div className="thermal-sub">Tel: {phone}</div>}
          {taxId && <div className="thermal-sub">{taxLabel} ID: {taxId}</div>}
        </div>

        <div className="thermal-divider" />
        <div className="thermal-meta">
          <div><span>Inv No:</span><strong>{invoice.invoiceNumber || "DRAFT"}</strong></div>
          <div><span>Date:</span><span>{formattedDate}</span></div>
          <div><span>Customer:</span><span>{invoice.customer?.name || "Walk-in"}</span></div>
          {invoice.customer?.contact && <div><span>Phone:</span><span>{invoice.customer.contact}</span></div>}
        </div>

        <div className="thermal-divider" />
        <table className="thermal-table">
          <thead>
            <tr>
              <th style={{ textAlign: "left" }}>Item</th>
              <th style={{ textAlign: "center" }}>Qty</th>
              <th style={{ textAlign: "right" }}>Amt</th>
            </tr>
          </thead>
          <tbody>
            {items.map((p, i) => (
              <tr key={p._id || p.id || i}>
                <td>
                  <div>{p.name}</div>
                  <div className="thermal-rate">@ {Number(p.rate || 0).toFixed(2)}</div>
                </td>
                <td style={{ textAlign: "center" }}>{p.qty}</td>
                <td style={{ textAlign: "right" }}>{Number(p.total || 0).toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="thermal-divider" />
        <div className="thermal-totals">
          <div><span>Subtotal</span><span>{currency} {subtotal.toFixed(2)}</span></div>
          <div><span>{taxLabel}</span><span>{currency} {vatTotal.toFixed(2)}</span></div>
          {discountAmount > 0 && (
            <div><span>Discount</span><span>-{currency} {discountAmount.toFixed(2)}</span></div>
          )}
          <div className="thermal-grand">
            <span>TOTAL</span>
            <span>{currency} {grandTotal.toFixed(2)}</span>
          </div>
          <div><span>Paid By:</span><span>{paymentMethod || "Cash"}</span></div>
        </div>

        <div className="thermal-divider" />
        <div className="thermal-center thermal-footer">{footerNote}</div>
      </div>
    );
  }

  return (
    <div className="printable-invoice" style={{ position: "relative" }}>
      {invoice.status === "Voided" && (
        <div
          style={{
            position: "absolute",
            top: "40%",
            left: "50%",
            transform: "translate(-50%, -50%) rotate(-30deg)",
            color: "rgba(220, 38, 38, 0.16)",
            fontSize: "80px",
            fontWeight: "900",
            border: "12px solid rgba(220, 38, 38, 0.16)",
            padding: "10px 40px",
            borderRadius: "20px",
            letterSpacing: "8px",
            zIndex: 10,
            pointerEvents: "none"
          }}
        >
          VOIDED
        </div>
      )}

      <div className="inv-body">
        <div className="inv-header">
          <div className="inv-logo-block">
            {logoSrc ? (
              <img src={logoSrc} alt="logo" className="inv-logo" />
            ) : (
              <div className="inv-logo" style={{ display: "flex", alignItems: "center", justifyContent: "center", background: "#eff6ff", color: "#2563eb", fontWeight: 900, fontSize: "22pt", borderRadius: "8px", border: "1.5px solid #f0c0cb" }}>
                {shopName.charAt(0).toUpperCase()}
              </div>
            )}
            {shopTagline && <div className="logo-sub">{shopTagline}</div>}
          </div>
          <div className="inv-company-info">
            <div style={{ fontSize: "18px", fontWeight: 700, color: "#2563eb", marginBottom: 4 }}>
              {shopName}
            </div>
            {address && <div className="company-details-line">{address}</div>}
            {phone && <div className="company-details-line">Tel.: {phone}</div>}
            {email && <div className="company-details-line">Email: {email}</div>}
          </div>
        </div>

        <div className="inv-title-row">
          {showArabic && <span className="inv-title-arabic">فاتورة ضريبية</span>}
          <span className="inv-title-eng">{taxId ? "TAX INVOICE" : "INVOICE"}</span>
        </div>

        {(taxId || invoice.customer?.trn) && (
          <div className="trn-row">
            <div className="trn-left">{taxId ? `${taxLabel} Reg No: ${taxId}` : ""}</div>
            {invoice.customer?.trn && (
              <div className="trn-right">
                <span className="trn-label">Customer Tax ID:</span>
                <div className="trn-boxes">
                  {Array.from({ length: 15 }).map((_, i) => (
                    <div className="trn-box" key={i}>{invoice.customer?.trn?.[i] || ""}</div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        <table className="info-table">
          <tbody>
            <tr>
              <td className="info-cell" style={{ width: "50%" }}>Inv. No. : <strong>{invoice.invoiceNumber || "DRAFT"}</strong></td>
              <td className="info-cell">Date: <strong>{formattedDate}</strong></td>
            </tr>
            <tr>
              <td className="info-cell" colSpan={2}>Customer Name: <strong>{invoice.customer?.name || "Walk-in Customer"}</strong></td>
            </tr>
            {(invoice.customer?.location || invoice.customer?.contact) && (
              <tr>
                <td className="info-cell">Location: <strong>{invoice.customer?.location || "—"}</strong></td>
                <td className="info-cell">Contact No: <strong>{invoice.customer?.contact || "—"}</strong></td>
              </tr>
            )}
            {showB2B && (
              <>
                <tr>
                  <td className="info-cell">Brand Name: <strong>{invoice.details?.brandName || "—"}</strong></td>
                  <td className="info-cell">Model: <strong>{invoice.details?.model || "—"}</strong></td>
                  <td className="info-cell">Total Cntr: <strong>{invoice.details?.totalCntr || "—"}</strong></td>
                </tr>
                <tr>
                  <td className="info-cell" colSpan={3}>Contract: <strong>{invoice.details?.contract || "—"}</strong></td>
                </tr>
              </>
            )}
          </tbody>
        </table>

        {showB2B && (
          <table className="ref-table">
            <tbody>
              <tr>
                <td className="ref-cell">D.N No: <strong>{invoice.details?.dnNo || "—"}</strong></td>
                <td className="ref-cell">S.R No: <strong>{invoice.details?.srNo || "—"}</strong></td>
                <td className="ref-cell">L.P.O No: <strong>{invoice.details?.lpoNo || "—"}</strong></td>
              </tr>
              <tr>
                <td className="ref-cell">Date: <strong>{invoice.details?.dnDate || "—"}</strong></td>
                <td className="ref-cell">Date: <strong>{invoice.details?.srDate || "—"}</strong></td>
                <td className="ref-cell">Date: <strong>{invoice.details?.lpoDate || "—"}</strong></td>
              </tr>
            </tbody>
          </table>
        )}

        <table className="items-table">
          <thead>
            <tr className="items-header">
              <th className="col-no">{showArabic && <div>الرقم</div>}<div>No.</div></th>
              <th className="col-particulars">{showArabic && <div>التفاصيل</div>}<div>Particulars</div></th>
              <th className="col-qty">{showArabic && <div>العدد</div>}<div>Qty.</div></th>
              <th className="col-rate">{showArabic && <div>سعر الوحدة</div>}<div>Rate ({currency})</div></th>
              <th className="col-vat">{showArabic && <div>الضريبة</div>}<div>{taxLabel}</div></th>
              <th className="col-total">{showArabic && <div>المبلغ الاجمالي</div>}<div>Total ({currency})</div></th>
            </tr>
          </thead>
          <tbody>
            {items.map((p, i) => (
              <tr key={p._id || p.id || i} className={i % 2 === 1 ? "row-pink" : ""}>
                <td className="col-no">{i + 1}</td>
                <td className="col-particulars text-left">
                  {p.name}
                  {showWarranty && p.serialNumber && (
                    <span style={{ fontSize: "10px", color: "#666", display: "block" }}>S/N: {p.serialNumber}</span>
                  )}
                  {showWarranty && p.warrantyMonths > 0 && (
                    <span style={{ fontSize: "10px", color: "#666", display: "block" }}>Warranty: {p.warrantyMonths} Months</span>
                  )}
                </td>
                <td className="col-qty">{p.qty}</td>
                <td className="col-rate">{p.rate ? Number(p.rate).toFixed(2) : "0.00"}</td>
                <td className="col-vat">{p.vat ? Number(p.vat).toFixed(2) : "0.00"}</td>
                <td className="col-total">{p.total ? Number(p.total).toFixed(2) : "0.00"}</td>
              </tr>
            ))}
            {Array.from({ length: Math.max(0, EMPTY_ROWS - items.length) }).map((_, i) => (
              <tr key={`e-${i}`} className={(items.length + i) % 2 === 1 ? "row-pink empty-row" : "empty-row"}>
                <td /><td /><td /><td /><td /><td />
              </tr>
            ))}
          </tbody>
        </table>

        <table className="footer-table">
          <tbody>
            <tr>
              <td className="footer-left" rowSpan={4}>
                <div className="note-line">Note: {invoice.details?.note || footerNote}</div>
              </td>
              <td className="footer-label">Subtotal</td>
              <td className="footer-value">{subtotal.toFixed(2)}</td>
            </tr>
            <tr>
              <td className="footer-label footer-pink">{taxLabel}</td>
              <td className="footer-value footer-pink">{vatTotal.toFixed(2)}</td>
            </tr>
            <tr>
              <td className="footer-label">Discount</td>
              <td className="footer-value">
                {discountType === "percentage"
                  ? `${discount}% (${currency} ${(subtotal * (discount / 100)).toFixed(2)})`
                  : `${currency} ${discount.toFixed(2)}`}
              </td>
            </tr>
            <tr>
              <td className="footer-label footer-pink">Grand Total</td>
              <td className="footer-value footer-pink"><strong>{currency} {grandTotal.toFixed(2)}</strong></td>
            </tr>
          </tbody>
        </table>

        <div className="payment-row">
          <span className="payment-desc-label">Payment Method</span>
          <span className="payment-opt">Cash: <span className="checkbox-box">{paymentMethod.includes("Cash") ? "✓" : ""}</span></span>
          <span className="payment-opt">Cheque: <span className="checkbox-box">{paymentMethod.includes("Cheque") ? "✓" : ""}</span></span>
          <span className="payment-opt">Card: <span className="checkbox-box">{paymentMethod.includes("Card") ? "✓" : ""}</span></span>
          <span className="payment-opt">Bank Transfer: <span className="checkbox-box">{paymentMethod.includes("Bank Transfer") ? "✓" : ""}</span></span>
        </div>

        <div className="signature-row">
          <span>Customer Signature: ___________________________</span>
          <span>For {shopName}</span>
        </div>
      </div>
    </div>
  );
};

export default PrintableInvoice;
