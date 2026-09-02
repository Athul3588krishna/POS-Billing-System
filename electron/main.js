const { app, BrowserWindow, ipcMain, dialog } = require("electron");
const fs = require("fs");
const path = require("path");
const { initDatabase } = require("./db");
const { createPosService } = require("./services/posService");

let mainWindow = null;
let db = null;
let dbPath = null;
let posService = null;
let activeUser = null;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1360,
    height: 860,
    minWidth: 1024,
    minHeight: 700,
    title: "POS Billing System",
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  const devUrl = process.env.VITE_DEV_SERVER_URL;
  if (devUrl) {
    mainWindow.loadURL(devUrl);
  } else {
    mainWindow.loadFile(path.join(__dirname, "..", "frontend", "dist", "index.html"));
  }
}

function registerIpcHandlers() {
  const handle = (channel, fn) => {
    ipcMain.handle(channel, async (_event, ...args) => {
      try {
        const data = await fn(...args);
        return { ok: true, data };
      } catch (err) {
        return { ok: false, error: err.message || "Operation failed" };
      }
    });
  };

  handle("auth:login", (form) => {
    const result = posService.login(form);
    if (!result.requiresOtp && result.user) {
      activeUser = result.user;
    }
    return result;
  });

  handle("auth:totpStatus", () => posService.getOwnerTotpStatus(activeUser));
  handle("auth:totpSetup", () => posService.setupOwnerTotp(activeUser));
  handle("auth:totpEnable", (otp) => posService.enableOwnerTotp(activeUser, otp));
  handle("auth:totpDisable", (password) => posService.disableOwnerTotp(activeUser, password));

  handle("auth:restore", (user) => {
    if (!user || !user.id) {
      activeUser = null;
      return null;
    }
    const row = db
      .prepare(`SELECT id, name, email, role, active FROM users WHERE id = ? AND active = 1`)
      .get(Number(user.id));
    if (!row) {
      activeUser = null;
      return null;
    }
    activeUser = { id: row.id, name: row.name, email: row.email, role: row.role };
    return activeUser;
  });

  handle("auth:logout", () => {
    activeUser = null;
    return true;
  });

  handle("settings:get", () => posService.getSettings());
  handle("settings:update", (payload) => posService.updateSettings(activeUser, payload));

  handle("users:list", () => posService.getUsers(activeUser));
  handle("users:create", (payload) => posService.createUser(activeUser, payload));
  handle("users:update", (id, payload) => posService.updateUser(activeUser, id, payload));
  handle("users:delete", (id) => posService.deleteUser(activeUser, id));

  handle("products:list", () => posService.getProducts());
  handle("products:create", (payload) => posService.createProduct(activeUser, payload));
  handle("products:update", (id, payload) => posService.updateProduct(activeUser, id, payload));
  handle("products:delete", (id) => posService.deleteProduct(activeUser, id));

  handle("invoices:list", () => posService.getInvoices());
  handle("invoices:create", (payload) => posService.createInvoice(activeUser, payload));
  handle("invoices:void", (id) => posService.voidInvoice(activeUser, id));

  handle("db:backup", async () => {
    if (!activeUser || activeUser.role !== "owner") {
      throw new Error("Only owner can backup the database");
    }
    const stamp = new Date().toISOString().slice(0, 10);
    const { canceled, filePath } = await dialog.showSaveDialog(mainWindow, {
      title: "Save Database Backup",
      defaultPath: `pos-backup-${stamp}.db`,
      filters: [{ name: "SQLite Database", extensions: ["db"] }]
    });
    if (canceled || !filePath) {
      return { canceled: true };
    }
    db.exec("PRAGMA wal_checkpoint(TRUNCATE);");
    fs.copyFileSync(dbPath, filePath);
    return { canceled: false, filePath };
  });

  handle("db:restore", async () => {
    if (!activeUser || activeUser.role !== "owner") {
      throw new Error("Only owner can restore the database");
    }
    const { canceled, filePaths } = await dialog.showOpenDialog(mainWindow, {
      title: "Select Database Backup to Restore",
      properties: ["openFile"],
      filters: [{ name: "SQLite Database", extensions: ["db"] }]
    });
    if (canceled || !filePaths?.length) {
      return { canceled: true };
    }
    const sourcePath = filePaths[0];
    const safetyCopy = `${dbPath}.pre-restore.bak`;
    try {
      db.exec("PRAGMA wal_checkpoint(TRUNCATE);");
      fs.copyFileSync(dbPath, safetyCopy);
      db.close();
      fs.copyFileSync(sourcePath, dbPath);
      for (const suffix of ["-wal", "-shm"]) {
        if (fs.existsSync(dbPath + suffix)) fs.unlinkSync(dbPath + suffix);
      }
      db = initDatabase(dbPath);
      posService = createPosService(db);
      return { canceled: false, filePath: sourcePath };
    } catch (err) {
      if (fs.existsSync(safetyCopy)) {
        fs.copyFileSync(safetyCopy, dbPath);
      }
      db = initDatabase(dbPath);
      posService = createPosService(db);
      throw err;
    }
  });
}

app.whenReady().then(() => {
  dbPath = path.join(app.getPath("userData"), "pos-billing.db");
  db = initDatabase(dbPath);
  posService = createPosService(db);

  registerIpcHandlers();
  createWindow();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on("window-all-closed", () => {
  if (db) {
    try {
      db.close();
    } catch {
      // ignore close errors on exit
    }
  }
  if (process.platform !== "darwin") {
    app.quit();
  }
});
