// ============================================================
// STATE
// ============================================================
const state = {
  apiKey: localStorage.getItem('rank_api_key') || '',
  results: [],
  isRunning: false,
  activeFolderId: null,   // folder đang được load vào checker
  editingFolderId: null   // folder đang được edit trong form
};

// ============================================================
// TABS
// ============================================================
document.querySelectorAll('.tab').forEach(tab => {
  tab.addEventListener('click', () => {
    const target = tab.dataset.tab;
    document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
    document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
    tab.classList.add('active');
    document.getElementById('tab-' + target).classList.add('active');
  });
});

// ============================================================
// API KEY
// ============================================================
const apiKeyInput = document.getElementById('api-key');
apiKeyInput.value = state.apiKey;

document.getElementById('btn-toggle-key').addEventListener('click', () => {
  apiKeyInput.type = apiKeyInput.type === 'password' ? 'text' : 'password';
});

document.getElementById('btn-save-key').addEventListener('click', () => {
  const key = apiKeyInput.value.trim();
  if (!key) { showToast('⚠️ Vui lòng nhập API key!', 'error'); return; }
  localStorage.setItem('rank_api_key', key);
  state.apiKey = key;
  showToast('✅ Đã lưu API key!', 'success');
});

// ============================================================
// CLEAR CHECKER
// ============================================================
document.getElementById('btn-clear').addEventListener('click', () => {
  document.getElementById('keywords').value = '';
  document.getElementById('domain').value = '';
  document.getElementById('results-section').style.display = 'none';
  document.getElementById('progress-wrap').style.display = 'none';
  document.getElementById('btn-export').style.display = 'none';
  document.getElementById('compare-notice').style.display = 'none';
  state.results = [];
  clearActiveFolder();
});

// ============================================================
// FOLDER STORAGE HELPERS
// ============================================================
function getFolders() {
  return JSON.parse(localStorage.getItem('rank_folders') || '[]');
}
function saveFolders(folders) {
  localStorage.setItem('rank_folders', JSON.stringify(folders));
}
function getHistory(folderId) {
  return JSON.parse(localStorage.getItem('rank_history_' + folderId) || 'null');
}
function saveHistory(folderId, data) {
  localStorage.setItem('rank_history_' + folderId, JSON.stringify(data));
}
function genId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

// ============================================================
// ACTIVE FOLDER (loaded into checker)
// ============================================================
function setActiveFolder(folder) {
  state.activeFolderId = folder.id;
  document.getElementById('active-folder-name').textContent = folder.name;
  document.getElementById('active-folder-bar').style.display = 'flex';
  document.getElementById('keywords').value = folder.keywords.join('\n');
  document.getElementById('domain').value = folder.domain;
}

function clearActiveFolder() {
  state.activeFolderId = null;
  document.getElementById('active-folder-bar').style.display = 'none';
  document.getElementById('active-folder-name').textContent = '';
}

document.getElementById('btn-clear-folder').addEventListener('click', clearActiveFolder);

// ============================================================
// FOLDER FORM
// ============================================================
let editingFolderId = null;

document.getElementById('btn-new-folder').addEventListener('click', () => {
  editingFolderId = null;
  document.getElementById('folder-form-title').textContent = '✨ Tạo Folder mới';
  document.getElementById('ff-name').value = '';
  document.getElementById('ff-domain').value = '';
  document.getElementById('ff-keywords').value = '';
  const form = document.getElementById('folder-form');
  form.style.display = form.style.display === 'none' ? 'block' : 'none';
});

document.getElementById('btn-cancel-folder').addEventListener('click', () => {
  document.getElementById('folder-form').style.display = 'none';
  editingFolderId = null;
});

document.getElementById('btn-save-folder').addEventListener('click', () => {
  const name = document.getElementById('ff-name').value.trim();
  const domain = document.getElementById('ff-domain').value.trim();
  const kwRaw = document.getElementById('ff-keywords').value.trim();

  if (!name) { showToast('⚠️ Vui lòng nhập tên folder!', 'error'); return; }
  if (!domain) { showToast('⚠️ Vui lòng nhập domain!', 'error'); return; }
  if (!kwRaw) { showToast('⚠️ Vui lòng nhập từ khóa!', 'error'); return; }

  const keywords = kwRaw.split('\n').map(k => k.trim()).filter(Boolean);
  const folders = getFolders();

  if (editingFolderId) {
    const idx = folders.findIndex(f => f.id === editingFolderId);
    if (idx !== -1) {
      folders[idx] = { ...folders[idx], name, domain, keywords, updatedAt: new Date().toISOString() };
      showToast('✅ Đã cập nhật folder!', 'success');
    }
    editingFolderId = null;
  } else {
    folders.push({ id: genId(), name, domain, keywords, createdAt: new Date().toISOString() });
    showToast('✅ Đã tạo folder!', 'success');
  }

  saveFolders(folders);
  document.getElementById('folder-form').style.display = 'none';
  renderFolders();
});

