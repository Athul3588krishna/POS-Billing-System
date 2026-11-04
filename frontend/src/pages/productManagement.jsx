import React, { useEffect, useState, useMemo } from "react";
import Sidebar from "../components/sidebar";
import { createApi, readSession } from "../api/client";
import { useSettings } from "../context/SettingsContext";
import { exportToCsv } from "../utils/reports";
import "./productManagement.css";
import { Plus, Edit2, Trash2, X, Download } from "lucide-react";

const ProductManagement = ({ onRefresh }) => {
  const { settings } = useSettings();
  const session = readSession();
  const api = useMemo(() => (session ? createApi(session) : null), [session?.token]);

  const currency = settings?.currencySymbol || settings?.currencyCode || "AED";
  const taxLabel = settings?.taxLabel || "VAT";
  const defaultTax = String(settings?.defaultTaxRate ?? 5);

  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [deleteConfirm, setDeleteConfirm] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All");

  const [formData, setFormData] = useState({
    name: "",
    sku: "",
    category: "General",
    price: "",
    stock: "0",
    vat: defaultTax,
    vatApplicable: true,
    serialNumber: "",
    warrantyMonths: "0"
  });

  const loadProducts = async () => {
    if (!api) return;
    setLoading(true);
    setError("");
    try {
      const data = await api.getProducts();
      setProducts(data);
    } catch (err) {
      setError(err.message || "Failed to load products");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProducts();
  }, []);

  const handleInputChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData(prev => ({ ...prev, [name]: type === "checkbox" ? checked : value }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!api) return;

    const { name, sku, category, price, stock, vat, vatApplicable, serialNumber, warrantyMonths } = formData;
    if (!name || price === "") {
      setError("Product name and price are required");
      return;
    }

    setLoading(true);
    setError("");
    try {
      const payload = {
        name,
        sku,
        category: category || "General",
        price: parseFloat(price),
        stock: parseInt(stock, 10) || 0,
        vat: parseFloat(vat) || 0,
        vatApplicable: Boolean(vatApplicable),
        serialNumber: serialNumber || "",
        warrantyMonths: parseInt(warrantyMonths, 10) || 0
      };

      if (editingId) {
        await api.updateProduct(editingId, payload);
      } else {
        await api.createProduct(payload);
      }
      resetForm();
      setShowModal(false);
      await loadProducts();
      await onRefresh?.();
    } catch (err) {
      setError(err.message || "Failed to save product");
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = (product) => {
    setFormData({
      name: product.name,
      sku: product.sku || "",
      category: product.category || "General",
      price: product.price,
      stock: product.stock ?? 0,
      vat: product.vat ?? defaultTax,
      vatApplicable: product.vatApplicable !== false,
      serialNumber: product.serialNumber || "",
      warrantyMonths: product.warrantyMonths ?? 0
    });
    setEditingId(product._id || product.id);
    setShowModal(true);
  };

  const handleDelete = async (id) => {
    if (!api) return;
    setLoading(true);
    setError("");
    try {
      await api.deleteProduct(id);
      setDeleteConfirm(null);
      await loadProducts();
      await onRefresh?.();
    } catch (err) {
      setError(err.message || "Failed to delete product");
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    setFormData({
      name: "",
      sku: "",
      category: "General",
      price: "",
      stock: "0",
      vat: defaultTax,
      vatApplicable: true,
      serialNumber: "",
      warrantyMonths: "0"
    });
    setEditingId(null);
    setError("");
  };

  const categories = useMemo(() => {
    const set = new Set(products.map((p) => p.category || "General"));
    return ["All", ...Array.from(set).sort()];
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return products.filter((p) => {
      const matchesCat = categoryFilter === "All" || (p.category || "General") === categoryFilter;
      const matchesSearch =
        !q ||
        (p.name || "").toLowerCase().includes(q) ||
        (p.sku || "").toLowerCase().includes(q);
      return matchesCat && matchesSearch;
    });
  }, [products, searchTerm, categoryFilter]);

  const handleExportCsv = () => {
    exportToCsv(
      `products-${new Date().toISOString().slice(0, 10)}.csv`,
      ["Name", "SKU", "Category", `Price (${currency})`, "Stock", `${taxLabel} (%)`, "Tax Applicable"],
      filteredProducts.map((p) => [
        p.name,
        p.sku || "",
        p.category || "General",
        Number(p.price || 0).toFixed(2),
        p.stock || 0,
        p.vat ?? 5,
        p.vatApplicable !== false ? "Yes" : "No"
      ])
    );
  };

  const handleAddNew = () => {
    resetForm();
    setShowModal(true);
  };

  return (
    <div className="page-layout">
      <Sidebar />
      <div className="page-main">
        <div className="page-header">
          <div>
            <h2 className="page-title">Product Management</h2>
            <p className="page-subtitle">Add, edit, or remove products from your inventory</p>
          </div>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <button className="btn-secondary" onClick={handleExportCsv} disabled={filteredProducts.length === 0}>
              <Download size={16} /> Export CSV
            </button>
            <button className="add-btn" onClick={handleAddNew}>
              <Plus size={18} /> Add Product
            </button>
          </div>
        </div>

        <div className="card" style={{ marginBottom: 16, display: "flex", gap: 12, flexWrap: "wrap", alignItems: "center" }}>
          <input
            type="text"
            placeholder="Search by product name or SKU..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            style={{ flex: 1, minWidth: 220, padding: "9px 12px", border: "1.5px solid #e2e8f0", borderRadius: 8, fontSize: 13 }}
          />
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            style={{ padding: "9px 12px", border: "1.5px solid #e2e8f0", borderRadius: 8, fontSize: 13 }}
          >
            {categories.map((cat) => (
              <option key={cat} value={cat}>{cat === "All" ? "All Categories" : cat}</option>
            ))}
          </select>
        </div>

        {error && (
          <div className="error-banner">
            <span>{error}</span>
            <button onClick={() => setError("")}><X size={16} /></button>
          </div>
        )}

        {loading && <div className="loading-bar">Loading...</div>}

        <div className="card">
          <div className="table-scroll">
            <table className="products-table">
              <thead>
                <tr>
                  <th>Product Name</th>
                  <th>SKU</th>
                  <th>Category</th>
                  <th>Price ({currency})</th>
                  <th>Stock</th>
                  <th>{taxLabel} (%)</th>
                  {settings?.enableWarrantyFields && <th>Warranty</th>}
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredProducts.length === 0 ? (
                  <tr>
                    <td colSpan={settings?.enableWarrantyFields ? 8 : 7} style={{ textAlign: "center", padding: "30px", color: "#999" }}>
                      {products.length === 0 ? 'No products yet. Click "Add Product" to create one.' : "No products match your search."}
                    </td>
                  </tr>
                ) : (
                  filteredProducts.map(product => (
                    <tr key={product._id || product.id}>
                      <td style={{ fontWeight: 600 }}>
                        {product.name}
                        {settings?.enableWarrantyFields && product.serialNumber && (
                          <div style={{ fontSize: 11, color: "#777" }}>S/N: {product.serialNumber}</div>
                        )}
                      </td>
                      <td>{product.sku || "—"}</td>
                      <td>{product.category}</td>
                      <td>{parseFloat(product.price).toFixed(2)}</td>
                      <td style={{ fontWeight: 600, color: product.stock < 10 ? "#2563eb" : "#2a7d4f" }}>
                        {product.stock || 0}
                      </td>
                      <td>{product.vatApplicable !== false ? `${product.vat ?? 5}%` : "Exempt"}</td>
                      {settings?.enableWarrantyFields && (
                        <td>{product.warrantyMonths > 0 ? `${product.warrantyMonths} mo` : "—"}</td>
                      )}
                      <td>
                        <div className="action-buttons">
                          <button
                            className="action-btn edit-btn"
                            onClick={() => handleEdit(product)}
                            title="Edit product">
                            <Edit2 size={16} />
                          </button>
                          <button
                            className="action-btn delete-btn"
                            onClick={() => setDeleteConfirm(product._id || product.id)}
                            title="Delete product">
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {showModal && (
        <div className="modal-overlay" onClick={() => !loading && setShowModal(false)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3>{editingId ? "Edit Product" : "Add New Product"}</h3>
              <button className="modal-close" onClick={() => !loading && setShowModal(false)}>
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSave} className="modal-form">
              <div className="form-group">
                <label htmlFor="name">Product Name *</label>
                <input
                  id="name"
                  type="text"
                  name="name"
                  placeholder="e.g., Wireless Mouse, Coffee Beans"
                  value={formData.name}
                  onChange={handleInputChange}
                  required
                />
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label htmlFor="sku">SKU / Barcode</label>
                  <input
                    id="sku"
                    type="text"
                    name="sku"
                    placeholder="e.g., SKU-001"
                    value={formData.sku}
                    onChange={handleInputChange}
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="category">Category</label>
                  <input
                    id="category"
                    type="text"
                    name="category"
                    placeholder="e.g., Electronics"
                    value={formData.category}
                    onChange={handleInputChange}
                  />
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label htmlFor="price">Price ({currency}) *</label>
                  <input
                    id="price"
                    type="number"
                    name="price"
                    placeholder="0.00"
                    step="0.01"
                    min="0"
                    value={formData.price}
                    onChange={handleInputChange}
                    required
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="stock">Stock Quantity</label>
                  <input
                    id="stock"
                    type="number"
                    name="stock"
                    placeholder="0"
                    step="1"
                    min="0"
                    value={formData.stock}
                    onChange={handleInputChange}
                  />
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label htmlFor="vat">{taxLabel} (%)</label>
                  <input
                    id="vat"
                    type="number"
                    name="vat"
                    placeholder={defaultTax}
                    step="0.1"
                    min="0"
                    max="100"
                    value={formData.vat}
                    onChange={handleInputChange}
                    disabled={!formData.vatApplicable}
                  />
                </div>

                <div className="form-group" style={{ justifyContent: "flex-end" }}>
                  <label style={{ display: "flex", alignItems: "center", gap: 8, cursor: "pointer", marginTop: 22 }}>
                    <input
                      type="checkbox"
                      name="vatApplicable"
                      checked={Boolean(formData.vatApplicable)}
                      onChange={handleInputChange}
                    />
                    <span>{taxLabel} Applicable</span>
                  </label>
                </div>
              </div>

              {settings?.enableWarrantyFields && (
                <div className="form-row">
                  <div className="form-group">
                    <label htmlFor="serialNumber">Serial Number</label>
                    <input
                      id="serialNumber"
                      type="text"
                      name="serialNumber"
                      placeholder="Optional"
                      value={formData.serialNumber}
                      onChange={handleInputChange}
                    />
                  </div>
                  <div className="form-group">
                    <label htmlFor="warrantyMonths">Warranty (Months)</label>
                    <input
                      id="warrantyMonths"
                      type="number"
                      name="warrantyMonths"
                      min="0"
                      value={formData.warrantyMonths}
                      onChange={handleInputChange}
                    />
                  </div>
                </div>
              )}

              <div className="modal-actions">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setShowModal(false)}
                  disabled={loading}>
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn-primary"
                  disabled={loading}>
                  {loading ? "Saving..." : editingId ? "Update Product" : "Add Product"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {deleteConfirm && (
        <div className="modal-overlay" onClick={() => setDeleteConfirm(null)}>
          <div className="modal confirm-modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Delete Product</h3>
            </div>
            <p className="confirm-text">Are you sure you want to delete this product? This action cannot be undone.</p>
            <div className="modal-actions">
              <button
                className="btn-secondary"
                onClick={() => setDeleteConfirm(null)}
                disabled={loading}>
                Cancel
              </button>
              <button
                className="btn-danger"
                onClick={() => handleDelete(deleteConfirm)}
                disabled={loading}>
                {loading ? "Deleting..." : "Delete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ProductManagement;
