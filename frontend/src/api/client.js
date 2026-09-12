const API_URL = import.meta.env.VITE_API_URL || "/api";
const SESSION_KEY = "pos-session";

const isElectron = () => Boolean(typeof window !== "undefined" && window.posApi?.isElectron);

export const readSession = () => {
  try {
    return JSON.parse(sessionStorage.getItem(SESSION_KEY) || localStorage.getItem(SESSION_KEY)) || null;
  } catch {
    return null;
  }
};

export const saveSession = (session, rememberMe = false) => {
  const serialized = JSON.stringify(session);
  sessionStorage.setItem(SESSION_KEY, serialized);
  if (rememberMe) {
    localStorage.setItem(SESSION_KEY, serialized);
  } else {
    localStorage.removeItem(SESSION_KEY);
  }
  localStorage.setItem("isLoggedIn", "true");
  localStorage.setItem("userRole", session.user?.role || "");
  localStorage.setItem("username", session.user?.name || session.user?.email || "User");
};

export const clearSession = () => {
  sessionStorage.removeItem(SESSION_KEY);
  localStorage.removeItem("pos-session");
  localStorage.removeItem("isLoggedIn");
  localStorage.removeItem("userRole");
  localStorage.removeItem("username");
};

export const login = async (form) => {
  if (isElectron()) {
    return window.posApi.login(form);
  }

  const response = await fetch(`${API_URL}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(form)
  });
  const payload = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(payload.message || "Authentication failed");
  }

  return payload;
};

export const fetchPublicSettings = async () => {
  if (isElectron()) {
    return window.posApi.getSettings();
  }
  return null;
};

export const createApi = (session) => {
  if (isElectron()) {
    const pos = window.posApi;
    return {
      restoreSession: (user) => pos.restoreSession(user),
      logout: () => pos.logout(),
      getTotpStatus: () => pos.getTotpStatus(),
      setupTotp: () => pos.setupTotp(),
      enableTotp: (otp) => pos.enableTotp(otp),
      disableTotp: (password) => pos.disableTotp(password),
      getSettings: () => pos.getSettings(),
      updateSettings: (payload) => pos.updateSettings(payload),
      getUsers: () => pos.getUsers(),
      createUser: (payload) => pos.createUser(payload),
      updateUser: (id, payload) => pos.updateUser(id, payload),
      deleteUser: (id) => pos.deleteUser(id),
      getProducts: () => pos.getProducts(),
      createProduct: (payload) => pos.createProduct(payload),
      updateProduct: (id, payload) => pos.updateProduct(id, payload),
      deleteProduct: (id) => pos.deleteProduct(id),
      getInvoices: () => pos.getInvoices(),
      createInvoice: (payload) => pos.createInvoice(payload),
      voidInvoice: (id) => pos.voidInvoice(id),
      backupDatabase: () => pos.backupDatabase(),
      restoreDatabase: () => pos.restoreDatabase()
    };
  }

  const request = async (path, options = {}) => {
    const response = await fetch(`${API_URL}${path}`, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...(session?.token ? { Authorization: `Bearer ${session.token}` } : {}),
        ...options.headers
      }
    });
    const payload = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Error(payload.message || "Request failed");
    }

    return payload;
  };

  return {
    request,
    restoreSession: async (user) => user,
    logout: async () => true,
    getSettings: async () => null,
    updateSettings: async () => { throw new Error("Desktop mode required"); },
    getUsers: async () => [],
    createUser: async () => { throw new Error("Desktop mode required"); },
    updateUser: async () => { throw new Error("Desktop mode required"); },
    deleteUser: async () => { throw new Error("Desktop mode required"); },
    getProducts: () => request("/products"),
    createProduct: (payload) => request("/products", { method: "POST", body: JSON.stringify(payload) }),
    updateProduct: (id, payload) => request(`/products/${id}`, { method: "PUT", body: JSON.stringify(payload) }),
    deleteProduct: (id) => request(`/products/${id}`, { method: "DELETE" }),
    getInvoices: () => request("/invoices"),
    createInvoice: (payload) => request("/invoices", { method: "POST", body: JSON.stringify(payload) }),
    voidInvoice: (id) => request(`/invoices/${id}/void`, { method: "PUT" }),
    backupDatabase: async () => { throw new Error("Desktop mode required"); },
    restoreDatabase: async () => { throw new Error("Desktop mode required"); }
  };
};
