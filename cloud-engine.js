/* ============================================================================
 * OmniSuite Pro v3.0 — Standalone PWA Engine
 * - Optional Google Sign-In (Google Identity Services OAuth 2.0)
 * - Per-User Google Drive REST API v3 (Folder "Data foto")
 * - Auto-Save Photos to Phone Gallery + Personal Google Drive
 * - Flexible Document Save Target (HP Only / Drive Only / Both)
 * - Offline Client-Side DOCX (Presisi Gambar) & PDF Engine
 * ============================================================================ */

// Tempelkan OAuth Client ID gratis dari Google Cloud Console di sini (atau lewat menu Login di aplikasi)
const DEFAULT_GOOGLE_CLIENT_ID = '535783336581-i6aeovill3mdp0hlhlhkm8guusca5ret.apps.googleusercontent.com';
const GOOGLE_DRIVE_SCOPES = 'https://www.googleapis.com/auth/drive.file openid email profile';

const OmniAuth = {
  accessToken: null,
  tokenExpiry: 0,
  user: null,
  tokenClient: null,
  dataFotoFolderId: null,
  dataFotoFolderUrl: '#',
  deferredInstallPrompt: null,
  lastCapturedBlob: null,
  lastCapturedName: ''
};

function getGoogleClientId() {
  const saved = safeStorageGet('omnisuite_google_client_id');
  return (saved && saved.trim()) ? saved.trim() : DEFAULT_GOOGLE_CLIENT_ID.trim();
}

function isUserLoggedIn() {
  return Boolean(OmniAuth.accessToken && Date.now() < OmniAuth.tokenExpiry - 30000);
}

/* -------------------- PWA INSTALL & SERVICE WORKER -------------------- */
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  OmniAuth.deferredInstallPrompt = e;
  const btn = document.getElementById('pwaInstallBtn');
  if (btn) btn.classList.add('show');
});

window.addEventListener('appinstalled', () => {
  OmniAuth.deferredInstallPrompt = null;
  const btn = document.getElementById('pwaInstallBtn');
  if (btn) btn.classList.remove('show');
  toast('OmniSuite Pro terpasang di HP Anda!', 'ok');
});

async function triggerPwaInstall() {
  if (!OmniAuth.deferredInstallPrompt) {
    toast('Buka menu browser (⋮) lalu pilih "Tambahkan ke layar utama / Install App".', 'info');
    return;
  }
  OmniAuth.deferredInstallPrompt.prompt();
  await OmniAuth.deferredInstallPrompt.userChoice;
  OmniAuth.deferredInstallPrompt = null;
  const btn = document.getElementById('pwaInstallBtn');
  if (btn) btn.classList.remove('show');
}

function registerPwaServiceWorker() {
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
}

/* -------------------- AUTH UI & GOOGLE IDENTITY SERVICES -------------------- */
function openAuthModal() {
  const inp = document.getElementById('authClientIdInput');
  if (inp) inp.value = getGoogleClientId();
  syncAuthUI();
  document.getElementById('authModal').classList.add('open');
}

function closeAuthModal() {
  document.getElementById('authModal').classList.remove('open');
}

function authSaveClientId() {
  const val = (document.getElementById('authClientIdInput').value || '').trim();
  safeStorageSet('omnisuite_google_client_id', val);
  OmniAuth.tokenClient = null;
  toast(val ? 'Google Client ID disimpan! Sekarang klik Login Google.' : 'Client ID dikosongkan.', 'ok');
}

