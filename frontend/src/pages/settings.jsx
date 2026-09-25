import React, { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Save, Store, Receipt, Sliders, Users, Plus, Trash2, Upload, Database, Download, KeyRound, ShieldCheck } from "lucide-react";
import Sidebar from "../components/sidebar";
import { useSettings } from "../context/SettingsContext";
import "./dashboard.css";
import "./settings.css";

const COUNTRY_PRESETS = [
  { country: "United Arab Emirates", code: "AED", symbol: "AED", taxLabel: "VAT", taxRate: 5 },
  { country: "India", code: "INR", symbol: "₹", taxLabel: "GST", taxRate: 18 },
  { country: "United States", code: "USD", symbol: "$", taxLabel: "Sales Tax", taxRate: 0 },
  { country: "Saudi Arabia", code: "SAR", symbol: "SAR", taxLabel: "VAT", taxRate: 15 },
  { country: "Qatar", code: "QAR", symbol: "QAR", taxLabel: "Tax", taxRate: 0 },
  { country: "Oman", code: "OMR", symbol: "OMR", taxLabel: "VAT", taxRate: 5 },
  { country: "Kuwait", code: "KWD", symbol: "KWD", taxLabel: "Tax", taxRate: 0 },
  { country: "Bahrain", code: "BHD", symbol: "BHD", taxLabel: "VAT", taxRate: 10 },
  { country: "United Kingdom", code: "GBP", symbol: "£", taxLabel: "VAT", taxRate: 20 },
  { country: "European Union", code: "EUR", symbol: "€", taxLabel: "VAT", taxRate: 20 },
  { country: "Canada", code: "CAD", symbol: "CA$", taxLabel: "GST/HST", taxRate: 5 },
  { country: "Australia", code: "AUD", symbol: "A$", taxLabel: "GST", taxRate: 10 },
  { country: "Singapore", code: "SGD", symbol: "S$", taxLabel: "GST", taxRate: 9 },
  { country: "Malaysia", code: "MYR", symbol: "RM", taxLabel: "SST", taxRate: 8 },
  { country: "Other", code: "USD", symbol: "$", taxLabel: "Tax", taxRate: 0 }
];

const CURRENCY_PRESETS = [
  { code: "AED", symbol: "AED", label: "UAE Dirham (AED)" },
  { code: "INR", symbol: "₹", label: "Indian Rupee (₹)" },
  { code: "USD", symbol: "$", label: "US Dollar ($)" },
  { code: "EUR", symbol: "€", label: "Euro (€)" },
  { code: "GBP", symbol: "£", label: "British Pound (£)" },
  { code: "SAR", symbol: "SAR", label: "Saudi Riyal (SAR)" },
  { code: "QAR", symbol: "QAR", label: "Qatari Riyal (QAR)" },
  { code: "OMR", symbol: "OMR", label: "Omani Rial (OMR)" },
  { code: "KWD", symbol: "KWD", label: "Kuwaiti Dinar (KWD)" },
  { code: "BHD", symbol: "BHD", label: "Bahraini Dinar (BHD)" },
  { code: "CAD", symbol: "CA$", label: "Canadian Dollar (CA$)" },
  { code: "AUD", symbol: "A$", label: "Australian Dollar (A$)" },
  { code: "SGD", symbol: "S$", label: "Singapore Dollar (S$)" },
  { code: "MYR", symbol: "RM", label: "Malaysian Ringgit (RM)" }
];

