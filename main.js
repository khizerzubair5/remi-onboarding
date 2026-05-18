const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const { loginToCanvas, fetchCourses, fetchIcalUrl, fetchSyllabus } = require('./canvas');
const { loadStore, saveStore } = require('./store');
const { API_BASE, SCHOOLS } = require('./config');

let mainWindow;

// Canvas session is held in main process only — never exposed to renderer.
let canvasSession = null; // { cookies, school }

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 520,
    height: 700,
    resizable: false,
    titleBarStyle: 'hiddenInset',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  mainWindow.loadFile(path.join(__dirname, 'renderer', 'index.html'));
}

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow();
});

// ── SMS Verification ──────────────────────────────────────────────────────────

ipcMain.handle('verify-start', async (_e, phone) => {
  const res = await fetch(`${API_BASE}/api/verify/start`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ phone }),
  });
  return res.json();
});

ipcMain.handle('verify-confirm', async (_e, phone, code) => {
  const res = await fetch(`${API_BASE}/api/verify/confirm`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ phone, code }),
  });
  return res.json();
});

// ── Canvas ────────────────────────────────────────────────────────────────────

ipcMain.handle('login-canvas', async (_e, schoolKey) => {
  const school = SCHOOLS[schoolKey];
  const cookies = await loginToCanvas(mainWindow, school);
  canvasSession = { cookies, school };
  return { ok: true };
});

ipcMain.handle('fetch-courses', async () => {
  const { cookies, school } = canvasSession;
  return fetchCourses(cookies, school);
});

ipcMain.handle('fetch-ical-url', async () => {
  const { cookies, school } = canvasSession;
  return fetchIcalUrl(cookies, school);
});

ipcMain.handle('scrape-course', async (_e, courseId) => {
  const { cookies, school } = canvasSession;
  const file = await fetchSyllabus(cookies, school, courseId);
  if (!file) return { courseName: null, assignments: [] };

  const res = await fetch(`${API_BASE}/api/parse-syllabus`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ pdf: file.base64, mediaType: file.mediaType }),
  });
  const data = await res.json();
  return { courseName: data.courseName || null, assignments: data.assignments || [] };
});

// ── Onboard ───────────────────────────────────────────────────────────────────

ipcMain.handle('onboard', async (_e, payload) => {
  const res = await fetch(`${API_BASE}/api/onboard`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return res.json();
});

// ── Local Store ───────────────────────────────────────────────────────────────

ipcMain.handle('load-store', () => loadStore());
ipcMain.handle('save-store', (_e, data) => { saveStore(data); return { ok: true }; });
