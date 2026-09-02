const { contextBridge, ipcRenderer } = require("electron");

const invoke = async (channel, ...args) => {
  const res = await ipcRenderer.invoke(channel, ...args);
  if (!res || !res.ok) {
    throw new Error(res?.error || "Request failed");
  }
  return res.data;
};

contextBridge.exposeInMainWorld("posApi", {
  isElectron: true,
  login: (form) => invoke("auth:login", form),
  restoreSession: (user) => invoke("auth:restore", user),
  logout: () => invoke("auth:logout"),
  getTotpStatus: () => invoke("auth:totpStatus"),
  setupTotp: () => invoke("auth:totpSetup"),
  enableTotp: (otp) => invoke("auth:totpEnable", otp),
  disableTotp: (password) => invoke("auth:totpDisable", password),

  getSettings: () => invoke("settings:get"),
  updateSettings: (payload) => invoke("settings:update", payload),

  getUsers: () => invoke("users:list"),
  createUser: (payload) => invoke("users:create", payload),
  updateUser: (id, payload) => invoke("users:update", id, payload),
  deleteUser: (id) => invoke("users:delete", id),

  getProducts: () => invoke("products:list"),
  createProduct: (payload) => invoke("products:create", payload),
  updateProduct: (id, payload) => invoke("products:update", id, payload),
  deleteProduct: (id) => invoke("products:delete", id),

  getInvoices: () => invoke("invoices:list"),
  createInvoice: (payload) => invoke("invoices:create", payload),
  voidInvoice: (id) => invoke("invoices:void", id),

  backupDatabase: () => invoke("db:backup"),
  restoreDatabase: () => invoke("db:restore")
});