const SettingsPage = ({ api, onSettingsSaved }) => {
  const { settings } = useSettings();
  const [form, setForm] = useState(settings);
  const [saving, setSaving] = useState(false);
  const [banner, setBanner] = useState({ type: "", text: "" });

  const [users, setUsers] = useState([]);
  const [newUser, setNewUser] = useState({ name: "", email: "", password: "", role: "staff" });
  const [userLoading, setUserLoading] = useState(false);
  const [resetUserId, setResetUserId] = useState(null);
  const [resetPasswordVal, setResetPasswordVal] = useState("");
  const [totpEnabled, setTotpEnabled] = useState(false);
  const [totpSetup, setTotpSetup] = useState(null);
  const [totpVerifyCode, setTotpVerifyCode] = useState("");
  const [totpDisablePass, setTotpDisablePass] = useState("");
  const [totpMessage, setTotpMessage] = useState({ type: "", text: "" });

  useEffect(() => {
    setForm(settings);
  }, [settings]);

  const loadUsers = async () => {
    try {
      const [data, totpStatus] = await Promise.all([
        api.getUsers(),
        api.getTotpStatus()
      ]);
      setUsers(data);
      if (totpStatus) setTotpEnabled(Boolean(totpStatus.enabled));
    } catch {
      // ignore if not in desktop mode
    }
  };

  useEffect(() => {
    loadUsers();
  }, []);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setForm((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value
    }));
  };

  const handleCountryChange = (e) => {
    const selectedCountry = e.target.value;
    const preset = COUNTRY_PRESETS.find((c) => c.country === selectedCountry);
    setForm((prev) => ({
      ...prev,
      country: selectedCountry,
      ...(preset && selectedCountry !== "Other"
        ? {
            currencyCode: preset.code,
            currencySymbol: preset.symbol,
            taxLabel: preset.taxLabel,
            defaultTaxRate: preset.taxRate
          }
        : {})
    }));
  };

  const handleCurrencyPreset = (e) => {
    const preset = CURRENCY_PRESETS.find((c) => c.code === e.target.value);
    if (preset) {
      setForm((prev) => ({
        ...prev,
        currencyCode: preset.code,
        currencySymbol: preset.symbol
      }));
    }
  };

  const handleLogoUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 512 * 1024) {
      setBanner({ type: "error", text: "Logo file must be under 512 KB." });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setForm((prev) => ({ ...prev, logoDataUrl: String(reader.result || "") }));
    };
    reader.readAsDataURL(file);
  };

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    setSaving(true);
    setBanner({ type: "", text: "" });
    try {
      const updated = await api.updateSettings({
        ...form,
        defaultTaxRate: Number(form.defaultTaxRate) || 0,
        nextInvoiceNumber: Number(form.nextInvoiceNumber) || 1
      });
      onSettingsSaved?.(updated);
      setBanner({ type: "success", text: "Shop settings saved successfully." });
    } catch (err) {
      setBanner({ type: "error", text: err.message || "Failed to save settings." });
    } finally {
      setSaving(false);
    }
  };

  const handleCreateUser = async (e) => {
    e.preventDefault();
    setUserLoading(true);
    setBanner({ type: "", text: "" });
    try {
      await api.createUser(newUser);
      setNewUser({ name: "", email: "", password: "", role: "staff" });
      await loadUsers();
      setBanner({ type: "success", text: "User account created." });
    } catch (err) {
      setBanner({ type: "error", text: err.message || "Failed to create user." });
    } finally {
      setUserLoading(false);
    }
  };

  const handleToggleActive = async (user) => {
    try {
      await api.updateUser(user.id, { active: !user.active });
      await loadUsers();
    } catch (err) {
      setBanner({ type: "error", text: err.message || "Could not update user." });
    }
  };

  const handleDeleteUser = async (id) => {
    if (!window.confirm("Delete this user account?")) return;
    try {
      await api.deleteUser(id);
      await loadUsers();
      setBanner({ type: "success", text: "User deleted." });
    } catch (err) {
      setBanner({ type: "error", text: err.message || "Could not delete user." });
    }
  };

  const handleResetPassword = async (id) => {
    if (!resetPasswordVal.trim()) {
      setBanner({ type: "error", text: "Enter a new password." });
      return;
    }
    try {
      await api.updateUser(id, { password: resetPasswordVal });
      setResetUserId(null);
      setResetPasswordVal("");
      setBanner({ type: "success", text: "Password updated successfully." });
    } catch (err) {
      setBanner({ type: "error", text: err.message || "Could not update password." });
    }
  };

  const handleBackupDb = async () => {
    try {
      const res = await api.backupDatabase();
      if (!res?.canceled) {
        setBanner({ type: "success", text: `Database backed up to ${res.filePath}` });
      }
    } catch (err) {
      setBanner({ type: "error", text: err.message || "Backup failed." });
    }
  };

  const handleRestoreDb = async () => {
    if (!window.confirm("Restoring a backup will replace all current data. Continue?")) return;
    try {
      const res = await api.restoreDatabase();
      if (!res?.canceled) {
        setBanner({ type: "success", text: "Database restored! Reloading..." });
        setTimeout(() => window.location.reload(), 800);
      }
    } catch (err) {
      setBanner({ type: "error", text: err.message || "Restore failed." });
    }
  };

  const handleStartTotpSetup = async () => {
    setTotpMessage({ type: "", text: "" });
    try {
      const { secret, otpAuthUri } = await api.setupTotp();
      const qrDataUrl = await QRCode.toDataURL(otpAuthUri, { width: 180, margin: 1 });
      setTotpSetup({ secret, qrDataUrl });
      setTotpVerifyCode("");
    } catch (err) {
      setTotpMessage({ type: "error", text: err.message || "Could not start OTP setup." });
    }
  };

  const handleEnableTotp = async (e) => {
    e.preventDefault();
    setTotpMessage({ type: "", text: "" });
    try {
      await api.enableTotp(totpVerifyCode);
      setTotpEnabled(true);
      setTotpSetup(null);
      setTotpVerifyCode("");
      setTotpMessage({ type: "success", text: "Owner Login OTP (2FA) enabled!" });
    } catch (err) {
      setTotpMessage({
        type: "error",
        text: `${err.message || "Invalid OTP code."} (Ensure your PC date/time matches your phone: ${new Date().toLocaleString()})`
      });
    }
  };

  const handleDisableTotp = async (e) => {
    e.preventDefault();
    setTotpMessage({ type: "", text: "" });
    try {
      await api.disableTotp(totpDisablePass);
      setTotpEnabled(false);
      setTotpDisablePass("");
      setTotpMessage({ type: "success", text: "Owner Login OTP (2FA) disabled." });
    } catch (err) {
      setTotpMessage({ type: "error", text: err.message || "Could not disable OTP." });
    }
  };

  return (
    <div className="page-layout">
      <Sidebar />
      <div className="page-main">
        <div className="page-header">
          <div>
            <h2 className="page-title">Shop Settings</h2>
            <p className="page-subtitle">Configure your store profile, tax rules, invoice layout, and staff accounts</p>
          </div>
          <button className="btn-primary" onClick={handleSaveSettings} disabled={saving}>
            <Save size={15} /> {saving ? "Saving..." : "Save Settings"}
          </button>
        </div>

        {banner.text && (
          <div className={`settings-banner ${banner.type}`}>{banner.text}</div>
        )}

        <form onSubmit={handleSaveSettings}>
          <div className="settings-grid">
            <div className="settings-card">
              <h3 className="settings-card-title"><Store size={17} /> Business Profile</h3>

              <div className="settings-field">
                <label>Shop / Business Name</label>
                <input name="shopName" value={form.shopName || ""} onChange={handleChange} required />
              </div>

              <div className="settings-field">
                <label>Tagline / Subtitle</label>
                <input name="shopTagline" value={form.shopTagline || ""} onChange={handleChange} placeholder="e.g., Retail & Wholesale Store" />
              </div>

              <div className="settings-field">
                <label>Country (Auto-sets Currency & Tax)</label>
                <select name="country" value={form.country || "United Arab Emirates"} onChange={handleCountryChange}>
                  {COUNTRY_PRESETS.map((c) => (
                    <option key={c.country} value={c.country}>
                      {c.country} ({c.code})
                    </option>
                  ))}
                </select>
              </div>

              <div className="settings-field">
                <label>Address</label>
                <textarea name="address" rows={2} value={form.address || ""} onChange={handleChange} placeholder="Street, City, Country" />
              </div>

              <div className="settings-form-row">
                <div className="settings-field">
                  <label>Phone</label>
                  <input name="phone" value={form.phone || ""} onChange={handleChange} />
                </div>
                <div className="settings-field">
                  <label>Email</label>
                  <input name="email" type="email" value={form.email || ""} onChange={handleChange} />
                </div>
              </div>

              <div className="settings-field">
                <label>Store Logo</label>
                <div className="logo-preview-wrap">
                  {form.logoDataUrl ? (
                    <img src={form.logoDataUrl} alt="Store logo" className="logo-preview-img" />
                  ) : (
                    <div className="logo-preview-img" style={{ display: "flex", alignItems: "center", justifyContent: "center", color: "#2563eb" }}>
                      <Store size={24} />
                    </div>
                  )}
                  <label className="btn-secondary" style={{ cursor: "pointer" }}>
                    <Upload size={14} /> Upload Logo
                    <input type="file" accept="image/*" onChange={handleLogoUpload} hidden />
                  </label>
                  {form.logoDataUrl && (
                    <button
                      type="button"
                      className="btn-secondary"
                      onClick={() => setForm((prev) => ({ ...prev, logoDataUrl: "" }))}
                    >
                      Reset
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div className="settings-card">
              <h3 className="settings-card-title"><Receipt size={17} /> Tax, Currency & Invoice</h3>

              <div className="settings-field">
                <label>Currency Preset</label>
                <select value={form.currencyCode || "AED"} onChange={handleCurrencyPreset}>
                  {CURRENCY_PRESETS.map((c) => (
                    <option key={c.code} value={c.code}>{c.label}</option>
                  ))}
                </select>
              </div>

              <div className="settings-form-row">
                <div className="settings-field">
                  <label>Currency Code</label>
                  <input name="currencyCode" value={form.currencyCode || ""} onChange={handleChange} />
                </div>
                <div className="settings-field">
                  <label>Currency Symbol</label>
                  <input name="currencySymbol" value={form.currencySymbol || ""} onChange={handleChange} />
                </div>
              </div>

              <div className="settings-form-row">
                <div className="settings-field">
                  <label>Tax Label (VAT / GST / Tax)</label>
                  <input name="taxLabel" value={form.taxLabel || ""} onChange={handleChange} />
                </div>
                <div className="settings-field">
                  <label>Default Tax Rate (%)</label>
                  <input name="defaultTaxRate" type="number" min="0" max="100" step="0.1" value={form.defaultTaxRate ?? 5} onChange={handleChange} />
                </div>
              </div>

              <div className="settings-field">
                <label>Tax Registration No. (TRN / GSTIN)</label>
                <input name="taxId" value={form.taxId || ""} onChange={handleChange} placeholder="Optional" />
              </div>

              <div className="settings-form-row">
                <div className="settings-field">
                  <label>Invoice Prefix</label>
                  <input name="invoicePrefix" value={form.invoicePrefix || "INV-"} onChange={handleChange} />
                </div>
                <div className="settings-field">
                  <label>Next Invoice No.</label>
                  <input name="nextInvoiceNumber" type="number" min="1" value={form.nextInvoiceNumber ?? 1} onChange={handleChange} />
                </div>
              </div>

              <div className="settings-field">
                <label>Invoice Print Format</label>
                <select name="printFormat" value={form.printFormat || "a4"} onChange={handleChange}>
                  <option value="a4">A4 Tax Invoice</option>
                  <option value="thermal">80mm Thermal Receipt</option>
                </select>
              </div>

              <div className="settings-field">
                <label>Invoice Footer Note</label>
                <input name="receiptFooter" value={form.receiptFooter || ""} onChange={handleChange} />
              </div>
            </div>
          </div>

          <div className="settings-card" style={{ marginBottom: 24 }}>
            <h3 className="settings-card-title"><Sliders size={17} /> Optional Invoice Modules</h3>

            <label className="settings-toggle">
              <input type="checkbox" name="enableB2BFields" checked={Boolean(form.enableB2BFields)} onChange={handleChange} />
              <div>
                <div className="settings-toggle-title">Enable B2B & Service Reference Fields</div>
                <div className="settings-toggle-desc">Show Brand, Model, Counter, Contract, Delivery Note (DN), Service Report (SR), and LPO fields on invoices.</div>
              </div>
            </label>

            <label className="settings-toggle">
              <input type="checkbox" name="enableWarrantyFields" checked={Boolean(form.enableWarrantyFields)} onChange={handleChange} />
              <div>
                <div className="settings-toggle-title">Enable Serial Number & Warranty Tracking</div>
                <div className="settings-toggle-desc">Show Serial Number and Warranty Months in Product Management and print them on invoices.</div>
              </div>
            </label>

            <label className="settings-toggle">
              <input type="checkbox" name="showArabicLabels" checked={Boolean(form.showArabicLabels)} onChange={handleChange} />
              <div>
                <div className="settings-toggle-title">Show Bilingual (English / Arabic) Invoice Headers</div>
                <div className="settings-toggle-desc">Include Arabic labels on printed tax invoices (useful for GCC / UAE businesses).</div>
              </div>
            </label>
          </div>
        </form>

        <div className="settings-card">
          <div className="users-header">
            <h3 className="settings-card-title" style={{ border: "none", margin: 0, padding: 0 }}>
              <Users size={17} /> Staff & User Accounts
            </h3>
          </div>

          <form onSubmit={handleCreateUser} className="user-inline-form">
            <input
              placeholder="Full Name"
              value={newUser.name}
              onChange={(e) => setNewUser((p) => ({ ...p, name: e.target.value }))}
              required
            />
            <input
              type="email"
              placeholder="Email (e.g. cashier@shop.com)"
              value={newUser.email}
              onChange={(e) => setNewUser((p) => ({ ...p, email: e.target.value }))}
              required
            />
            <input
              type="password"
              placeholder="Password"
              value={newUser.password}
              onChange={(e) => setNewUser((p) => ({ ...p, password: e.target.value }))}
              required
            />
            <select
              value={newUser.role}
              onChange={(e) => setNewUser((p) => ({ ...p, role: e.target.value }))}
            >
              <option value="staff">Staff</option>
              <option value="owner">Owner</option>
            </select>
            <button type="submit" className="btn-primary" disabled={userLoading}>
              <Plus size={14} /> Add User
            </button>
          </form>

          <div className="table-scroll">
            <table className="products-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Role</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id}>
                    <td style={{ fontWeight: 600 }}>{u.name}</td>
                    <td>{u.email}</td>
                    <td style={{ textTransform: "capitalize" }}>{u.role}</td>
                    <td>
                      <button
                        type="button"
                        className={`status-badge ${u.active ? "active" : "voided"}`}
                        style={{ border: "none", cursor: "pointer" }}
                        onClick={() => handleToggleActive(u)}
                      >
                        {u.active ? "Active" : "Disabled"}
                      </button>
                    </td>
                    <td>
                      <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                        {resetUserId === u.id ? (
                          <>
                            <input
                              type="password"
                              placeholder="New password"
                              value={resetPasswordVal}
                              onChange={(e) => setResetPasswordVal(e.target.value)}
                              style={{ padding: "4px 8px", border: "1px solid #ddd", borderRadius: 6, fontSize: 12, width: 120 }}
                            />
                            <button type="button" className="btn-primary" style={{ padding: "4px 8px", fontSize: 12 }} onClick={() => handleResetPassword(u.id)}>
                              Save
                            </button>
                            <button type="button" className="btn-secondary" style={{ padding: "4px 8px", fontSize: 12 }} onClick={() => { setResetUserId(null); setResetPasswordVal(""); }}>
                              Cancel
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            className="action-btn edit-btn"
                            onClick={() => { setResetUserId(u.id); setResetPasswordVal(""); }}
                            title="Reset password"
                          >
                            <KeyRound size={15} />
                          </button>
                        )}
                        <button
                          type="button"
                          className="action-btn delete-btn"
                          onClick={() => handleDeleteUser(u.id)}
                          title="Delete user"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="settings-card" style={{ marginTop: 24 }}>
          <h3 className="settings-card-title"><ShieldCheck size={17} /> Owner Login OTP (Two-Factor Authentication)</h3>
          <p style={{ fontSize: 13, color: "#666", marginBottom: 14 }}>
            Status: <strong style={{ color: totpEnabled ? "#2a7d4f" : "#64748b" }}>{totpEnabled ? "Enabled (Authenticator App)" : "Disabled"}</strong>
            {" "}— Only the Owner account is prompted for a 6-digit OTP at login.
          </p>

          {totpMessage.text && (
            <div className={`settings-banner ${totpMessage.type}`} style={{ marginBottom: 14 }}>
              {totpMessage.text}
            </div>
          )}

          {!totpEnabled && !totpSetup && (
            <button type="button" className="btn-primary" onClick={handleStartTotpSetup}>
              <ShieldCheck size={15} /> Setup Owner Authenticator OTP
            </button>
          )}

          {!totpEnabled && totpSetup && (
            <form onSubmit={handleEnableTotp} style={{ display: "flex", gap: 20, flexWrap: "wrap", alignItems: "center", background: "#f8fafc", padding: 16, borderRadius: 10, border: "1px solid #e2e8f0" }}>
              <img src={totpSetup.qrDataUrl} alt="Authenticator QR Code" style={{ width: 160, height: 160, borderRadius: 8, background: "#fff", padding: 6, border: "1px solid #e2e8f0" }} />
              <div style={{ flex: 1, minWidth: 240 }}>
                <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 6 }}>1. Scan QR code in Google Authenticator / Authy</div>
                <div style={{ fontSize: 12, color: "#555", marginBottom: 10 }}>
                  Or enter manual key: <code style={{ background: "#eff6ff", color: "#2563eb", padding: "2px 6px", borderRadius: 4, fontWeight: 700 }}>{totpSetup.secret}</code>
                </div>
                <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 6 }}>2. Enter 6-digit code to activate:</div>
                <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    placeholder="123456"
                    value={totpVerifyCode}
                    onChange={(e) => setTotpVerifyCode(e.target.value.replace(/\D/g, ""))}
                    style={{ padding: "8px 12px", border: "1.5px solid #e2e8f0", borderRadius: 8, width: 130, fontSize: 14, letterSpacing: 2 }}
                    required
                  />
                  <button type="submit" className="btn-primary">Verify & Enable</button>
                  <button type="button" className="btn-secondary" onClick={() => setTotpSetup(null)}>Cancel</button>
                </div>
              </div>
            </form>
          )}

          {totpEnabled && (
            <form onSubmit={handleDisableTotp} style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
              <input
                type="password"
                placeholder="Enter Owner password to disable OTP"
                value={totpDisablePass}
                onChange={(e) => setTotpDisablePass(e.target.value)}
                style={{ padding: "8px 12px", border: "1.5px solid #e2e8f0", borderRadius: 8, minWidth: 240, fontSize: 13 }}
                required
              />
              <button type="submit" className="btn-danger">Disable Owner OTP</button>
            </form>
          )}
        </div>

        <div className="settings-card" style={{ marginTop: 24 }}>
          <h3 className="settings-card-title"><Database size={17} /> Database Backup & Restore</h3>
          <p style={{ fontSize: 13, color: "#666", marginBottom: 14 }}>
            Save a copy of your local SQLite database for safekeeping or restore from a previous backup file.
          </p>
          <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
            <button type="button" className="btn-primary" onClick={handleBackupDb}>
              <Download size={15} /> Backup Database
            </button>
            <button type="button" className="btn-secondary" onClick={handleRestoreDb}>
              <Upload size={15} /> Restore Backup
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SettingsPage;
