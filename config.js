const API_BASE = 'https://remi-backend-production-039a.up.railway.app'; // Replace before distributing to users

const SCHOOLS = {
  gmu: {
    label: 'George Mason University',
    loginUrl: 'https://info.canvas.gmu.edu',
    canvasBase: 'https://canvas.gmu.edu',
  },
  psu: {
    label: 'Penn State',
    loginUrl: 'https://canvas.psu.edu/login/saml',
    canvasBase: 'https://canvas.psu.edu',
  },
};

const TIMEZONES = [
  { value: 'America/New_York',    label: 'Eastern Time (ET)' },
  { value: 'America/Chicago',     label: 'Central Time (CT)' },
  { value: 'America/Denver',      label: 'Mountain Time (MT)' },
  { value: 'America/Los_Angeles', label: 'Pacific Time (PT)' },
  { value: 'America/Anchorage',   label: 'Alaska Time' },
  { value: 'Pacific/Honolulu',    label: 'Hawaii Time' },
  { value: 'Europe/London',       label: 'London (GMT/BST)' },
  { value: 'Europe/Paris',        label: 'Central Europe (CET)' },
  { value: 'Asia/Riyadh',        label: 'Riyadh (AST)' },
  { value: 'Asia/Kolkata',       label: 'India (IST)' },
  { value: 'Asia/Tokyo',         label: 'Japan (JST)' },
  { value: 'Australia/Sydney',   label: 'Sydney (AEST)' },
];

module.exports = { API_BASE, SCHOOLS, TIMEZONES };