function syncAuthUI() {
  const loggedIn = isUserLoggedIn();
  const btn = document.getElementById('authStatusBtn');
  const label = document.getElementById('authBtnLabel');
  const banner = document.getElementById('heroAccountBanner');
  const inView = document.getElementById('authLoggedInView');
  const guestView = document.getElementById('authGuestView');

  if (loggedIn && OmniAuth.user) {
    if (btn) btn.classList.add('logged-in');
    if (label) {
      const shortMail = (OmniAuth.user.email || 'Google').split('@')[0];
      label.innerHTML = `<img class="auth-avatar" src="${escapeHtml(OmniAuth.user.picture || './icon-192.png')}" alt="" /> ${escapeHtml(shortMail)}`;
    }
    if (banner) banner.textContent = `✦ Login: ${OmniAuth.user.email} · Auto-Save ke Drive Pribadi ("Data foto")`;
    if (inView) inView.style.display = 'flex';
    if (guestView) guestView.style.display = 'none';
    const av = document.getElementById('authUserAvatar');
    if (av) av.src = OmniAuth.user.picture || './icon-192.png';
    const un = document.getElementById('authUserName');
    if (un) un.textContent = OmniAuth.user.name || 'Pengguna Google';
    const ue = document.getElementById('authUserEmail');
    if (ue) ue.textContent = OmniAuth.user.email || '';
  } else {
    if (btn) btn.classList.remove('logged-in');
    if (label) label.textContent = '👤 Mode Tamu · Login';
    if (banner) banner.textContent = '✦ Aplikasi Independen 100% Gratis · Mode Tamu (Atau Login Google)';
    if (inView) inView.style.display = 'none';
    if (guestView) guestView.style.display = 'flex';
  }
}

function authSignIn() {
  const clientId = getGoogleClientId();
  if (!clientId) {
    toast('Masukkan Google OAuth Client ID terlebih dahulu di menu Pengaturan Client ID di bawah.', 'err');
    const det = document.querySelector('#authModal details');
    if (det) det.open = true;
    return;
  }
  if (!window.google || !google.accounts || !google.accounts.oauth2) {
    toast('Layanan Google Login sedang dimuat, coba lagi dalam 2 detik.', 'err');
    return;
  }

  OmniAuth.tokenClient = google.accounts.oauth2.initTokenClient({
    client_id: clientId,
    scope: GOOGLE_DRIVE_SCOPES,
    callback: async (resp) => {
      if (resp.error) {
        toast('Login dibatalkan atau gagal: ' + resp.error, 'err');
        return;
      }
      OmniAuth.accessToken = resp.access_token;
      OmniAuth.tokenExpiry = Date.now() + (Number(resp.expires_in || 3500) * 1000);
      OmniAuth.dataFotoFolderId = null;

      try {
        const uRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
          headers: { Authorization: 'Bearer ' + OmniAuth.accessToken }
        });
        if (uRes.ok) {
          OmniAuth.user = await uRes.json();
          safeStorageSet('omnisuite_last_email', OmniAuth.user.email || '');
        }
      } catch (e) {}

      syncAuthUI();
      setDocSaveTarget('conv', 'both', true);
      setDocSaveTarget('scan', 'both', true);
      closeAuthModal();
      toast('Login berhasil! Foto otomatis masuk Galeri & Drive Anda.', 'ok');
      initDriveStatus();
    }
  });

  OmniAuth.tokenClient.requestAccessToken({ prompt: 'select_account' });
}

function authSignOut() {
  if (OmniAuth.accessToken && window.google && google.accounts && google.accounts.oauth2) {
    try { google.accounts.oauth2.revoke(OmniAuth.accessToken, () => {}); } catch (e) {}
  }
  OmniAuth.accessToken = null;
  OmniAuth.tokenExpiry = 0;
  OmniAuth.user = null;
  OmniAuth.dataFotoFolderId = null;
  OmniAuth.dataFotoFolderUrl = '#';
  syncAuthUI();
  setDocSaveTarget('conv', 'local', true);
  setDocSaveTarget('scan', 'local', true);
  const badge = document.getElementById('driveCountBadge');
  if (badge) badge.textContent = 'Tamu';
  closeAuthModal();
  toast('Berhasil keluar. Anda sekarang di Mode Tamu (semua fitur tetap gratis).', 'ok');
}

/* -------------------- SAVE DESTINATION SELECTOR -------------------- */
function setDocSaveTarget(scope, dest, silent) {
  if ((dest === 'drive' || dest === 'both') && !isUserLoggedIn() && !silent) {
    toast('Silakan login Google terlebih dahulu untuk upload ke Drive Anda.', 'info');
    openAuthModal();
    return;
  }
  const inputId = scope === 'conv' ? 'convSaveTarget' : 'scanSaveTarget';
  const wrapId = scope === 'conv' ? 'convDestPills' : 'scanDestPills';
  const inp = document.getElementById(inputId);
  if (inp) inp.value = dest;
  const wrap = document.getElementById(wrapId);
  if (wrap) {
    wrap.querySelectorAll('.dest-pill').forEach((el) => {
      el.classList.toggle('active', el.getAttribute('data-dest') === dest);
    });
  }
}