// ============================================================
// RENDER FOLDERS
// ============================================================
function renderFolders() {
  const folders = getFolders();
  const list = document.getElementById('folder-list');
  const empty = document.getElementById('folder-empty');
  list.innerHTML = '';

  if (folders.length === 0) {
    empty.style.display = 'block';
    return;
  }
  empty.style.display = 'none';

  folders.forEach(folder => {
    const history = getHistory(folder.id);
    const kwCount = folder.keywords.length;
    const card = document.createElement('div');
    card.className = 'folder-card';

    let historyHtml = '';
    if (history) {
      const dt = new Date(history.checkedAt);
      const dtStr = dt.toLocaleDateString('vi-VN') + ' ' + dt.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
      const found = history.results.filter(r => r.found).length;
      const notFound = history.results.length - found;
      historyHtml = `
        <div class="folder-card-history has-data">
          <div class="folder-history-row">
            <span class="folder-history-label">🕒 Lần kiểm tra cuối</span>
            <span class="folder-history-value has-data">${dtStr}</span>
          </div>
          <div class="history-stats" style="margin-top:.4rem">
            <span class="hstat hstat-up">✅ ${found} tìm thấy</span>
            <span class="hstat hstat-down">❌ ${notFound} không thấy</span>
          </div>
        </div>`;
    } else {
      historyHtml = `<div class="folder-card-history"><span style="font-size:.78rem;color:var(--text-muted)">⏳ Chưa có lịch sử kiểm tra</span></div>`;
    }

    card.innerHTML = `
      <div class="folder-card-header">
        <div class="folder-card-name">📁 ${escapeHtml(folder.name)}</div>
        <div class="folder-card-actions">
          <button class="btn-icon" title="Sửa" onclick="editFolder('${folder.id}')">✏️</button>
          <button class="btn-icon danger" title="Xóa" onclick="deleteFolder('${folder.id}')">🗑️</button>
        </div>
      </div>
      <div class="folder-card-meta">
        <span class="folder-meta-chip">🌐 ${escapeHtml(folder.domain)}</span>
        <span class="folder-meta-chip">🔑 ${kwCount} từ khóa</span>
        <span class="folder-meta-chip">📅 ${new Date(folder.createdAt).toLocaleDateString('vi-VN')}</span>
      </div>
      ${historyHtml}
      <div class="folder-card-footer">
        <button class="btn-load" onclick="loadFolderToChecker('${folder.id}')">
          ▶️ Tải lên Checker
        </button>
        ${history ? `<button class="btn-icon" title="Xóa lịch sử" onclick="clearFolderHistory('${folder.id}')">🔄</button>` : ''}
      </div>`;
    list.appendChild(card);
  });
}

// ============================================================
// FOLDER ACTIONS
// ============================================================
function loadFolderToChecker(folderId) {
  const folders = getFolders();
  const folder = folders.find(f => f.id === folderId);
  if (!folder) return;
  setActiveFolder(folder);
  // Switch to checker tab
  document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
  document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
  document.querySelector('[data-tab="checker"]').classList.add('active');
  document.getElementById('tab-checker').classList.add('active');
  showToast(`📁 Đã tải folder: ${folder.name}`, 'success');
}

