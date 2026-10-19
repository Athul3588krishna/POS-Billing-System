import React, { useMemo, useRef, useState } from "react";
import { Plus, Printer, Save, Trash2, RotateCcw, X, ScanBarcode } from "lucide-react";
import Sidebar from "../components/sidebar";
import PrintableInvoice from "../components/PrintableInvoice";
import { useSettings } from "../context/SettingsContext";
import { formatMoney } from "../utils/reports";
import "./dashboard.css";

const StaffDashboard = ({ productsCatalog = [], onCreateInvoice, invoices = [] }) => {
  const { settings } = useSettings();
  const currency = settings?.currencySymbol || settings?.currencyCode || "AED";
  const taxLabel = settings?.taxLabel || "VAT";
  const defaultTaxRate = Number(settings?.defaultTaxRate ?? 5);
  const [invoiceDetails, setInvoiceDetails] = useState({
    invNo: "", date: new Date().toISOString().split("T")[0],
    customerName: "", location: "", contactNo: "",
    brandName: "", model: "", totalCntr: "", contract: "",
    customerTrn: "", dnNo: "", dnDate: "", srNo: "", srDate: "",
    lpoNo: "", lpoDate: "", note: "",
    paymentMethod: "Cash",
    discount: "", discountType: "flat" // "flat" or "percentage"
  });

  const [products, setProducts] = useState([
    { id: 1, productId: "", name: "", quantity: "", price: "", vat: 0, total: 0, vatApplicable: true, vatRate: 5, stock: 0 },
  ]);
  const [message, setMessage] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [savedInvoice, setSavedInvoice] = useState(null);
  const [showPreviewModal, setShowPreviewModal] = useState(false);
  const [barcodeInput, setBarcodeInput] = useState("");
  const [cashReceived, setCashReceived] = useState("");
  const barcodeRef = useRef(null);

  // Compile list of unique past customers (keyed by phone if present, else name) to support autocompletion
  const uniqueCustomers = useMemo(() => {
    const customerMap = new Map();
    invoices.forEach((inv) => {
      const name = (inv.customer?.name || "").trim();
      const contact = (inv.customer?.contact || "").trim();
      if (!name && !contact) return;

      const key = contact ? `phone:${contact.replace(/[\s-]/g, "").toLowerCase()}` : `name:${name.toLowerCase()}`;
      if (!customerMap.has(key)) {
        customerMap.set(key, {
          name,
          location: inv.customer?.location || "",
          contact,
          trn: inv.customer?.trn || ""
        });
      }
    });
    return Array.from(customerMap.values());
  }, [invoices]);

  const [showNameSuggestions, setShowNameSuggestions] = useState(false);
  const [showContactSuggestions, setShowContactSuggestions] = useState(false);
  const [activeProductRowId, setActiveProductRowId] = useState(null);

  const nameSuggestions = useMemo(() => {
    const query = invoiceDetails.customerName.trim().toLowerCase();
    if (!query) return [];
    return uniqueCustomers.filter((c) =>
      c.name.toLowerCase().includes(query)
    );
  }, [uniqueCustomers, invoiceDetails.customerName]);

  const contactSuggestions = useMemo(() => {
    const query = invoiceDetails.contactNo.trim().replace(/[\s-]/g, "").toLowerCase();
    if (!query) return [];
    return uniqueCustomers.filter((c) =>
      c.contact && c.contact.replace(/[\s-]/g, "").toLowerCase().includes(query)
    );
  }, [uniqueCustomers, invoiceDetails.contactNo]);

  const selectCustomer = (c) => {
    setInvoiceDetails((prev) => ({
      ...prev,
      customerName: c.name,
      location: c.location,
      contactNo: c.contact,
      customerTrn: c.trn
    }));
    setShowNameSuggestions(false);
    setShowContactSuggestions(false);
  };

  const getProductSuggestions = (val) => {
    const query = val.trim().toLowerCase();
    if (!query) return [];
    return productsCatalog.filter((product) => {
      const nameMatch = product.name.toLowerCase().includes(query);
      const skuMatch = product.sku ? product.sku.toLowerCase().includes(query) : false;
      return nameMatch || skuMatch;
    });
  };

  const selectProduct = (rowId, product) => {
    setProducts(products.map((p) => {
      if (p.id !== rowId) return p;
      
      const qty = Number(p.quantity) || 1;
      const price = Number(product.price) || 0;
      const total = qty * price;
      const rateVal = product.vatApplicable !== false ? (typeof product.vat === "number" ? product.vat : 5) : 0;
      const vat = total * (rateVal / 100);

      return {
        ...p,
        productId: product._id,
        name: product.name,
        price: product.price,
        stock: product.stock || 0,
        vatApplicable: product.vatApplicable !== false,
        vatRate: typeof product.vat === "number" ? product.vat : 5,
        total,
        vat
      };
    }));
    setActiveProductRowId(null);
  };



  const handleCustomerNameChange = (e) => {
    const nameValue = e.target.value;
    const matchedCustomer = uniqueCustomers.find(
      (c) => c.name.toLowerCase() === nameValue.trim().toLowerCase()
    );

    setInvoiceDetails((prev) => {
      const nextDetails = { ...prev, customerName: nameValue };
      if (matchedCustomer) {
        nextDetails.location = matchedCustomer.location;
        nextDetails.contactNo = matchedCustomer.contact;
        nextDetails.customerTrn = matchedCustomer.trn;
      }
      return nextDetails;
    });
  };

  const handleCustomerContactChange = (e) => {
    const contactValue = e.target.value;
    setShowContactSuggestions(true);
    const normalizedInput = contactValue.trim().replace(/[\s-]/g, "");
    const matchedCustomer = normalizedInput
      ? uniqueCustomers.find(
          (c) => c.contact && c.contact.trim().replace(/[\s-]/g, "") === normalizedInput
        )
      : null;

    setInvoiceDetails((prev) => {
      const nextDetails = { ...prev, contactNo: contactValue };
      if (matchedCustomer) {
        nextDetails.customerName = matchedCustomer.name;
        nextDetails.location = matchedCustomer.location;
        nextDetails.customerTrn = matchedCustomer.trn;
      }
      return nextDetails;
    });
  };

  const { subTotal, totalVat, grandTotal } = useMemo(() => {
    let sub = 0, vat = 0;
    products.forEach((p) => {
      const line = Number(p.quantity) * Number(p.price);
      sub += line;
      
      // Calculate dynamic VAT based on product settings
      const rate = p.vatApplicable !== false ? (p.vatRate !== undefined ? p.vatRate : 5) : 0;
      vat += line * (rate / 100);
    });
    
    const disc = Number(invoiceDetails.discount) || 0;
    const discAmount = invoiceDetails.discountType === "percentage" ? sub * (disc / 100) : disc;
    return { subTotal: sub, totalVat: vat, grandTotal: Math.max(sub + vat - discAmount, 0) };
  }, [products, invoiceDetails.discount, invoiceDetails.discountType]);

  const handleInputChange = (e) => {
    const { name, value, type, checked } = e.target;
    setInvoiceDetails((prev) => ({ ...prev, [name]: type === "checkbox" ? checked : value }));
  };

  const findCatalogProduct = (value) => {
    const query = value.trim().toLowerCase();
    if (!query) return null;
    return productsCatalog.find((product) => {
      const canonicalName = product.name.toLowerCase();
      const canonicalSku = product.sku ? product.sku.trim().toLowerCase() : "";
      const composite = product.sku ? `${product.name} (${product.sku})`.toLowerCase() : canonicalName;
      
      return (
        canonicalName === query ||
        canonicalSku === query ||
        composite === query
      );
    });
  };

  const updateProduct = (id, field, value) => {
    setProducts(products.map((p) => {
      if (p.id !== id) return p;
      const u = { ...p, [field]: value };
      const matchedProduct = field === "name" ? findCatalogProduct(value) : null;

      // Product ID is required by the backend so stock can be reduced correctly.
      if (matchedProduct) {
        u.productId = matchedProduct._id;
        u.name = matchedProduct.name;
        u.price = matchedProduct.price;
        u.stock = matchedProduct.stock || 0;
        u.vatApplicable = matchedProduct.vatApplicable !== false;
        u.vatRate = typeof matchedProduct.vat === "number" ? matchedProduct.vat : 5;
      } else if (field === "name") {
        u.productId = "";
        u.stock = 0;
        u.vatApplicable = true;
        u.vatRate = 5;
      }

      const qty   = Number(field === "quantity" ? value : u.quantity);
      const price = Number(field === "price"    ? value : u.price);
      u.total = qty * price;
      
      const rateVal = u.vatApplicable !== false ? u.vatRate : 0;
      u.vat = u.total * (rateVal / 100);
      return u;
    }));
  };

  const addRow = () =>
    setProducts([...products, { id: Date.now(), productId: "", name: "", quantity: "", price: "", vat: 0, total: 0, vatApplicable: true, vatRate: 5, stock: 0 }]);

  const removeRow = (id) => {
    if (products.length > 1) setProducts(products.filter((p) => p.id !== id));
  };

  const getPaymentMethod = () => invoiceDetails.paymentMethod || "Cash";

  const resetForm = () => {
    setInvoiceDetails({
      invNo: "", date: new Date().toISOString().split("T")[0],
      customerName: "", location: "", contactNo: "",
      brandName: "", model: "", totalCntr: "", contract: "",
      customerTrn: "", dnNo: "", dnDate: "", srNo: "", srDate: "",
      lpoNo: "", lpoDate: "", note: "",
      paymentMethod: "Cash",
      discount: "", discountType: "flat"
    });
    setProducts([
      { id: Date.now(), productId: "", name: "", quantity: "", price: "", vat: 0, total: 0, vatApplicable: true, vatRate: 5, stock: 0 },
    ]);
    setBarcodeInput("");
    setCashReceived("");
    setMessage("");
  };

  const handleBarcodeScan = (e) => {
    if (e.key !== "Enter") return;
    e.preventDefault();
    const code = barcodeInput.trim().toLowerCase();
    if (!code) return;

    const matched =
      productsCatalog.find((p) => p.sku && p.sku.trim().toLowerCase() === code) ||
      productsCatalog.find((p) => p.name.trim().toLowerCase() === code);

    if (!matched) {
      setMessage(`No product found for barcode/SKU: "${barcodeInput.trim()}"`);
      setBarcodeInput("");
      return;
    }

    if ((matched.stock || 0) <= 0) {
      setMessage(`Out of stock: ${matched.name}`);
      setBarcodeInput("");
      return;
    }

    const rateVal = matched.vatApplicable !== false ? (typeof matched.vat === "number" ? matched.vat : 5) : 0;
    const price = Number(matched.price) || 0;

    setProducts((prev) => {
      const existingIdx = prev.findIndex((row) => row.productId === matched._id);
      if (existingIdx !== -1) {
        const currentRow = prev[existingIdx];
        const nextQty = (Number(currentRow.quantity) || 0) + 1;
        if (nextQty > (matched.stock || 0)) {
          setMessage(`Insufficient stock for ${matched.name} (Available: ${matched.stock})`);
          return prev;
        }
        const total = nextQty * price;
        const vat = total * (rateVal / 100);
        return prev.map((row, idx) =>
          idx === existingIdx ? { ...row, quantity: nextQty, total, vat } : row
        );
      }

      const emptyIdx = prev.findIndex((row) => !row.productId && !row.name);
      const newRow = {
        id: emptyIdx !== -1 ? prev[emptyIdx].id : Date.now(),
        productId: matched._id,
        name: matched.name,
        quantity: 1,
        price,
        stock: matched.stock || 0,
        vatApplicable: matched.vatApplicable !== false,
        vatRate: typeof matched.vat === "number" ? matched.vat : 5,
        total: price,
        vat: price * (rateVal / 100)
      };

      if (emptyIdx !== -1) {
        return prev.map((row, idx) => (idx === emptyIdx ? newRow : row));
      }
      return [...prev, newRow];
    });

    setMessage("");
    setBarcodeInput("");
    barcodeRef.current?.focus();
  };

  const saveInvoice = async () => {
    setMessage("");

    const invoiceItems = products
      .filter((product) => product.name || product.quantity || product.price)
      .map((product) => ({
        productId: product.productId,
        qty: Number(product.quantity),
        rate: Number(product.price),
        stock: product.stock
      }));

    if (!invoiceItems.length) {
      setMessage("Add at least one product before saving.");
      return;
    }

    if (invoiceItems.some((item) => !item.productId)) {
      setMessage("Choose products from the saved product list so stock can be updated.");
      return;
    }

    if (invoiceItems.some((item) => !Number.isFinite(item.qty) || item.qty <= 0)) {
      setMessage("Enter a valid quantity for every product.");
      return;
    }

    // Client-side stock check validation
    const stockErrors = products.filter(
      (p) => p.productId && Number(p.quantity) > (p.stock || 0)
    );
    if (stockErrors.length > 0) {
      setMessage(`Insufficient stock for: ${stockErrors.map((p) => `${p.name} (Stock: ${p.stock})`).join(", ")}. Please adjust quantities.`);
      return;
    }

    setIsSaving(true);
    try {
      const savedInvoice = await onCreateInvoice({
        date: invoiceDetails.date,
        customer: {
          name: invoiceDetails.customerName,
          location: invoiceDetails.location,
          contact: invoiceDetails.contactNo,
          trn: invoiceDetails.customerTrn
        },
        discount: Number(invoiceDetails.discount) || 0,
        discountType: invoiceDetails.discountType,
        paymentMethod: getPaymentMethod(),
        items: invoiceItems,
        details: {
          brandName: invoiceDetails.brandName,
          model: invoiceDetails.model,
          totalCntr: invoiceDetails.totalCntr,
          contract: invoiceDetails.contract,
          dnNo: invoiceDetails.dnNo,
          dnDate: invoiceDetails.dnDate,
          srNo: invoiceDetails.srNo,
          srDate: invoiceDetails.srDate,
          lpoNo: invoiceDetails.lpoNo,
          lpoDate: invoiceDetails.lpoDate,
          note: invoiceDetails.note
        }
      });

      setInvoiceDetails((current) => ({
        ...current,
        invNo: savedInvoice.invoiceNumber || current.invNo
      }));
      setSavedInvoice(savedInvoice);
      setMessage(`Saved ${savedInvoice.invoiceNumber}`);
    } catch (err) {
      setMessage(err.message || "Could not save invoice.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="page-layout">
      <Sidebar />

      <div className="page-main">
        <div className="page-header">
          <div>
            <h2 className="page-title">Invoice Entry</h2>
            <p className="page-subtitle">Create and print tax invoices</p>
          </div>
          <div style={{ display: "flex", gap: "10px" }}>
            <button className="btn-secondary" onClick={resetForm}>
              <RotateCcw size={15}/> Reset Form
            </button>
            <button className="btn-primary" onClick={() => setShowPreviewModal(true)}>
              <Printer size={15}/> Print Preview
            </button>
          </div>
        </div>

        {/* Customer info */}
        <div className="card entry-grid">
          <div className="form-group">
            <label>Invoice No. (Auto)</label>
            <input name="invNo" value={invoiceDetails.invNo} readOnly placeholder="Auto-generated"/>
          </div>
          <div className="form-group">
            <label>Date</label>
            <input type="date" name="date" value={invoiceDetails.date} onChange={handleInputChange}/>
          </div>
          <div className="form-group">
            <label>Customer Tax ID</label>
            <input name="customerTrn" value={invoiceDetails.customerTrn} onChange={handleInputChange} placeholder="Optional Tax ID"/>
          </div>
          <div className="form-group span-3">
            <label>Customer Name</label>
            <div className="autocomplete-wrapper">
              <input
                name="customerName"
                value={invoiceDetails.customerName}
                onChange={handleCustomerNameChange}
                onFocus={() => setShowNameSuggestions(true)}
                onBlur={() => setTimeout(() => setShowNameSuggestions(false), 200)}
                placeholder="Start typing customer name to autocomplete..."
                autoComplete="off"
              />
              {showNameSuggestions && nameSuggestions.length > 0 && (
                <ul className="suggestions-dropdown">
                  {nameSuggestions.map((c, idx) => (
                    <li key={idx} onMouseDown={() => selectCustomer(c)}>
                      <strong>{c.name}</strong>
                      <span className="suggestion-label">Contact: {c.contact || "N/A"} | Location: {c.location || "N/A"}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
          <div className="form-group span-2">
            <label>Area / Location</label>
            <input name="location" value={invoiceDetails.location} onChange={handleInputChange} placeholder="Area / City"/>
          </div>
          <div className="form-group">
            <label>Contact No</label>
            <div className="autocomplete-wrapper">
              <input
                name="contactNo"
                value={invoiceDetails.contactNo}
                onChange={handleCustomerContactChange}
                onFocus={() => setShowContactSuggestions(true)}
                onBlur={() => setTimeout(() => setShowContactSuggestions(false), 200)}
                placeholder="Phone"
                autoComplete="off"
              />
              {showContactSuggestions && contactSuggestions.length > 0 && (
                <ul className="suggestions-dropdown">
                  {contactSuggestions.map((c, idx) => (
                    <li key={idx} onMouseDown={(e) => { e.preventDefault(); selectCustomer(c); }}>
                      <strong>{c.contact}</strong> — {c.name || "Walk-in"}
                      <span className="suggestion-label">
                        Location: {c.location || "N/A"} | Tax ID: {c.trn || "N/A"}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
          {settings?.enableB2BFields && (
            <>
              <div className="form-group">
                <label>Brand Name</label>
                <input name="brandName" value={invoiceDetails.brandName} onChange={handleInputChange} placeholder="Brand"/>
              </div>
              <div className="form-group">
                <label>Model</label>
                <input name="model" value={invoiceDetails.model} onChange={handleInputChange} placeholder="Model"/>
              </div>
              <div className="form-group">
                <label>Total Cntr</label>
                <input name="totalCntr" value={invoiceDetails.totalCntr} onChange={handleInputChange} placeholder="Counter"/>
              </div>
              <div className="form-group span-3">
                <label>Contract</label>
                <input name="contract" value={invoiceDetails.contract} onChange={handleInputChange} placeholder="Contract details"/>
              </div>
            </>
          )}
        </div>

        {/* Reference numbers */}
        {settings?.enableB2BFields && (
          <div className="card ref-entry-grid">
            <div className="form-group"><label>D.N No</label><input name="dnNo" value={invoiceDetails.dnNo} onChange={handleInputChange} placeholder="D.N No"/></div>
            <div className="form-group"><label>D.N Date</label><input type="date" name="dnDate" value={invoiceDetails.dnDate} onChange={handleInputChange}/></div>
            <div className="form-group"><label>S.R No</label><input name="srNo" value={invoiceDetails.srNo} onChange={handleInputChange} placeholder="S.R No"/></div>
            <div className="form-group"><label>S.R Date</label><input type="date" name="srDate" value={invoiceDetails.srDate} onChange={handleInputChange}/></div>
            <div className="form-group"><label>L.P.O No</label><input name="lpoNo" value={invoiceDetails.lpoNo} onChange={handleInputChange} placeholder="L.P.O No"/></div>
            <div className="form-group"><label>L.P.O Date</label><input type="date" name="lpoDate" value={invoiceDetails.lpoDate} onChange={handleInputChange}/></div>
          </div>
        )}

        {/* Products */}
        <div className="card">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap", marginBottom: 12 }}>
            <h3 className="products-heading" style={{ margin: 0 }}>Products</h3>
            <div style={{ display: "flex", alignItems: "center", gap: 8, flex: "1 1 260px", maxWidth: 380 }}>
              <ScanBarcode size={18} color="#2563eb" />
              <input
                ref={barcodeRef}
                type="text"
                value={barcodeInput}
                onChange={(e) => setBarcodeInput(e.target.value)}
                onKeyDown={handleBarcodeScan}
                placeholder="Scan Barcode / SKU and press Enter..."
                style={{
                  width: "100%",
                  padding: "8px 12px",
                  border: "1.5px solid #bfdbfe",
                  borderRadius: 8,
                  fontSize: 13,
                  background: "#f8fafc",
                  outline: "none"
                }}
              />
            </div>
          </div>
          <div className="table-scroll">
            <table className="products-table">
              <thead>
                <tr>
                  <th>#</th><th>Particulars</th><th>Qty</th>
                  <th>Stock</th><th>Rate ({currency})</th><th>{taxLabel} %</th><th>{taxLabel} ({currency})</th><th>Total</th><th></th>
                </tr>
              </thead>
              <tbody>
                {products.map((p, i) => {
                  const hasStockErr = p.productId && Number(p.quantity) > p.stock;
                  return (
                    <tr key={p.id} style={{ background: hasStockErr ? "#ffeef0" : "transparent" }}>
                      <td className="row-num">{i + 1}</td>
                      <td>
                        <div className="autocomplete-wrapper">
                          <input
                            value={p.name}
                            onChange={(e) => updateProduct(p.id, "name", e.target.value)}
                            onFocus={() => setActiveProductRowId(p.id)}
                            onBlur={() => setTimeout(() => setActiveProductRowId(null), 200)}
                            placeholder="Item description"
                            style={{ minWidth: 120 }}
                            autoComplete="off"
                          />
                          {activeProductRowId === p.id && getProductSuggestions(p.name).length > 0 && (
                            <ul className="suggestions-dropdown" style={{ minWidth: "220px" }}>
                              {getProductSuggestions(p.name).map((product) => (
                                <li key={product._id} onMouseDown={() => selectProduct(p.id, product)}>
                                  <strong>{product.name}</strong>
                                  {product.sku && <span className="suggestion-label">SKU: {product.sku}</span>}
                                  <span className="suggestion-label">Stock: {product.stock} | Price: {formatMoney(product.price, settings)}</span>
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      </td>
                      <td>
                        <input
                          type="number"
                          min="1"
                          value={p.quantity}
                          onChange={(e) => updateProduct(p.id,"quantity",e.target.value)}
                          placeholder="0"
                          style={{width:60}}
                        />
                      </td>
                      <td style={{ fontWeight: 600, color: p.stock < 10 ? "#2563eb" : "#2a7d4f", textAlign: "center" }}>
                        {p.productId ? p.stock : "—"}
                      </td>
                      <td>
                        <input
                          type="number"
                          min="0"
                          value={p.price}
                          onChange={(e) => updateProduct(p.id,"price",e.target.value)}
                          placeholder="0.00"
                          style={{width:80}}
                        />
                      </td>
                      <td className="calc-cell">{p.productId ? (p.vatApplicable ? `${p.vatRate}%` : "0% (Exempt)") : "—"}</td>
                      <td className="calc-cell">{p.vat > 0 ? p.vat.toFixed(2) : "—"}</td>
                      <td className="calc-cell">{p.total > 0 ? p.total.toFixed(2) : "—"}</td>
                      <td>
                        <button onClick={() => removeRow(p.id)} className="btn-danger">
                          <Trash2 size={13}/>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <button className="btn-secondary add-row-btn" onClick={addRow}>
            <Plus size={15}/> Add Item
          </button>
        </div>

        {/* Totals */}
        <div className="card totals-entry">
          <div className="note-group">
            <label>Note</label>
            <textarea name="note" value={invoiceDetails.note} onChange={handleInputChange} rows={3} placeholder="Any note for this invoice..."/>
          </div>
          <div className="totals-summary">
            <div className="total-line"><span>Subtotal</span><span>{formatMoney(subTotal, settings)}</span></div>
            <div className="total-line pink"><span>Total {taxLabel}</span><span>{formatMoney(totalVat, settings)}</span></div>
            <div className="total-line">
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <span>Discount</span>
                <select
                  name="discountType"
                  value={invoiceDetails.discountType}
                  onChange={handleInputChange}
                  style={{ border: "1px solid #ddd", borderRadius: "4px", padding: "2px 5px", fontSize: "12px" }}
                >
                  <option value="flat">{currency}</option>
                  <option value="percentage">%</option>
                </select>
              </div>
              <input type="number" name="discount" value={invoiceDetails.discount} onChange={handleInputChange} placeholder="0.00" className="discount-input"/>
            </div>
            <div className="total-line pink bold"><span>Grand Total</span><span>{formatMoney(grandTotal, settings)}</span></div>
          </div>
        </div>

        {/* Payment */}
        <div className="card payment-actions-row">
          <div className="payment-check-group" style={{ display: "flex", flexWrap: "wrap", gap: "15px", alignItems: "center" }}>
            <span>Payment Mode:</span>
            {["Cash", "Cheque", "Card", "Bank Transfer"].map((method) => (
              <label key={method}>
                <input
                  type="radio"
                  name="paymentMethod"
                  value={method}
                  checked={invoiceDetails.paymentMethod === method}
                  onChange={handleInputChange}
                />{" "}
                {method}
              </label>
            ))}
          </div>

          {invoiceDetails.paymentMethod === "Cash" && (
            <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap", padding: "8px 12px", background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: 8 }}>
              <label style={{ fontSize: 13, fontWeight: 600, color: "#334155" }}>
                Cash Received ({currency}):
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                placeholder="0.00"
                value={cashReceived}
                onChange={(e) => setCashReceived(e.target.value)}
                style={{ width: 110, padding: "6px 10px", border: "1.5px solid #cbd5e1", borderRadius: 6, fontSize: 13 }}
              />
              {cashReceived !== "" && (
                <span style={{
                  fontSize: 13,
                  fontWeight: 700,
                  color: Number(cashReceived) >= grandTotal ? "#059669" : "#d97706"
                }}>
                  {Number(cashReceived) >= grandTotal
                    ? `Change to Return: ${formatMoney(Number(cashReceived) - grandTotal, settings)}`
                    : `Balance Due: ${formatMoney(grandTotal - Number(cashReceived), settings)}`}
                </span>
              )}
            </div>
          )}
          <div className="actions-group">
            <button className="btn-secondary" onClick={saveInvoice} disabled={isSaving}>
              <Save size={15}/> {isSaving ? "Saving..." : "Save Record"}
            </button>
            <button className="btn-primary" onClick={() => setShowPreviewModal(true)}><Printer size={15}/> Print Preview</button>
          </div>
          {message && (
            <div style={{ width: "100%", color: message.startsWith("Saved") ? "#2a7d4f" : "#2563eb", fontSize: 13, fontWeight: 600 }}>
              {message}
            </div>
          )}
        </div>
      </div>


      {/* ── PRINTABLE A4 ── */}
      {!savedInvoice && (
        <PrintableInvoice
          settings={settings}
          invoice={{
            invoiceNumber: invoiceDetails.invNo || "DRAFT",
            date: invoiceDetails.date,
            customer: {
              name: invoiceDetails.customerName,
              location: invoiceDetails.location,
              contact: invoiceDetails.contactNo,
              trn: invoiceDetails.customerTrn
            },
            items: products
              .filter((p) => p.name || p.quantity || p.price)
              .map((p) => ({
                id: p.id,
                name: p.name,
                qty: Number(p.quantity) || 0,
                rate: Number(p.price) || 0,
                vat: Number(p.vat) || 0,
                total: Number(p.total) || 0
              })),
            subtotal: subTotal,
            vatTotal: totalVat,
            discount: Number(invoiceDetails.discount) || 0,
            discountType: invoiceDetails.discountType,
            grandTotal,
            paymentMethod: getPaymentMethod(),
            details: {
              brandName: invoiceDetails.brandName,
              model: invoiceDetails.model,
              totalCntr: invoiceDetails.totalCntr,
              contract: invoiceDetails.contract,
              dnNo: invoiceDetails.dnNo,
              dnDate: invoiceDetails.dnDate,
              srNo: invoiceDetails.srNo,
              srDate: invoiceDetails.srDate,
              lpoNo: invoiceDetails.lpoNo,
              lpoDate: invoiceDetails.lpoDate,
              note: invoiceDetails.note
            }
          }}
        />
      )}

      {/* ── DRAFT PRINT PREVIEW MODAL ── */}
      {showPreviewModal && !savedInvoice && (
        <div className="modal-overlay print-modal-overlay" onClick={() => setShowPreviewModal(false)}>
          <div className="modal-content-wrapper" onClick={(e) => e.stopPropagation()} style={{ maxWidth: "900px" }}>
            <div className="modal-header">
              <h3>Print Preview ({invoiceDetails.invNo || "DRAFT"})</h3>
              <button className="modal-close-btn" onClick={() => setShowPreviewModal(false)}>
                <X size={20} />
              </button>
            </div>
            <div className="modal-body" style={{ padding: "20px", background: "#f5f5f5" }}>
              <div style={{ border: "1px solid #ddd", margin: "0 auto", boxShadow: "0 4px 12px rgba(0,0,0,0.1)", background: "#fff" }}>
                <PrintableInvoice
                  settings={settings}
                  invoice={{
                    invoiceNumber: invoiceDetails.invNo || "DRAFT",
                    date: invoiceDetails.date,
                    customer: {
                      name: invoiceDetails.customerName,
                      location: invoiceDetails.location,
                      contact: invoiceDetails.contactNo,
                      trn: invoiceDetails.customerTrn
                    },
                    items: products
                      .filter((p) => p.name || p.quantity || p.price)
                      .map((p) => ({
                        id: p.id,
                        name: p.name,
                        qty: Number(p.quantity) || 0,
                        rate: Number(p.price) || 0,
                        vat: Number(p.vat) || 0,
                        total: Number(p.total) || 0
                      })),
                    subtotal: subTotal,
                    vatTotal: totalVat,
                    discount: Number(invoiceDetails.discount) || 0,
                    discountType: invoiceDetails.discountType,
                    grandTotal,
                    paymentMethod: getPaymentMethod(),
                    details: {
                      brandName: invoiceDetails.brandName,
                      model: invoiceDetails.model,
                      totalCntr: invoiceDetails.totalCntr,
                      contract: invoiceDetails.contract,
                      dnNo: invoiceDetails.dnNo,
                      dnDate: invoiceDetails.dnDate,
                      srNo: invoiceDetails.srNo,
                      srDate: invoiceDetails.srDate,
                      lpoNo: invoiceDetails.lpoNo,
                      lpoDate: invoiceDetails.lpoDate,
                      note: invoiceDetails.note
                    }
                  }}
                />
              </div>
            </div>
            <div className="modal-footer-actions">
              <button className="btn-secondary" onClick={() => setShowPreviewModal(false)}>
                Close Preview
              </button>
              <button className="btn-primary" onClick={() => window.print()}>
                <Printer size={15}/> Print Now
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── SAVED INVOICE PREVIEW MODAL ── */}
      {savedInvoice && (
        <div className="modal-overlay print-modal-overlay" onClick={() => setSavedInvoice(null)}>
          <div className="modal-content-wrapper" onClick={(e) => e.stopPropagation()} style={{ maxWidth: "900px" }}>
            <div className="modal-header">
              <h3>Invoice Saved Successfully ({savedInvoice.invoiceNumber})</h3>
              <button className="modal-close-btn" onClick={() => setSavedInvoice(null)}>
                <X size={20} />
              </button>
            </div>
            <div className="modal-body" style={{ padding: "20px", background: "#f5f5f5" }}>
              <div style={{ border: "1px solid #ddd", margin: "0 auto", boxShadow: "0 4px 12px rgba(0,0,0,0.1)", background: "#fff" }}>
                <PrintableInvoice invoice={savedInvoice} settings={settings} />
              </div>
            </div>
            <div className="modal-footer-actions">
              <button className="btn-secondary" onClick={() => setSavedInvoice(null)}>
                Close Preview
              </button>
              <button className="btn-primary" onClick={() => window.print()}>
                <Printer size={15}/> Print Invoice (A4)
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default StaffDashboard;