/* -------------------- DEVICE GALLERY / DOWNLOAD HELPERS -------------------- */
function base64ToBlob(dataUrlOrB64, mimeType) {
  const parts = String(dataUrlOrB64 || '').split(',');
  const raw = parts.length > 1 ? parts[1] : parts[0];
  let mime = mimeType || 'application/octet-stream';
  if (!mimeType && parts.length > 1) {
    const m = parts[0].match(/data:([^;]+);/);
    if (m) mime = m[1];
  }
  const bin = atob(raw);
  const len = bin.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: mime });
}

function downloadBase64ToDevice(base64Data, fileName, mimeType) {
  const blob = base64ToBlob(base64Data, mimeType);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 15000);
  return { blob, size: blob.size };
}

async function shareLastPhotoToGallery() {
  if (!OmniAuth.lastCapturedBlob) return;
  try {
    const file = new File([OmniAuth.lastCapturedBlob], OmniAuth.lastCapturedName || 'TIMESTAMP.jpg', { type: 'image/jpeg' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], title: file.name });
      return;
    }
  } catch (e) {}
  openVault();
}

/* -------------------- GOOGLE DRIVE REST API v3 CLIENT -------------------- */
async function driveFetch(url, options = {}) {
  if (!isUserLoggedIn()) throw new Error('Belum login Google. Silakan login terlebih dahulu.');
  const headers = Object.assign({ Authorization: 'Bearer ' + OmniAuth.accessToken }, options.headers || {});
  const res = await fetch(url, Object.assign({}, options, { headers }));
  if (res.status === 401) {
    OmniAuth.accessToken = null;
    syncAuthUI();
    throw new Error('Sesi login Google habis. Silakan login ulang.');
  }
  if (!res.ok) {
    const txt = await res.text().catch(() => '');
    throw new Error('Google Drive API error (' + res.status + '): ' + txt.slice(0, 160));
  }
  return res;
}

async function ensureFolderInDrive(folderName, parentId) {
  const safeName = folderName.replace(/'/g, "\\'");
  let q = `name='${safeName}' and mimeType='application/vnd.google-apps.folder' and trashed=false`;
  if (parentId) q += ` and '${parentId}' in parents`;
  const listUrl = 'https://www.googleapis.com/drive/v3/files?q=' + encodeURIComponent(q) + '&fields=files(id,name,webViewLink)&pageSize=5';
  const res = await driveFetch(listUrl);
  const data = await res.json();
  if (data.files && data.files.length) return data.files[0];

  const meta = { name: folderName, mimeType: 'application/vnd.google-apps.folder' };
  if (parentId) meta.parents = [parentId];
  const createRes = await driveFetch('https://www.googleapis.com/drive/v3/files?fields=id,name,webViewLink', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(meta)
  });
  return await createRes.json();
}

async function getOrCreateDataFotoFolderClient() {
  if (OmniAuth.dataFotoFolderId) {
    return { id: OmniAuth.dataFotoFolderId, webViewLink: OmniAuth.dataFotoFolderUrl };
  }
  const folder = await ensureFolderInDrive('Data foto', null);
  OmniAuth.dataFotoFolderId = folder.id;
  OmniAuth.dataFotoFolderUrl = folder.webViewLink || ('https://drive.google.com/drive/folders/' + folder.id);
  return folder;
}

async function uploadBlobToDrive(blob, fileName, mimeType, useSubfolder, subFolderName, convertToGoogleMime) {
  const rootFolder = await getOrCreateDataFotoFolderClient();
  let targetParentId = rootFolder.id;
  if (useSubfolder && subFolderName) {
    const sub = await ensureFolderInDrive(subFolderName, rootFolder.id);
    targetParentId = sub.id;
  }

  const metadata = { name: fileName, parents: [targetParentId] };
  if (convertToGoogleMime) metadata.mimeType = convertToGoogleMime;

  const boundary = 'omnisuite_bound_' + Date.now();
  const metaPart = `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(metadata)}\r\n--${boundary}\r\nContent-Type: ${mimeType || 'application/octet-stream'}\r\n\r\n`;
  const closePart = `\r\n--${boundary}--`;
  const bodyBlob = new Blob([metaPart, blob, closePart], { type: 'multipart/related; boundary=' + boundary });

  const upRes = await driveFetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,size,mimeType,webViewLink,webContentLink',
    { method: 'POST', body: bodyBlob }
  );
  const f = await upRes.json();
  return {
    success: true,
    fileId: f.id,
    fileName: f.name,
    mimeType: f.mimeType,
    size: Number(f.size || blob.size || 0),
    fileUrl: f.webViewLink || ('https://drive.google.com/file/d/' + f.id + '/view'),
    downloadUrl: f.webContentLink || ('https://drive.google.com/uc?export=download&id=' + f.id)
  };
}

