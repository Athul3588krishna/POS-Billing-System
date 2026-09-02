const { hashPassword, verifyPassword, runTransaction } = require("../db");
const { generateTotpSecret, verifyTotpCode, buildOtpAuthUri } = require("../utils/totp");

function addMonths(date, months) {
  const result = new Date(date);
  result.setMonth(result.getMonth() + months);
  return result;
}

function mapSettings(row) {
  return {
    shopName: row.shop_name,
    shopTagline: row.shop_tagline,
    country: row.country || "United Arab Emirates",
    address: row.address,
    phone: row.phone,
    email: row.email,
    taxLabel: row.tax_label,
    taxId: row.tax_id,
    defaultTaxRate: Number(row.default_tax_rate),
    currencyCode: row.currency_code,
    currencySymbol: row.currency_symbol,
    invoicePrefix: row.invoice_prefix,
    nextInvoiceNumber: Number(row.next_invoice_number),
    enableB2BFields: Boolean(row.enable_b2b_fields),
    enableWarrantyFields: Boolean(row.enable_warranty_fields),
    showArabicLabels: Boolean(row.show_arabic_labels),
    receiptFooter: row.receipt_footer,
    logoDataUrl: row.logo_data_url,
    printFormat: row.print_format || "a4"
  };
}

function mapProduct(row) {
  return {
    _id: String(row.id),
    id: row.id,
    name: row.name,
    sku: row.sku,
    price: Number(row.price),
    stock: Number(row.stock),
    category: row.category,
    vat: Number(row.vat),
    vatApplicable: Boolean(row.vat_applicable),
    serialNumber: row.serial_number,
    warrantyMonths: Number(row.warranty_months),
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

function mapInvoice(row, items) {
  let details = {};
  try {
    details = JSON.parse(row.details_json || "{}");
  } catch {
    details = {};
  }

  return {
    _id: String(row.id),
    id: row.id,
    invoiceNumber: row.invoice_number,
    date: row.date,
    customer: {
      name: row.customer_name,
      location: row.customer_location,
      contact: row.customer_contact,
      trn: row.customer_trn
    },
    items: items.map((item) => ({
      _id: String(item.id),
      id: item.id,
      productId: item.product_id ? String(item.product_id) : null,
      name: item.name,
      qty: Number(item.qty),
      rate: Number(item.rate),
      serialNumber: item.serial_number,
      warrantyMonths: Number(item.warranty_months),
      warrantyUntil: item.warranty_until,
      vat: Number(item.vat),
      total: Number(item.total)
    })),
    subtotal: Number(row.subtotal),
    vatTotal: Number(row.vat_total),
    discount: Number(row.discount),
    discountType: row.discount_type,
    grandTotal: Number(row.grand_total),
    paymentMethod: row.payment_method,
    status: row.status,
    details,
    createdAt: row.created_at
  };
}

function createPosService(db) {
  const requireOwner = (user) => {
    if (!user || user.role !== "owner") {
      throw new Error("You do not have permission for this action");
    }
  };

  return {
    login({ email, password, role, otp }) {
      const normalizedEmail = String(email || "").trim().toLowerCase();
      if (!normalizedEmail || !password) {
        throw new Error("Email and password are required");
      }

      const user = db.prepare(`SELECT * FROM users WHERE LOWER(email) = ?`).get(normalizedEmail);
      if (!user || !user.active || !verifyPassword(password, user.password_hash)) {
        throw new Error("Invalid email or password");
      }

      if (role && user.role !== role) {
        throw new Error(`This account is registered as ${user.role}`);
      }

      if (user.role === "owner" && user.totp_enabled === 1 && user.totp_secret) {
        if (!otp) {
          return {
            requiresOtp: true,
            email: user.email,
            role: user.role
          };
        }
        if (!verifyTotpCode(user.totp_secret, otp)) {
          throw new Error("Invalid or expired 6-digit OTP code");
        }
      }

      return {
        token: `desktop-session-${user.id}`,
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role
        }
      };
    },

    getOwnerTotpStatus(currentUser) {
      requireOwner(currentUser);
      const row = db.prepare(`SELECT totp_enabled, totp_secret FROM users WHERE id = ?`).get(Number(currentUser.id));
      return {
        enabled: Boolean(row?.totp_enabled),
        hasSecret: Boolean(row?.totp_secret)
      };
    },

    setupOwnerTotp(currentUser) {
      requireOwner(currentUser);
      const user = db.prepare(`SELECT email FROM users WHERE id = ?`).get(Number(currentUser.id));
      const settings = db.prepare(`SELECT shop_name FROM settings WHERE id = 1`).get();
      const secret = generateTotpSecret();
      db.prepare(`UPDATE users SET totp_secret = ?, totp_enabled = 0 WHERE id = ?`).run(secret, Number(currentUser.id));
      return {
        secret,
        otpAuthUri: buildOtpAuthUri({
          secret,
          accountName: user?.email || "owner@pos.com",
          issuer: settings?.shop_name || "POS Billing System"
        })
      };
    },

    enableOwnerTotp(currentUser, otp) {
      requireOwner(currentUser);
      const row = db.prepare(`SELECT totp_secret FROM users WHERE id = ?`).get(Number(currentUser.id));
      if (!row?.totp_secret) {
        throw new Error("Generate a setup key first");
      }
      if (!verifyTotpCode(row.totp_secret, otp)) {
        throw new Error("Invalid OTP code. Check your authenticator app and try again.");
      }
      db.prepare(`UPDATE users SET totp_enabled = 1 WHERE id = ?`).run(Number(currentUser.id));
      return { enabled: true };
    },

    disableOwnerTotp(currentUser, password) {
      requireOwner(currentUser);
      const row = db.prepare(`SELECT password_hash FROM users WHERE id = ?`).get(Number(currentUser.id));
      if (!row || !verifyPassword(password, row.password_hash)) {
        throw new Error("Incorrect password");
      }
      db.prepare(`UPDATE users SET totp_enabled = 0, totp_secret = '' WHERE id = ?`).run(Number(currentUser.id));
      return { enabled: false };
    },

    getSettings() {
      const row = db.prepare(`SELECT * FROM settings WHERE id = 1`).get();
      return mapSettings(row);
    },

    updateSettings(currentUser, payload) {
      requireOwner(currentUser);
      const current = db.prepare(`SELECT * FROM settings WHERE id = 1`).get();

      const nextPrefix = String(payload.invoicePrefix ?? current.invoice_prefix).trim() || "INV-";
      const nextNum = Math.max(parseInt(payload.nextInvoiceNumber ?? current.next_invoice_number, 10) || 1, 1);
      const defaultTaxRate = Math.min(Math.max(Number(payload.defaultTaxRate ?? current.default_tax_rate) || 0, 0), 100);

      db.prepare(`
        UPDATE settings SET
          shop_name = ?,
          shop_tagline = ?,
          country = ?,
          address = ?,
          phone = ?,
          email = ?,
          tax_label = ?,
          tax_id = ?,
          default_tax_rate = ?,
          currency_code = ?,
          currency_symbol = ?,
          invoice_prefix = ?,
          next_invoice_number = ?,
          enable_b2b_fields = ?,
          enable_warranty_fields = ?,
          show_arabic_labels = ?,
          receipt_footer = ?,
          logo_data_url = ?,
          print_format = ?,
          updated_at = datetime('now')
        WHERE id = 1
      `).run(
        String(payload.shopName ?? current.shop_name).trim() || "My Store",
        String(payload.shopTagline ?? current.shop_tagline).trim(),
        String(payload.country ?? current.country ?? "United Arab Emirates").trim(),
        String(payload.address ?? current.address).trim(),
        String(payload.phone ?? current.phone).trim(),
        String(payload.email ?? current.email).trim(),
        String(payload.taxLabel ?? current.tax_label).trim() || "VAT",
        String(payload.taxId ?? current.tax_id).trim(),
        defaultTaxRate,
        String(payload.currencyCode ?? current.currency_code).trim() || "AED",
        String(payload.currencySymbol ?? current.currency_symbol).trim() || "AED",
        nextPrefix,
        nextNum,
        payload.enableB2BFields !== undefined ? (payload.enableB2BFields ? 1 : 0) : current.enable_b2b_fields,
        payload.enableWarrantyFields !== undefined ? (payload.enableWarrantyFields ? 1 : 0) : current.enable_warranty_fields,
        payload.showArabicLabels !== undefined ? (payload.showArabicLabels ? 1 : 0) : current.show_arabic_labels,
        String(payload.receiptFooter ?? current.receipt_footer).trim(),
        payload.logoDataUrl !== undefined ? String(payload.logoDataUrl) : current.logo_data_url,
        payload.printFormat === "thermal" ? "thermal" : (payload.printFormat === "a4" ? "a4" : (current.print_format || "a4"))
      );

      return this.getSettings();
    },

    getUsers(currentUser) {
      requireOwner(currentUser);
      const rows = db.prepare(`SELECT id, name, email, role, active, created_at FROM users ORDER BY id ASC`).all();
      return rows.map((r) => ({
        id: r.id,
        name: r.name,
        email: r.email,
        role: r.role,
        active: Boolean(r.active),
        createdAt: r.created_at
      }));
    },

    createUser(currentUser, { name, email, password, role = "staff" }) {
      requireOwner(currentUser);
      const cleanName = String(name || "").trim();
      const cleanEmail = String(email || "").trim().toLowerCase();
      if (!cleanName || !cleanEmail || !password) {
        throw new Error("Name, email, and password are required");
      }
      if (!["owner", "staff"].includes(role)) {
        throw new Error("Invalid role");
      }

      const existing = db.prepare(`SELECT id FROM users WHERE LOWER(email) = ?`).get(cleanEmail);
      if (existing) {
        throw new Error("A user with this email already exists");
      }

      const result = db.prepare(`
        INSERT INTO users (name, email, password_hash, role, active)
        VALUES (?, ?, ?, ?, 1)
      `).run(cleanName, cleanEmail, hashPassword(password), role);

      const created = db.prepare(`SELECT id, name, email, role, active, created_at FROM users WHERE id = ?`).get(result.lastInsertRowid);
      return { ...created, active: Boolean(created.active) };
    },

    updateUser(currentUser, id, { name, password, role, active }) {
      requireOwner(currentUser);
      const userId = Number(id);
      const existing = db.prepare(`SELECT * FROM users WHERE id = ?`).get(userId);
      if (!existing) throw new Error("User not found");

      const nextRole = role && ["owner", "staff"].includes(role) ? role : existing.role;
      const nextActive = active !== undefined ? (active ? 1 : 0) : existing.active;

      if (existing.role === "owner" && (nextRole !== "owner" || nextActive === 0)) {
        const activeOwners = db.prepare(`SELECT COUNT(*) AS count FROM users WHERE role = 'owner' AND active = 1`).get().count;
        if (activeOwners <= 1) {
          throw new Error("Cannot deactivate or demote the last active owner");
        }
      }

      const nextHash = password ? hashPassword(password) : existing.password_hash;
      const nextName = name !== undefined ? String(name).trim() || existing.name : existing.name;

      db.prepare(`
        UPDATE users SET name = ?, password_hash = ?, role = ?, active = ? WHERE id = ?
      `).run(nextName, nextHash, nextRole, nextActive, userId);

      const updated = db.prepare(`SELECT id, name, email, role, active, created_at FROM users WHERE id = ?`).get(userId);
      return { ...updated, active: Boolean(updated.active) };
    },

    deleteUser(currentUser, id) {
      requireOwner(currentUser);
      const userId = Number(id);
      if (currentUser.id === userId) {
        throw new Error("You cannot delete your own active account");
      }
      const existing = db.prepare(`SELECT * FROM users WHERE id = ?`).get(userId);
      if (!existing) throw new Error("User not found");

      if (existing.role === "owner") {
        const activeOwners = db.prepare(`SELECT COUNT(*) AS count FROM users WHERE role = 'owner' AND active = 1`).get().count;
        if (activeOwners <= 1) {
          throw new Error("Cannot delete the last owner account");
        }
      }

      db.prepare(`DELETE FROM users WHERE id = ?`).run(userId);
      return { message: "User deleted successfully" };
    },

    getProducts() {
      const rows = db.prepare(`SELECT * FROM products ORDER BY id DESC`).all();
      return rows.map(mapProduct);
    },

    createProduct(currentUser, payload) {
      requireOwner(currentUser);
      const name = String(payload.name || "").trim();
      const price = Number(payload.price);
      const stock = Number(payload.stock ?? 0);
      const warrantyMonths = Number(payload.warrantyMonths ?? 0);
      const vat = payload.vat !== undefined ? Number(payload.vat) : 5;

      if (!name || !Number.isFinite(price) || price < 0) {
        throw new Error("Valid product name and price are required");
      }
      if (!Number.isFinite(stock) || stock < 0 || !Number.isFinite(warrantyMonths) || warrantyMonths < 0) {
        throw new Error("Invalid stock or warranty period");
      }

      const result = db.prepare(`
        INSERT INTO products (name, sku, price, stock, category, vat, vat_applicable, serial_number, warranty_months)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        name,
        String(payload.sku || "").trim(),
        price,
        Math.floor(stock),
        String(payload.category || "General").trim() || "General",
        Math.min(Math.max(Number.isFinite(vat) ? vat : 5, 0), 100),
        payload.vatApplicable !== false ? 1 : 0,
        String(payload.serialNumber || "").trim(),
        Math.floor(warrantyMonths)
      );

      const created = db.prepare(`SELECT * FROM products WHERE id = ?`).get(result.lastInsertRowid);
      return mapProduct(created);
    },

    updateProduct(currentUser, id, payload) {
      requireOwner(currentUser);
      const productId = Number(id);
      const existing = db.prepare(`SELECT * FROM products WHERE id = ?`).get(productId);
      if (!existing) throw new Error("Product not found");

      const price = payload.price !== undefined ? Number(payload.price) : existing.price;
      const stock = payload.stock !== undefined ? Number(payload.stock) : existing.stock;
      const warrantyMonths = payload.warrantyMonths !== undefined ? Number(payload.warrantyMonths) : existing.warranty_months;
      const vat = payload.vat !== undefined ? Number(payload.vat) : existing.vat;

      if (!Number.isFinite(price) || price < 0) throw new Error("Invalid price");
      if (!Number.isFinite(stock) || stock < 0) throw new Error("Invalid stock");
      if (!Number.isFinite(warrantyMonths) || warrantyMonths < 0) throw new Error("Invalid warranty period");

      db.prepare(`
        UPDATE products SET
          name = ?,
          sku = ?,
          price = ?,
          stock = ?,
          category = ?,
          vat = ?,
          vat_applicable = ?,
          serial_number = ?,
          warranty_months = ?,
          updated_at = datetime('now')
        WHERE id = ?
      `).run(
        payload.name !== undefined ? String(payload.name).trim() || existing.name : existing.name,
        payload.sku !== undefined ? String(payload.sku).trim() : existing.sku,
        price,
        Math.floor(stock),
        payload.category !== undefined ? String(payload.category).trim() || "General" : existing.category,
        Math.min(Math.max(Number.isFinite(vat) ? vat : existing.vat, 0), 100),
        payload.vatApplicable !== undefined ? (payload.vatApplicable ? 1 : 0) : existing.vat_applicable,
        payload.serialNumber !== undefined ? String(payload.serialNumber).trim() : existing.serial_number,
        Math.floor(warrantyMonths),
        productId
      );

      const updated = db.prepare(`SELECT * FROM products WHERE id = ?`).get(productId);
      return mapProduct(updated);
    },

    deleteProduct(currentUser, id) {
      requireOwner(currentUser);
      const result = db.prepare(`DELETE FROM products WHERE id = ?`).run(Number(id));
      if (result.changes === 0) throw new Error("Product not found");
      return { message: "Product deleted successfully" };
    },

    getInvoices() {
      const invoices = db.prepare(`SELECT * FROM invoices ORDER BY date DESC, id DESC`).all();
      const allItems = db.prepare(`SELECT * FROM invoice_items ORDER BY id ASC`).all();
      const itemsByInvoice = new Map();
      for (const item of allItems) {
        if (!itemsByInvoice.has(item.invoice_id)) {
          itemsByInvoice.set(item.invoice_id, []);
        }
        itemsByInvoice.get(item.invoice_id).push(item);
      }
      return invoices.map((inv) => mapInvoice(inv, itemsByInvoice.get(inv.id) || []));
    },

    createInvoice(currentUser, payload) {
      if (!currentUser) throw new Error("Authentication required");

      return runTransaction(db, () => {
        const {
          items = [],
          customer = {},
          discount = 0,
          discountType = "flat",
          paymentMethod = "Cash",
          details = {},
          date
        } = payload || {};

        if (!Array.isArray(items) || items.length === 0) {
          throw new Error("At least one invoice item is required");
        }

        const settings = db.prepare(`SELECT * FROM settings WHERE id = 1`).get();
        const invoiceDateObj = date ? new Date(date) : new Date();
        const validDate = Number.isNaN(invoiceDateObj.getTime()) ? new Date() : invoiceDateObj;
        const invoiceDateIso = validDate.toISOString();

        const getProductStmt = db.prepare(`SELECT * FROM products WHERE id = ?`);
        const deductStockStmt = db.prepare(`
          UPDATE products SET stock = stock - ?, updated_at = datetime('now')
          WHERE id = ? AND stock >= ?
        `);

        let subtotal = 0;
        let vatTotal = 0;
        const computedItems = [];

        for (const item of items) {
          const productId = Number(item.productId);
          const qty = Number(item.qty);
          const product = getProductStmt.get(productId);

          if (!product) {
            throw new Error("Product not found");
          }
          if (!Number.isFinite(qty) || qty <= 0) {
            throw new Error(`Invalid quantity for ${product.name}`);
          }

          const stockResult = deductStockStmt.run(qty, productId, qty);
          if (stockResult.changes === 0) {
            throw new Error(`Insufficient stock for ${product.name}`);
          }

          const rate = Number(product.price) || 0;
          const base = rate * qty;
          const vatRate = product.vat_applicable ? (Number(product.vat) ?? Number(settings.default_tax_rate)) / 100 : 0;
          const vat = base * vatRate;
          const total = base + vat;

          subtotal += base;
          vatTotal += vat;

          const warrantyMonths = Number(product.warranty_months) || 0;
          computedItems.push({
            productId: product.id,
            name: product.name,
            qty,
            rate,
            serialNumber: product.serial_number || "",
            warrantyMonths,
            warrantyUntil: warrantyMonths > 0 ? addMonths(validDate, warrantyMonths).toISOString() : null,
            vat,
            total
          });
        }

        const normalizedDiscount = Math.max(Number(discount) || 0, 0);
        const normalizedDiscountType = discountType === "percentage" ? "percentage" : "flat";
        const discountAmount = normalizedDiscountType === "percentage"
          ? subtotal * (normalizedDiscount / 100)
          : normalizedDiscount;
        const grandTotal = Math.max(subtotal + vatTotal - discountAmount, 0);

        const seq = Number(settings.next_invoice_number) || 1;
        const invoiceNumber = `${settings.invoice_prefix}${String(seq).padStart(4, "0")}`;

        db.prepare(`UPDATE settings SET next_invoice_number = ? WHERE id = 1`).run(seq + 1);

        const invResult = db.prepare(`
          INSERT INTO invoices (
            invoice_number, date, customer_name, customer_location, customer_contact, customer_trn,
            subtotal, vat_total, discount, discount_type, grand_total, payment_method, status, details_json, created_by
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Active', ?, ?)
        `).run(
          invoiceNumber,
          invoiceDateIso,
          String(customer.name || "").trim(),
          String(customer.location || "").trim(),
          String(customer.contact || "").trim(),
          String(customer.trn || "").trim(),
          subtotal,
          vatTotal,
          normalizedDiscount,
          normalizedDiscountType,
          grandTotal,
          String(paymentMethod || "Cash"),
          JSON.stringify(details || {}),
          currentUser.id || null
        );

        const invoiceId = invResult.lastInsertRowid;
        const insertItemStmt = db.prepare(`
          INSERT INTO invoice_items (
            invoice_id, product_id, name, qty, rate, serial_number, warranty_months, warranty_until, vat, total
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `);

        for (const item of computedItems) {
          insertItemStmt.run(
            invoiceId,
            item.productId,
            item.name,
            item.qty,
            item.rate,
            item.serialNumber,
            item.warrantyMonths,
            item.warrantyUntil,
            item.vat,
            item.total
          );
        }

        const createdRow = db.prepare(`SELECT * FROM invoices WHERE id = ?`).get(invoiceId);
        const createdItems = db.prepare(`SELECT * FROM invoice_items WHERE invoice_id = ?`).all(invoiceId);
        return mapInvoice(createdRow, createdItems);
      });
    },

    voidInvoice(currentUser, id) {
      requireOwner(currentUser);
      const invoiceId = Number(id);

      return runTransaction(db, () => {
        const invoice = db.prepare(`SELECT * FROM invoices WHERE id = ?`).get(invoiceId);
        if (!invoice) throw new Error("Invoice not found");
        if (invoice.status === "Voided") throw new Error("Invoice is already voided");

        const items = db.prepare(`SELECT * FROM invoice_items WHERE invoice_id = ?`).all(invoiceId);
        const restoreStockStmt = db.prepare(`
          UPDATE products SET stock = stock + ?, updated_at = datetime('now') WHERE id = ?
        `);

        for (const item of items) {
          if (item.product_id) {
            restoreStockStmt.run(item.qty, item.product_id);
          }
        }

        db.prepare(`UPDATE invoices SET status = 'Voided' WHERE id = ?`).run(invoiceId);
        const updatedRow = db.prepare(`SELECT * FROM invoices WHERE id = ?`).get(invoiceId);
        return {
          message: "Invoice voided successfully",
          invoice: mapInvoice(updatedRow, items)
        };
      });
    }
  };
}

module.exports = { createPosService };