function editFolder(folderId) {
  const folders = getFolders();
  const folder = folders.find(f => f.id === folderId);
  if (!folder) return;
  editingFolderId = folderId;
  document.getElementById('folder-form-title').textContent = '✏️ Chỉnh sửa Folder';
  document.getElementById('ff-name').value = folder.name;
  document.getElementById('ff-domain').value = folder.domain;
  document.getElementById('ff-keywords').value = folder.keywords.join('\n');
  document.getElementById('folder-form').style.display = 'block';
  document.getElementById('folder-form').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function deleteFolder(folderId) {
  if (!confirm('Bạn chắc chắn muốn xóa folder này? Lịch sử kiểm tra cũng sẽ bị xóa.')) return;
  let folders = getFolders();
  folders = folders.filter(f => f.id !== folderId);
  saveFolders(folders);
  localStorage.removeItem('rank_history_' + folderId);
  if (state.activeFolderId === folderId) clearActiveFolder();
  renderFolders();
  showToast('🗑️ Đã xóa folder!', '');
}

function clearFolderHistory(folderId) {
  if (!confirm('Xóa lịch sử kiểm tra của folder này?')) return;
  localStorage.removeItem('rank_history_' + folderId);
  renderFolders();
  showToast('🔄 Đã xóa lịch sử!', '');
}

// ============================================================
// COMPARISON LOGIC
// ============================================================
function compareResults(current, previous) {
  // Returns map: keyword -> { delta, prevRank, type }
  const map = {};
  if (!previous || !previous.results) return map;
  const prevMap = {};
  previous.results.forEach(r => { prevMap[r.keyword] = r; });

  current.forEach(r => {
    const prev = prevMap[r.keyword];
    if (!prev) { map[r.keyword] = { type: 'na' }; return; }
    if (r.found && prev.found) {
      const delta = prev.rank - r.rank; // positive = improved
      if (delta > 0) map[r.keyword] = { type: 'up', delta, prevRank: prev.rank };
      else if (delta < 0) map[r.keyword] = { type: 'down', delta: Math.abs(delta), prevRank: prev.rank };
      else map[r.keyword] = { type: 'same', prevRank: prev.rank };
    } else if (r.found && !prev.found) {
      map[r.keyword] = { type: 'new' };
    } else if (!r.found && prev.found) {
      map[r.keyword] = { type: 'lost', prevRank: prev.rank };
    } else {
      map[r.keyword] = { type: 'same' };
    }
  });
  return map;
}

function changeBadgeHtml(cmp) {
  if (!cmp) return '<span class="change-na">—</span>';
  switch (cmp.type) {
    case 'up':   return `<span class="change-badge change-up">↑ ${cmp.delta}</span>`;
    case 'down': return `<span class="change-badge change-down">↓ ${cmp.delta}</span>`;
    case 'same': return `<span class="change-badge change-same">→</span>`;
    case 'new':  return `<span class="change-badge change-new">🆕 Mới</span>`;
    case 'lost': return `<span class="change-badge change-lost">💀 Mất</span>`;
    default:     return '<span class="change-na">—</span>';
  }
}

// ============================================================
// MAIN CHECK FLOW
// ============================================================
document.getElementById('btn-check').addEventListener('click', async () => {
  if (state.isRunning) return;

  const keywordsRaw = document.getElementById('keywords').value.trim();
  const domain = document.getElementById('domain').value.trim();
  if (!keywordsRaw) { showToast('⚠️ Vui lòng nhập từ khóa!', 'error'); return; }
  if (!domain) { showToast('⚠️ Vui lòng nhập tên miền!', 'error'); return; }

  const keywords = keywordsRaw.split('\n').map(k => k.trim()).filter(Boolean);
  const engine = document.getElementById('engine').value;
  const location = document.getElementById('location').value;
  const language = document.getElementById('language').value;
  const numResults = parseInt(document.getElementById('num-results').value);
  const device = document.getElementById('device').value;

  // Load previous history for comparison
  const histKey = state.activeFolderId || hashKey(domain, engine, location, language);
  const previousHistory = getHistory(histKey);

  state.isRunning = true;
  state.results = [];

  const btnCheck = document.getElementById('btn-check');
  btnCheck.disabled = true;
  btnCheck.innerHTML = `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="spin"><path d="M21 12a9 9 0 1 1-6.219-8.56"/></svg> Đang kiểm tra...`;

  document.getElementById('progress-wrap').style.display = 'block';
  document.getElementById('results-section').style.display = 'none';
  document.getElementById('compare-notice').style.display = 'none';
  document.getElementById('btn-export').style.display = 'none';
  document.getElementById('results-body').innerHTML = '';

  for (let i = 0; i < keywords.length; i++) {
    const kw = keywords[i];
    updateProgress(i, keywords.length, kw);
    const result = state.apiKey
      ? await fetchRankFromAPI(kw, domain, engine, location, language, numResults, device)
      : await fakeFetchRank(kw, domain, numResults);
    state.results.push(result);
    if (i < keywords.length - 1) await sleep(500);
  }

  updateProgress(keywords.length, keywords.length, '');

  // Compare with previous
  const cmpMap = compareResults(state.results, previousHistory);
  const hasComparison = previousHistory !== null;

  // Render rows
  const tbody = document.getElementById('results-body');
  tbody.innerHTML = '';
  state.results.forEach((r, i) => appendRow(tbody, i + 1, r, cmpMap[r.keyword]));

  // Save current as new history
  saveHistory(histKey, {
    domain, engine, location, language, numResults,
    checkedAt: new Date().toISOString(),
    results: state.results
  });

  showResults(cmpMap, hasComparison, previousHistory);
  if (state.activeFolderId) renderFolders();

  state.isRunning = false;
  btnCheck.disabled = false;
  btnCheck.innerHTML = `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></svg> Kiểm Tra Ngay`;
});

// ============================================================
// SERPER.DEV API
// ============================================================
async function fetchRankFromAPI(keyword, domain, engine, location, language, numResults, device) {
  try {
    const serperEngine = engine === 'yahoo' ? 'google' : engine;
    const body = {
      q: keyword,
      gl: getCountryCode(location),
      hl: language,
      num: numResults,
      autocorrect: false
    };
    if (device === 'mobile') body.device = 'mobile';

    const res = await fetch(`https://${serperEngine}.serper.dev/search`, {
      method: 'POST',
      headers: { 'X-API-KEY': state.apiKey, 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || 'API error ' + res.status);
    }
    const data = await res.json();
    const organic = data.organic || [];
    const cleanDomain = cleanDomainStr(domain);

    for (let i = 0; i < organic.length; i++) {
      const item = organic[i];
      if (extractDomain(item.link || '').includes(cleanDomain)) {
        return { keyword, rank: item.position || (i + 1), url: item.link || '', title: item.title || '', found: true };
      }
    }
    return { keyword, rank: null, url: '', title: '', found: false };
  } catch (e) {
    console.error('Serper API Error:', e);
    return { keyword, rank: null, url: '', title: 'Lỗi: ' + e.message, found: false, error: true };
  }
}

// ============================================================
// DEMO MODE
// ============================================================
async function fakeFetchRank(keyword, domain, numResults) {
  await sleep(350 + Math.random() * 350);
  if (Math.random() < 0.6) {
    const rank = Math.floor(Math.random() * Math.min(numResults, 50)) + 1;
    return { keyword, rank, url: `https://${domain}/${slugify(keyword)}/`, title: `${keyword} | ${domain}`, found: true, demo: true };
  }
  return { keyword, rank: null, url: '', title: '', found: false, demo: true };
}

// ============================================================
// RENDER ROW
// ============================================================
function appendRow(tbody, index, result, cmp) {
  const tr = document.createElement('tr');

  let rankHtml;
  if (result.rank === null) rankHtml = `<span class="rank-badge rank-none">Không thấy</span>`;
  else if (result.rank <= 3) rankHtml = `<span class="rank-badge rank-top3">#${result.rank}</span>`;
  else if (result.rank <= 10) rankHtml = `<span class="rank-badge rank-top10">#${result.rank}</span>`;
  else if (result.rank <= 50) rankHtml = `<span class="rank-badge rank-top50">#${result.rank}</span>`;
  else rankHtml = `<span class="rank-badge rank-other">#${result.rank}</span>`;

  const urlHtml = result.url ? `<div class="url-cell"><a href="${result.url}" target="_blank" rel="noopener">${result.url}</a></div>` : `<span style="color:var(--text-muted)">—</span>`;
  const titleHtml = result.title ? `<div class="title-cell" title="${escapeHtml(result.title)}">${escapeHtml(result.title)}</div>` : `<span style="color:var(--text-muted)">—</span>`;
  const statusHtml = result.error
    ? `<span style="color:var(--warning);font-size:.76rem">⚠️ Lỗi</span>`
    : result.found
    ? `<span class="status-found">✅ Tìm thấy${result.demo ? ' <small style="opacity:.4">(demo)</small>' : ''}</span>`
    : `<span class="status-notfound">❌ Không thấy${result.demo ? ' <small style="opacity:.4">(demo)</small>' : ''}</span>`;

  tr.innerHTML = `
    <td>${index}</td>
    <td><strong>${escapeHtml(result.keyword)}</strong></td>
    <td>${rankHtml}</td>
    <td>${changeBadgeHtml(cmp)}</td>
    <td>${urlHtml}</td>
    <td>${titleHtml}</td>
    <td>${statusHtml}</td>`;

  tr.style.opacity = '0'; tr.style.transform = 'translateY(6px)';
  tbody.appendChild(tr);
  requestAnimationFrame(() => {
    tr.style.transition = 'opacity .28s, transform .28s';
    tr.style.opacity = '1'; tr.style.transform = 'translateY(0)';
  });
}

// ============================================================
// SHOW RESULTS + COMPARE NOTICE
// ============================================================
function showResults(cmpMap, hasComparison, previousHistory) {
  const found = state.results.filter(r => r.found).length;
  const notFound = state.results.length - found;
  let upCount = 0, downCount = 0;
  Object.values(cmpMap).forEach(c => {
    if (c.type === 'up') upCount++;
    if (c.type === 'down') downCount++;
  });

  let summaryHtml = `
    <span class="summary-chip chip-total">📊 ${state.results.length} từ khóa</span>
    <span class="summary-chip chip-found">✅ ${found} tìm thấy</span>
    <span class="summary-chip chip-notfound">❌ ${notFound} không thấy</span>`;
  if (hasComparison) {
    if (upCount) summaryHtml += `<span class="summary-chip chip-up">↑ ${upCount} tăng</span>`;
    if (downCount) summaryHtml += `<span class="summary-chip chip-down">↓ ${downCount} giảm</span>`;
  }
  document.getElementById('results-summary').innerHTML = summaryHtml;

  if (hasComparison && previousHistory) {
    const prevDt = new Date(previousHistory.checkedAt);
    const prevDtStr = prevDt.toLocaleDateString('vi-VN') + ' ' + prevDt.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
    const notice = document.getElementById('compare-notice');
    notice.style.display = 'flex';
    notice.innerHTML = `📊 So sánh với lần kiểm tra trước: <strong>${prevDtStr}</strong> &nbsp;|&nbsp; ↑ ${upCount} tăng &nbsp; ↓ ${downCount} giảm`;
  }

  document.getElementById('results-section').style.display = 'block';
  document.getElementById('btn-export').style.display = 'inline-flex';

  if (!state.apiKey) showToast('ℹ️ Chế độ Demo — vào "API" để dùng dữ liệu thực.', '');
  else showToast(`✅ Đã kiểm tra xong ${state.results.length} từ khóa!`, 'success');
}

// ============================================================
// PROGRESS
// ============================================================
function updateProgress(done, total, kw) {
  const pct = total === 0 ? 100 : Math.round((done / total) * 100);
  document.getElementById('progress-bar').style.width = pct + '%';
  document.getElementById('progress-text').textContent = done < total
    ? `Đang kiểm tra (${done}/${total}): "${kw}"`
    : `✅ Hoàn thành ${total} từ khóa!`;
}

// ============================================================
// EXPORT CSV
// ============================================================
document.getElementById('btn-export').addEventListener('click', () => {
  if (!state.results.length) return;
  const header = ['STT', 'Từ khóa', 'Thứ hạng', 'URL', 'Tiêu đề', 'Trạng thái'];
  const rows = state.results.map((r, i) => [
    i + 1, `"${r.keyword}"`,
    r.rank !== null ? r.rank : 'Không tìm thấy',
    `"${r.url}"`, `"${r.title}"`,
    r.found ? 'Tìm thấy' : 'Không tìm thấy'
  ]);
  const csv = '\uFEFF' + [header, ...rows].map(r => r.join(',')).join('\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
  a.download = `keyword-rank-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  showToast('📥 Đã xuất file CSV!', 'success');
});

// ============================================================
// HELPERS
// ============================================================
function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

function showToast(msg, type) {
  const t = document.getElementById('toast');
  t.textContent = msg; t.className = 'toast show ' + (type || '');
  clearTimeout(t._timer);
  t._timer = setTimeout(() => { t.className = 'toast'; }, 3500);
}

function escapeHtml(s) {
  return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

function cleanDomainStr(d) {
  return d.replace(/^https?:\/\//, '').replace(/^www\./, '').split('/')[0].toLowerCase();
}

function extractDomain(url) {
  try { return new URL(url).hostname.replace(/^www\./, '').toLowerCase(); } catch { return ''; }
}

function slugify(s) { return s.toLowerCase().replace(/\s+/g, '-').replace(/[^\w-]/g, ''); }

function hashKey(domain, engine, location, language) {
  return btoa(encodeURIComponent([domain, engine, location, language].join('|'))).slice(0, 20);
}

function getCountryCode(location) {
  const map = {
    'Vietnam':'vn','United States':'us','United Kingdom':'gb',
    'Australia':'au','Canada':'ca','Singapore':'sg',
    'Japan':'jp','South Korea':'kr','Germany':'de','France':'fr'
  };
  return map[location] || 'us';
}

// ============================================================
// INIT
// ============================================================
renderFolders();