async function blobToDataUrl(blob) {
  return await new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = reject;
    r.readAsDataURL(blob);
  });
}

/* -------------------- OFFLINE PURE-JS DOCX GENERATOR (PRESISI GAMBAR) -------------------- */
async function ensureJsZip() {
  if (window.JSZip) return;
  await loadExternalScript('https://cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js');
}

async function buildImagesToDocxBase64(pagesDataUrls, paperSize, orientation) {
  await ensureJsZip();
  const dims = PAPER_MM[paperSize] || PAPER_MM.A4;
  let wMm = dims[0], hMm = dims[1];
  if (orientation === 'landscape') { const t = wMm; wMm = hMm; hMm = t; }
  const wTwips = Math.round((wMm / 25.4) * 1440);
  const hTwips = Math.round((hMm / 25.4) * 1440);
  const marginTwips = 567; // 10mm
  const maxEmuW = Math.round(((wMm - 20) / 25.4) * 914400);
  const maxEmuH = Math.round(((hMm - 20) / 25.4) * 914400);

  const zip = new window.JSZip();
  const relsEntries = [];
  const bodyParas = [];

  for (let i = 0; i < pagesDataUrls.length; i++) {
    const dataUrl = pagesDataUrls[i];
    const imgObj = await loadImageObj(dataUrl);
    const ratio = Math.min(maxEmuW / imgObj.width, maxEmuH / imgObj.height);
    const cx = Math.round(imgObj.width * ratio);
    const cy = Math.round(imgObj.height * ratio);
    const rId = 'rIdImg' + (i + 1);
    const mediaName = `image${i + 1}.jpg`;
    const b64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;

    zip.file(`word/media/${mediaName}`, b64, { base64: true });
    relsEntries.push(`<Relationship Id="${rId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/${mediaName}"/>`);

    const pageBreak = i < pagesDataUrls.length - 1 ? '<w:p><w:r><w:br w:type="page"/></w:r></w:p>' : '';
    bodyParas.push(`
      <w:p><w:pPr><w:jc w:val="center"/></w:pPr><w:r><w:drawing>
        <wp:inline distT="0" distB="0" distL="0" distR="0" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing">
          <wp:extent cx="${cx}" cy="${cy}"/>
          <wp:docPr id="${i + 1}" name="ScanPage${i + 1}"/>
          <a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">
            <a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture">
              <pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture">
                <pic:nvPicPr><pic:cNvPr id="${i + 1}" name="${mediaName}"/><pic:cNvPicPr/></pic:nvPicPr>
                <pic:blipFill><a:blip r:embed="${rId}" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>
                <pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr>
              </pic:pic>
            </a:graphicData>
          </a:graphic>
        </wp:inline>
      </w:drawing></w:r></w:p>${pageBreak}`);
  }

  zip.file('[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Default Extension="jpg" ContentType="image/jpeg"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
</Types>`);

  zip.file('_rels/.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`);

  zip.file('word/_rels/document.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  ${relsEntries.join('')}
</Relationships>`);

  const orientAttr = orientation === 'landscape' ? ' w:orient="landscape"' : '';
  zip.file('word/document.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    ${bodyParas.join('')}
    <w:sectPr>
      <w:pgSz w:w="${wTwips}" w:h="${hTwips}"${orientAttr}/>
      <w:pgMar w:top="${marginTwips}" w:right="${marginTwips}" w:bottom="${marginTwips}" w:left="${marginTwips}"/>
    </w:sectPr>
  </w:body>
</w:document>`);

  const outB64 = await zip.generateAsync({ type: 'base64' });
  return 'data:application/vnd.openxmlformats-officedocument.wordprocessingml.document;base64,' + outB64;
}

