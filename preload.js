const { contextBridge, ipcRenderer } = require('electron');

// Exposes a safe, narrow API to the renderer process.
// Canvas session cookies never leave the main process.
contextBridge.exposeInMainWorld('remi', {
  verifyStart:   (phone)        => ipcRenderer.invoke('verify-start', phone),
  verifyConfirm: (phone, code)  => ipcRenderer.invoke('verify-confirm', phone, code),
  loginCanvas:   (schoolKey)    => ipcRenderer.invoke('login-canvas', schoolKey),
  fetchCourses:  ()             => ipcRenderer.invoke('fetch-courses'),
  fetchIcalUrl:  ()             => ipcRenderer.invoke('fetch-ical-url'),
  scrapeCourse:  (courseId)     => ipcRenderer.invoke('scrape-course', courseId),
  onboard:       (payload)      => ipcRenderer.invoke('onboard', payload),
  loadStore:     ()             => ipcRenderer.invoke('load-store'),
  saveStore:     (data)         => ipcRenderer.invoke('save-store', data),
  getTimezone:   ()             => Intl.DateTimeFormat().resolvedOptions().timeZone,
});
