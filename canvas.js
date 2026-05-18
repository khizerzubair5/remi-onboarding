const { BrowserWindow } = require('electron');

// Returns true when the URL is the Canvas dashboard — not the login/info page.
// Matches any canvas.gmu.edu or canvas.psu.edu page that isn't a login step.
function isDashboard(url, school) {
  const base = school.canvasBase; // e.g. 'https://canvas.gmu.edu'
  return url.startsWith(base + '/') && !url.includes('/login') && !url.includes('/saml');
}

// Opens a modal login window. Resolves with session cookies once the student
// reaches the Canvas dashboard. MFA is handled naturally — window stays open.
function loginToCanvas(mainWindow, school) {
  return new Promise((resolve, reject) => {
    let settled = false;

    const loginWin = new BrowserWindow({
      width: 1024,
      height: 720,
      parent: mainWindow,
      modal: true,
      webPreferences: {
        nodeIntegration: false,
        contextIsolation: true,
      },
    });

    loginWin.loadURL(school.loginUrl);

    loginWin.webContents.on('did-navigate', async (_event, url) => {
      if (settled || !isDashboard(url, school)) return;
      settled = true;
      try {
        const hostname = new URL(school.canvasBase).hostname;
        const cookies = await loginWin.webContents.session.cookies.get({ domain: hostname });
        loginWin.destroy();
        resolve(cookies);
      } catch (err) {
        reject(err);
      }
    });

    loginWin.on('closed', () => {
      if (!settled) reject(new Error('Login window was closed before completing'));
    });
  });
}

// Builds a Cookie header string from an array of Electron cookie objects.
function cookieHeader(cookies) {
  return cookies.map(c => `${c.name}=${c.value}`).join('; ');
}

// Returns active courses for the logged-in student via the Canvas REST API.
// GMU hides concluded courses automatically so no extra filtering is needed.
async function fetchCourses(cookies, school) {
  const url = `${school.canvasBase}/api/v1/courses?enrollment_state=active&per_page=50`;
  const res = await fetch(url, { headers: { Cookie: cookieHeader(cookies) } });
  if (!res.ok) throw new Error(`Canvas courses API returned ${res.status}`);
  const courses = await res.json();
  return courses
    .filter(c => c.name && c.workflow_state !== 'completed')
    .map(c => ({ id: String(c.id), name: c.name }));
}

// Scrapes the iCal feed URL from the Canvas profile/settings page.
async function fetchIcalUrl(cookies, school) {
  const res = await fetch(`${school.canvasBase}/profile/settings`, {
    headers: { Cookie: cookieHeader(cookies) },
  });
  if (!res.ok) throw new Error(`Canvas settings page returned ${res.status}`);
  const html = await res.text();
  const match = html.match(/https?:\/\/[^"'\s]*\/feeds\/calendars\/[^"'\s]+\.ics/);
  return match ? match[0] : null;
}

// Downloads the syllabus file for a course. Returns { base64, mediaType } or null.
//
// Strategy:
//   1. Canvas API returns syllabus_body as HTML — no JavaScript rendering needed.
//   2. Parse that HTML for a Canvas file download link.
//   3. Download the file with the authenticated session.
async function fetchSyllabus(cookies, school, courseId) {
  const cookie = cookieHeader(cookies);

  // Step 1: get the syllabus body via the Canvas API (server-rendered, reliable)
  const apiUrl = `${school.canvasBase}/api/v1/courses/${courseId}?include[]=syllabus_body`;
  const apiRes = await fetch(apiUrl, { headers: { Cookie: cookie } });
  if (!apiRes.ok) return null;

  const data = await apiRes.json();
  const syllabusHtml = data.syllabus_body || '';
  if (!syllabusHtml) return null;

  // Step 2: find a PDF or DOCX file link in the syllabus HTML
  const fileLink = findFileLink(syllabusHtml, school.canvasBase);
  if (!fileLink) return null;

  // Step 3: download the file (follows CDN redirects automatically)
  const fileRes = await fetch(fileLink, {
    headers: { Cookie: cookie },
    redirect: 'follow',
  });
  if (!fileRes.ok) return null;

  const contentType = fileRes.headers.get('content-type') || '';
  const mediaType = resolveMediaType(contentType, fileLink);

  const buffer = await fileRes.arrayBuffer();
  const base64 = Buffer.from(buffer).toString('base64');
  return { base64, mediaType };
}

// Parses the syllabus HTML for a Canvas file link and returns a direct download URL.
// Canvas embeds files as instructure_file_link anchors with hrefs like:
//   /courses/:courseId/files/:fileId?wrap=1       (file viewer — not a direct download)
//   /courses/:courseId/files/:fileId/download     (direct download)
// We extract the file ID from whichever format is present and build a
// forced-download URL using download_frd=1 so Canvas serves the raw bytes.
function findFileLink(html, canvasBase) {
  const decoded = html.replace(/&amp;/g, '&');

  // Match any Canvas file URL and capture the course ID + file ID
  const canvasFileRe = /\/courses\/(\d+)\/files\/(\d+)/;
  const canvasMatch = canvasFileRe.exec(decoded);
  if (canvasMatch) {
    const [, courseId, fileId] = canvasMatch;
    return `${canvasBase}/courses/${courseId}/files/${fileId}/download?download_frd=1`;
  }

  // Fallback: /files/:id without a course prefix
  const bareFileRe = /\/files\/(\d+)/;
  const bareMatch = bareFileRe.exec(decoded);
  if (bareMatch) {
    return `${canvasBase}/files/${bareMatch[1]}/download?download_frd=1`;
  }

  // Last resort: href pointing directly to a .pdf or .docx
  const extRe = /href="([^"]*\.(?:pdf|docx)[^"]*)"/i;
  const extMatch = extRe.exec(decoded);
  if (extMatch) {
    const href = extMatch[1];
    return href.startsWith('http') ? href : `${canvasBase}${href}`;
  }

  return null;
}

// Resolves the MIME media type from a Content-Type header or file URL.
function resolveMediaType(contentType, url) {
  if (contentType.includes('pdf')) return 'application/pdf';
  if (contentType.includes('wordprocessingml') || url.toLowerCase().endsWith('.docx')) {
    return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  }
  return 'application/pdf'; // safe default
}

module.exports = { loginToCanvas, fetchCourses, fetchIcalUrl, fetchSyllabus };