/* -------------------- UNIFIED SAVE ROUTER (LOCAL / DRIVE / BOTH) -------------------- */
async function deliverDocumentOutput(base64Data, fileName, mimeType, destTarget, subFolderName) {
  const dest = destTarget || (isUserLoggedIn() ? 'both' : 'local');
  let localSize = 0;
  let driveRes = null;

  if (dest === 'local' || dest === 'both') {
    const dl = downloadBase64ToDevice(base64Data, fileName, mimeType);
    localSize = dl.size;
  }

  if (dest === 'drive' || dest === 'both') {
    if (!isUserLoggedIn()) {
      throw new Error('Silakan login Google untuk upload ke Drive, atau pilih "Unduh ke HP".');
    }
    const blob = base64ToBlob(base64Data, mimeType);
    driveRes = await uploadBlobToDrive(blob, fileName, mimeType, USE_SUBFOLDER, subFolderName);
  }

  if (driveRes) {
    driveRes.savedLocal = (dest === 'both');
    return driveRes;
  }

  const blob = base64ToBlob(base64Data, mimeType);
  const localUrl = URL.createObjectURL(blob);
  return {
    success: true,
    fileName,
    mimeType,
    size: localSize || blob.size,
    fileUrl: localUrl,
    downloadUrl: localUrl,
    localOnly: true
  };
}

/* -------------------- DRIVE REST CONVERSION (WHEN LOGGED IN) -------------------- */
async function convertViaDriveRest(fileBlob, fileName, mimeType, targetFormat, options) {
  const ext = (fileName.split('.').pop() || '').toLowerCase();
  const baseName = fileName.replace(/\.[^.]+$/, '');
  const isSheet = ['xlsx', 'xls', 'csv', 'ods'].includes(ext) || (mimeType || '').includes('spreadsheet');
  const googleMime = isSheet ? 'application/vnd.google-apps.spreadsheet' : 'application/vnd.google-apps.document';

  // 1. Upload & convert to temporary Google Doc/Sheet in user's Drive
  const temp = await uploadBlobToDrive(fileBlob, 'TEMP_' + baseName, mimeType || 'application/octet-stream', false, null, googleMime);
  try {
    let exportMime = 'application/pdf';
    let outExt = 'pdf';
    if (targetFormat === 'docx') {
      exportMime = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
      outExt = 'docx';
    } else if (targetFormat === 'xlsx') {
      exportMime = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
      outExt = 'xlsx';
    }

    const expUrl = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(temp.fileId)}/export?mimeType=${encodeURIComponent(exportMime)}`;
    const expRes = await driveFetch(expUrl);
    const outBlob = await expRes.blob();
    const outDataUrl = await blobToDataUrl(outBlob);
    return {
      success: true,
      fileName: baseName + '.' + outExt,
      mimeType: exportMime,
      base64: outDataUrl,
      size: outBlob.size
    };
  } finally {
    // Cleanup temporary Google file
    driveFetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(temp.fileId)}`, { method: 'DELETE' }).catch(() => {});
  }
}

