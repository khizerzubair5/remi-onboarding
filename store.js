const { app } = require('electron');
const fs = require('fs');
const path = require('path');

function getStorePath() {
  return path.join(app.getPath('userData'), 'remi-store.json');
}

function loadStore() {
  try {
    const data = fs.readFileSync(getStorePath(), 'utf8');
    return JSON.parse(data);
  } catch {
    return {};
  }
}

function saveStore(data) {
  fs.writeFileSync(getStorePath(), JSON.stringify(data), 'utf8');
}

module.exports = { loadStore, saveStore };
