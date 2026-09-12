export const DEFAULT_SETTINGS = {
  shopName: "My Store",
  shopTagline: "Point of Sale & Billing",
  country: "United Arab Emirates",
  address: "",
  phone: "",
  email: "",
  taxLabel: "VAT",
  taxId: "",
  defaultTaxRate: 5,
  currencyCode: "AED",
  currencySymbol: "AED",
  invoicePrefix: "INV-",
  nextInvoiceNumber: 1,
  enableB2BFields: false,
  enableWarrantyFields: false,
  showArabicLabels: false,
  receiptFooter: "Thank you for your business!",
  logoDataUrl: "",
  printFormat: "a4"
};

export const exportToCsv = (filename, headers, rows) => {
  const escapeCell = (val) => {
    const str = String(val ?? "");
    if (str.includes(",") || str.includes('"') || str.includes("\n")) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csvContent = [
    headers.map(escapeCell).join(","),
    ...rows.map((row) => row.map(escapeCell).join(","))
  ].join("\r\n");

  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};

export const formatMoney = (amount, settings, decimals = 2) => {
  const symbol = settings?.currencySymbol || settings?.currencyCode || "AED";
  const value = Number(amount) || 0;
  return `${symbol} ${value.toLocaleString(undefined, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals
  })}`;
};

export const toDateKey = (date) => {
  const value = new Date(date);
  if (Number.isNaN(value.getTime())) return "";

  const year = value.getFullYear();
  const month = String(value.getMonth() + 1).padStart(2, "0");
  const day = String(value.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

export const toMonthKey = (date) => toDateKey(date).slice(0, 7);

export const getTodayKey = () => toDateKey(new Date());

export const isActiveInvoice = (invoice) => invoice?.status !== "Voided";

export const normalizeInvoice = (invoice) => {
  const items = Array.isArray(invoice.items) ? invoice.items : [];

  return {
    id: invoice._id || invoice.id || invoice.invoiceNumber,
    invNo: invoice.invoiceNumber || "",
    customer: invoice.customer?.name || "Walk-in",
    items: items.reduce((sum, item) => sum + Number(item.qty || 0), 0),
    total: Number(invoice.subtotal || 0),
    vat: Number(invoice.vatTotal || 0),
    discount: Number(invoice.discount || 0),
    grand: Number(invoice.grandTotal || 0),
    payment: invoice.paymentMethod || "Cash",
    status: invoice.status || "Active",
    date: invoice.date || invoice.createdAt
  };
};

export const summarizeInvoices = (invoices) =>
  invoices
    .filter((invoice) => invoice.status !== "Voided")
    .reduce(
      (summary, invoice) => ({
        invoices: summary.invoices + 1,
        items: summary.items + Number(invoice.items || 0),
        total: summary.total + Number(invoice.total || 0),
        vat: summary.vat + Number(invoice.vat || 0),
        discount: summary.discount + Number(invoice.discount || 0),
        grand: summary.grand + Number(invoice.grand || 0)
      }),
      { invoices: 0, items: 0, total: 0, vat: 0, discount: 0, grand: 0 }
    );

export const groupInvoicesByWeek = (invoices) => {
  const weeks = new Map();

  invoices
    .filter((invoice) => invoice.status !== "Voided")
    .forEach((invoice) => {
      const invoiceDate = new Date(invoice.date);
      if (Number.isNaN(invoiceDate.getTime())) return;

      const week = `Week ${Math.ceil(invoiceDate.getDate() / 7)}`;
      weeks.set(week, [...(weeks.get(week) || []), invoice]);
    });

  return Array.from(weeks.entries())
    .sort(([left], [right]) => Number(left.replace("Week ", "")) - Number(right.replace("Week ", "")))
    .map(([week, entries]) => ({ week, ...summarizeInvoices(entries) }));
};