/* -------------------- STANDALONE REPLACEMENT FOR gasCall() -------------------- */
async function pwaBackendCall(fnName, ...args) {
  if (fnName === 'getDriveStatus') {
    if (!isUserLoggedIn()) {
      return { success: true, guest: true, fileCount: 0, totalBytes: 0, folderUrl: '#', recentFiles: [] };
    }
    const folder = await getOrCreateDataFotoFolderClient();
    const q = `'${folder.id}' in parents and trashed=false`;
    const r = await driveFetch(
      'https://www.googleapis.com/drive/v3/files?q=' + encodeURIComponent(q) +
      '&orderBy=createdTime desc&fields=files(id,name,size,webViewLink)&pageSize=100'
    );
    const d = await r.json();
    const files = d.files || [];
    const totalBytes = files.reduce((acc, f) => acc + Number(f.size || 0), 0);
    const recentFiles = files.slice(0, 6).map((f) => ({
      name: f.name,
      size: Number(f.size || 0),
      url: f.webViewLink || ('https://drive.google.com/file/d/' + f.id + '/view')
    }));
    return {
      success: true,
      guest: false,
      fileCount: files.length,
      totalBytes,
      folderUrl: folder.webViewLink,
      recentFiles
    };
  }

  if (fnName === 'saveBase64ToDrive') {
    const p = args[0] || {};
    const dest = p.destTarget || (isUserLoggedIn() ? 'drive' : 'local');
    return await deliverDocumentOutput(p.base64Data, p.fileName, p.mimeType, dest, p.subFolderName);
  }

  if (fnName === 'listDataFotoFiles') {
    if (!isUserLoggedIn()) return { success: true, guest: true, files: [] };
    const folder = await getOrCreateDataFotoFolderClient();
    const q = `'${folder.id}' in parents and trashed=false`;
    const r = await driveFetch(
      'https://www.googleapis.com/drive/v3/files?q=' + encodeURIComponent(q) +
      '&orderBy=createdTime desc&pageSize=' + (args[0] || 60) +
      '&fields=files(id,name,mimeType,size,createdTime,webViewLink,webContentLink)'
    );
    const d = await r.json();
    return {
      success: true,
      folderUrl: folder.webViewLink,
      files: (d.files || []).map((f) => ({
        id: f.id,
        name: f.name,
        mimeType: f.mimeType,
        size: Number(f.size || 0),
        date: f.createdTime ? new Date(f.createdTime).toLocaleString('id-ID') : '',
        url: f.webViewLink || ('https://drive.google.com/file/d/' + f.id + '/view'),
        downloadUrl: f.webContentLink || ('https://drive.google.com/uc?export=download&id=' + f.id)
      }))
    };
  }

  if (fnName === 'deleteDriveFile') {
    const id = args[0];
    await driveFetch('https://www.googleapis.com/drive/v3/files/' + encodeURIComponent(id), {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ trashed: true })
    });
    return { success: true };
  }

  if (fnName === 'listUserDriveFolders') {
    if (!isUserLoggedIn()) throw new Error('Login Google terlebih dahulu untuk mengakses folder Google Drive Anda.');
    const search = String(args[0] || '').trim().replace(/'/g, "\\'");
    let q = "mimeType='application/vnd.google-apps.folder' and trashed=false";
    if (search) q += ` and name contains '${search}'`;
    const r = await driveFetch('https://www.googleapis.com/drive/v3/files?q=' + encodeURIComponent(q) + '&orderBy=modifiedTime desc&pageSize=30&fields=files(id,name,modifiedTime)');
    const d = await r.json();
    return { success: true, folders: (d.files || []).map((f) => ({ id: f.id, name: f.name })) };
  }

  if (fnName === 'listFilesInFolder') {
    if (!isUserLoggedIn()) throw new Error('Login Google terlebih dahulu untuk membaca isi folder Drive.');
    const folderId = args[0];
    const q = `'${folderId}' in parents and trashed=false and mimeType!='application/vnd.google-apps.folder'`;
    const r = await driveFetch('https://www.googleapis.com/drive/v3/files?q=' + encodeURIComponent(q) + '&orderBy=name&pageSize=80&fields=files(id,name,mimeType,size)');
    const d = await r.json();
    return {
      success: true,
      files: (d.files || []).map((f) => ({ id: f.id, name: f.name, mimeType: f.mimeType, size: Number(f.size || 0), checked: true }))
    };
  }

  if (fnName === 'convertUploadedFile') {
    const p = args[0] || {};
    const opts = p.options || {};
    const blob = base64ToBlob(p.base64Data, p.mimeType);
    const ext = (p.fileName.split('.').pop() || '').toLowerCase();

    // PDF passthrough when target is PDF
    if (ext === 'pdf' && opts.targetFormat === 'pdf') {
      if (opts.returnBase64Only) return { success: true, base64: p.base64Data, fileName: p.fileName };
      return await deliverDocumentOutput(p.base64Data, p.fileName, 'application/pdf', opts.destTarget, 'Konverter');
    }

    // Image -> PDF offline using pdf-lib
    if ((p.mimeType || '').startsWith('image/') && opts.targetFormat === 'pdf') {
      const pdfB64 = await buildImagesToPdfBase64([p.base64Data], opts.paperSize || 'A4', opts.orientation || 'portrait', opts.customMargins || { top: 15, bottom: 15, left: 15, right: 15 }, 'fit', opts.customWidthMm, opts.customHeightMm);
      const outName = p.fileName.replace(/\.[^.]+$/, '') + '.pdf';
      if (opts.returnBase64Only) return { success: true, base64: pdfB64, fileName: outName };
      return await deliverDocumentOutput(pdfB64, outName, 'application/pdf', opts.destTarget, 'Konverter');
    }

    // Complex Word/Excel/PDF cross-conversion via Google Drive REST API (free when logged in)
    if (!isUserLoggedIn()) {
      throw new Error('Konversi Office (.docx/.xlsx) ↔ PDF membutuhkan Login Google gratis agar tata letak 100% presisi. Klik tombol Login di atas.');
    }
    const conv = await convertViaDriveRest(blob, p.fileName, p.mimeType, opts.targetFormat, opts);
    if (opts.returnBase64Only) return conv;
    return await deliverDocumentOutput(conv.base64, conv.fileName, conv.mimeType, opts.destTarget, 'Konverter');
  }

  if (fnName === 'convertDriveFolderBatch') {
    if (!isUserLoggedIn()) throw new Error('Login Google terlebih dahulu untuk konversi folder Drive.');
    const p = args[0] || {};
    const opts = p.options || {};
    const results = [], errors = [];
    for (const fileId of (p.fileIds || [])) {
      try {
        const metaRes = await driveFetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?fields=id,name,mimeType`);
        const meta = await metaRes.json();
        const isGoogleNative = (meta.mimeType || '').startsWith('application/vnd.google-apps.');
        let fileBlob, effMime = meta.mimeType;

        if (isGoogleNative) {
          const expMime = opts.targetFormat === 'docx'
            ? 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
            : opts.targetFormat === 'xlsx'
            ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
            : 'application/pdf';
          const expRes = await driveFetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}/export?mimeType=${encodeURIComponent(expMime)}`);
          const outBlob = await expRes.blob();
          const b64 = await blobToDataUrl(outBlob);
          const outName = meta.name.replace(/\.[^.]+$/, '') + '.' + (opts.targetFormat || 'pdf');
          if (opts.returnBase64Only) results.push({ success: true, base64: b64, fileName: outName });
          else results.push(await deliverDocumentOutput(b64, outName, expMime, opts.destTarget, 'Konverter'));
        } else {
          const dlRes = await driveFetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media`);
          fileBlob = await dlRes.blob();
          const b64In = await blobToDataUrl(fileBlob);
          const one = await pwaBackendCall('convertUploadedFile', { base64Data: b64In, fileName: meta.name, mimeType: effMime, options: opts });
          results.push(one);
        }
      } catch (err) {
        errors.push({ fileName: fileId, error: err.message });
      }
    }
    return { success: true, results, errors };
  }

  if (fnName === 'exportScannedPagesToOffice') {
    const p = args[0] || {};
    const dest = p.destTarget || (isUserLoggedIn() ? 'both' : 'local');
    // Offline-capable Word (Presisi Gambar) — works 100% even without login!
    if (p.targetMode === 'docx_image') {
      const docxB64 = await buildImagesToDocxBase64(p.pagesBase64 || [], p.paperSize || 'A4', p.orientation || 'portrait');
      return await deliverDocumentOutput(
        docxB64,
        (p.fileName || 'SCAN') + '.docx',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        dest,
        'Scan Dokumen'
      );
    }
    // OCR modes use Google Drive OCR import when logged in
    if (!isUserLoggedIn()) {
      throw new Error('Mode OCR Teks membutuhkan Login Google gratis. Untuk tanpa login, gunakan PDF, Word (Presisi), atau JPG.');
    }
    const pdfB64 = await buildImagesToPdfBase64(p.pagesBase64 || [], p.paperSize || 'A4', p.orientation || 'portrait', { top: 10, bottom: 10, left: 10, right: 10 }, 'fit');
    const pdfBlob = base64ToBlob(pdfB64, 'application/pdf');
    const targetFmt = p.targetMode === 'xlsx_ocr' ? 'xlsx' : 'docx';
    const conv = await convertViaDriveRest(pdfBlob, (p.fileName || 'SCAN') + '.pdf', 'application/pdf', targetFmt, {});
    return await deliverDocumentOutput(conv.base64, conv.fileName, conv.mimeType, dest, 'Scan Dokumen');
  }

  throw new Error('Fungsi tidak dikenali: ' + fnName);
}
