/* ============================================================
   AX Revenue OS — Common JavaScript
   ============================================================ */

// --- Sidebar Toggle (Mobile) ---
function toggleSidebar() {
  const sidebar = document.querySelector('.sidebar');
  if (sidebar) sidebar.classList.toggle('open');
}

document.addEventListener('click', (e) => {
  const sidebar = document.querySelector('.sidebar');
  if (!sidebar) return;
  if (sidebar.classList.contains('open') &&
      !sidebar.contains(e.target) &&
      !e.target.closest('.hamburger')) {
    sidebar.classList.remove('open');
  }
});

// --- Active Nav Highlight ---
function setActiveNav() {
  const path = window.location.pathname.split('/').pop() || 'index.html';
  document.querySelectorAll('.nav-item').forEach(item => {
    const href = item.getAttribute('href');
    if (href === path) item.classList.add('active');
    else item.classList.remove('active');
  });
}
document.addEventListener('DOMContentLoaded', setActiveNav);

// --- Toast Notifications ---
function showToast(message, type = 'info', duration = 3000) {
  let container = document.querySelector('.toast-container');
  if (!container) {
    container = document.createElement('div');
    container.className = 'toast-container';
    document.body.appendChild(container);
  }
  const toast = document.createElement('div');
  toast.className = 'toast';
  if (type === 'success') toast.style.background = 'var(--success)';
  else if (type === 'error') toast.style.background = 'var(--danger)';
  else if (type === 'warning') toast.style.background = 'var(--warning)';
  toast.textContent = message;
  container.appendChild(toast);
  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateX(100%)';
    toast.style.transition = 'all 0.3s ease';
    setTimeout(() => toast.remove(), 300);
  }, duration);
}

// --- Modal Helpers ---
function openModal(id) {
  const overlay = document.getElementById(id);
  if (overlay) overlay.classList.add('active');
}
function closeModal(id) {
  const overlay = document.getElementById(id);
  if (overlay) overlay.classList.remove('active');
}
document.addEventListener('click', (e) => {
  if (e.target.classList.contains('modal-overlay')) {
    e.target.classList.remove('active');
  }
});

// --- Number Formatting ---
function formatNumber(n) {
  if (n >= 100000000) return (n / 100000000).toFixed(1) + '억';
  if (n >= 10000) return (n / 10000).toFixed(1) + '만';
  return n.toLocaleString('ko-KR');
}
function formatCurrency(n, currency = 'KRW') {
  if (currency === 'USD') return '$' + n.toLocaleString('en-US');
  if (currency === 'JPY') return '¥' + n.toLocaleString('ja-JP');
  return '₩' + n.toLocaleString('ko-KR');
}
function formatCurrencyShort(n) {
  if (n >= 100000000) return '₩' + (n / 100000000).toFixed(1) + '억';
  if (n >= 10000) return '₩' + (n / 10000).toFixed(0) + '만';
  return '₩' + n.toLocaleString('ko-KR');
}
function formatPct(v, digits = 1) {
  if (v == null || isNaN(v)) return '-';
  return (v * 100).toFixed(digits) + '%';
}

// --- Date Formatting ---
function formatDate(d) {
  if (!d) return '-';
  const date = new Date(d);
  return `${date.getFullYear()}.${String(date.getMonth() + 1).padStart(2, '0')}.${String(date.getDate()).padStart(2, '0')}`;
}
function formatDateKorean(d) {
  if (!d) return '-';
  const date = new Date(d);
  const days = ['일','월','화','수','목','금','토'];
  return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')} (${days[date.getDay()]})`;
}
function daysUntil(d) {
  if (!d) return null;
  const target = new Date(d);
  target.setHours(0,0,0,0);
  const today = new Date();
  today.setHours(0,0,0,0);
  return Math.round((target - today) / 86400000);
}
function ddayLabel(days) {
  if (days == null) return '-';
  if (days < 0) return `D+${Math.abs(days)}`;
  if (days === 0) return 'D-DAY';
  return `D-${days}`;
}
function ddayClass(days) {
  if (days == null) return '';
  if (days < 0) return 'urgent';
  if (days <= 3) return 'urgent';
  if (days <= 7) return 'warn';
  return 'ok';
}

// --- Local Storage Helpers ---
const Store = {
  get(key, fallback = null) {
    try {
      const val = localStorage.getItem('axros_' + key);
      return val ? JSON.parse(val) : fallback;
    } catch { return fallback; }
  },
  set(key, val) { localStorage.setItem('axros_' + key, JSON.stringify(val)); },
  remove(key) { localStorage.removeItem('axros_' + key); }
};

// --- Sidebar HTML Generator ---
function renderSidebar(activePage, badgeCount = 0) {
  return `
  <aside class="sidebar" id="sidebar">
    <div class="sidebar-header">
      <a href="index.html" class="sidebar-brand">
        <div class="sidebar-brand-logo">AX</div>
        <div class="sidebar-brand-text">
          <span class="sidebar-brand-name">Revenue OS</span>
          <span class="sidebar-brand-tag">AI × Revenue</span>
        </div>
      </a>
    </div>
    <nav class="sidebar-nav">
      <div class="nav-section-label">Overview</div>
      <a href="dashboard.html" class="nav-item ${activePage === 'dashboard' ? 'active' : ''}">
        <span class="nav-item-icon">&#x1F4CA;</span> 대시보드
      </a>
      <a href="alerts.html" class="nav-item ${activePage === 'alerts' ? 'active' : ''}">
        <span class="nav-item-icon">&#x1F514;</span> 알림 센터
        ${badgeCount > 0 ? `<span class="nav-item-badge">${badgeCount}</span>` : ''}
      </a>
      <a href="analytics.html" class="nav-item ${activePage === 'analytics' ? 'active' : ''}">
        <span class="nav-item-icon">&#x1F4C8;</span> 분석 리포트
      </a>

      <div class="nav-section-label">Contracts</div>
      <a href="contracts.html" class="nav-item ${activePage === 'contracts' ? 'active' : ''}">
        <span class="nav-item-icon">&#x1F4C4;</span> 계약 목록
      </a>
      <a href="contract-upload.html" class="nav-item ${activePage === 'upload' ? 'active' : ''}">
        <span class="nav-item-icon">&#x1F4E4;</span> 계약서 업로드
      </a>

      <div class="nav-section-label">Solutions</div>
      <a href="solutions.html" class="nav-item ${activePage === 'solutions' ? 'active' : ''}">
        <span class="nav-item-icon">&#x1F9E9;</span> 솔루션 전체
      </a>

      <div class="nav-section-label">AI × Ontology</div>
      <a href="ai-advisor.html" class="nav-item ${activePage === 'advisor' ? 'active' : ''}">
        <span class="nav-item-icon">&#x1F916;</span> AI 전략 어드바이저
      </a>
      <a href="chatbot.html" class="nav-item ${activePage === 'chatbot' ? 'active' : ''}">
        <span class="nav-item-icon">&#x1F4AC;</span> 챗봇 (RAG)
      </a>
      <a href="ontology.html" class="nav-item ${activePage === 'ontology' ? 'active' : ''}">
        <span class="nav-item-icon">&#x1F9EC;</span> 온톨로지
      </a>

      <div class="nav-section-label">System</div>
      <a href="manual.html" class="nav-item ${activePage === 'manual' ? 'active' : ''}">
        <span class="nav-item-icon">&#x1F4D6;</span> 사용 매뉴얼
      </a>
      <a href="architecture.html" class="nav-item ${activePage === 'architecture' ? 'active' : ''}">
        <span class="nav-item-icon">&#x1F5FA;</span> 구조도
      </a>
    </nav>
    <div class="sidebar-footer">
      <button class="sidebar-api-btn" onclick="openApiKeyModal()">
        <span class="sidebar-api-icon" id="sidebarApiIcon">&#x1F511;</span>
        <span class="sidebar-api-text">
          <span id="sidebarApiLabel">Gemini API 키</span>
          <span class="sidebar-api-status" id="sidebarApiStatus"></span>
        </span>
      </button>
      <button class="sidebar-api-btn" onclick="openModal('supabaseModal')" style="margin-top:6px;" id="sidebarSupabaseBtn">
        <span class="sidebar-api-icon" id="sidebarDbIcon">&#x1F5C4;</span>
        <span class="sidebar-api-text">
          <span id="sidebarDbLabel">Supabase DB</span>
          <span class="sidebar-api-status" id="sidebarDbStatus"></span>
        </span>
      </button>
      <div style="font-size:0.68rem; color:rgba(255,255,255,0.25); margin-top:10px; text-align:center;">AX Revenue OS v1.0</div>
    </div>
  </aside>
  ${renderApiModals()}`;
}

function renderApiModals() {
  return `
  <!-- Gemini API Modal -->
  <div class="modal-overlay" id="geminiApiModal">
    <div class="modal">
      <div class="modal-header" style="display:flex; justify-content:space-between; align-items:center;">
        <h3 style="display:flex; align-items:center; gap:10px;">
          <span style="font-size:1.25rem;">&#x1F511;</span> Gemini API 키 설정
        </h3>
        <button class="btn btn-sm btn-secondary" onclick="closeModal('geminiApiModal')" style="font-size:1rem; padding:4px 10px;">&#x2715;</button>
      </div>
      <div class="modal-body">
        <div style="padding:14px; background:var(--primary-bg); border-radius:var(--radius-md); margin-bottom:18px;">
          <p style="font-size:0.8125rem; color:var(--primary-dark); font-weight:600; margin-bottom:4px;">계약서 AI 파싱, 챗봇, 전략 추천에 사용</p>
          <p style="font-size:0.75rem; color:var(--text-tertiary);">Gemini 1.5 Pro / 2.0 Flash 기반</p>
        </div>
        <div class="form-group">
          <label class="form-label">API Key</label>
          <div style="position:relative;">
            <input type="password" class="form-input" id="geminiKeyInput" placeholder="AIza..." style="padding-right:44px;">
            <button onclick="toggleKeyVisibility()" style="position:absolute; right:8px; top:50%; transform:translateY(-50%); background:none; border:none; cursor:pointer; font-size:1.1rem; color:var(--text-tertiary);" id="toggleKeyBtn">&#x1F441;</button>
          </div>
        </div>
        <div id="geminiKeyStatus" style="margin-top:8px;"></div>
        <div style="margin-top:14px; padding:12px 14px; background:var(--gray-50); border-radius:var(--radius-sm); border:1px solid var(--gray-200);">
          <p style="font-size:0.75rem; font-weight:600; color:var(--text-secondary); margin-bottom:6px;">발급 방법</p>
          <ol style="font-size:0.75rem; color:var(--text-tertiary); padding-left:16px; line-height:1.8;">
            <li><a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener" style="color:var(--primary); font-weight:600;">Google AI Studio</a> 접속</li>
            <li>Create API Key 클릭 → 복사 → 위 입력란 붙여넣기</li>
          </ol>
        </div>
        <p style="font-size:0.68rem; color:var(--text-disabled); margin-top:10px;">&#x1F512; 키는 브라우저 localStorage에만 저장됩니다.</p>
      </div>
      <div class="modal-footer">
        <button class="btn btn-secondary" onclick="removeApiKey()">키 삭제</button>
        <div style="flex:1;"></div>
        <button class="btn btn-secondary" onclick="closeModal('geminiApiModal')">취소</button>
        <button class="btn btn-primary" onclick="saveGeminiKey()">&#x1F511; 저장</button>
      </div>
    </div>
  </div>

  <!-- Supabase Modal -->
  <div class="modal-overlay" id="supabaseModal">
    <div class="modal" style="max-width:520px;">
      <div class="modal-header" style="display:flex; justify-content:space-between; align-items:center;">
        <h3 style="display:flex; align-items:center; gap:10px;">
          <span style="font-size:1.25rem;">&#x1F5C4;</span> Supabase DB 연결
        </h3>
        <button class="btn btn-sm btn-secondary" onclick="closeModal('supabaseModal')" style="font-size:1rem; padding:4px 10px;">&#x2715;</button>
      </div>
      <div class="modal-body">
        <div style="padding:14px; background:var(--accent-bg); border-radius:var(--radius-md); margin-bottom:18px;">
          <p style="font-size:0.8125rem; color:var(--accent-dark); font-weight:600; margin-bottom:4px;">계약·지불·KPI 영구 저장</p>
          <p style="font-size:0.75rem; color:var(--text-tertiary);">Auth + Database + Storage 통합</p>
        </div>
        <div class="form-group">
          <label class="form-label">Project URL</label>
          <input type="text" class="form-input" id="supabaseUrlInput" placeholder="https://xxxx.supabase.co">
        </div>
        <div class="form-group">
          <label class="form-label">Anon Key</label>
          <input type="password" class="form-input" id="supabaseKeyInput" placeholder="eyJhbGciOi...">
        </div>
        <div id="supabaseStatus" style="margin-top:8px;"></div>
        <div style="margin-top:14px; padding:12px 14px; background:var(--gray-50); border-radius:var(--radius-sm); border:1px solid var(--gray-200);">
          <p style="font-size:0.75rem; font-weight:600; color:var(--text-secondary); margin-bottom:6px;">설정 방법</p>
          <ol style="font-size:0.75rem; color:var(--text-tertiary); padding-left:16px; line-height:1.8;">
            <li><a href="https://supabase.com/dashboard" target="_blank" rel="noopener" style="color:var(--primary); font-weight:600;">Supabase Dashboard</a>에서 프로젝트 생성</li>
            <li>Settings → API에서 URL과 anon key 복사</li>
            <li>SQL Editor에서 <code>sql/schema.sql</code> 실행</li>
            <li>Storage에서 <code>axros</code> 버킷 생성 (Public)</li>
          </ol>
        </div>
      </div>
      <div class="modal-footer">
        <button class="btn btn-secondary" onclick="removeSupabaseConfig()">연결 해제</button>
        <div style="flex:1;"></div>
        <button class="btn btn-secondary" onclick="closeModal('supabaseModal')">취소</button>
        <button class="btn btn-primary" onclick="saveSupabaseConfig()">&#x1F5C4; 연결 테스트 + 저장</button>
      </div>
    </div>
  </div>`;
}

// --- Premium Footer ---
function renderFooter() {
  return `
  <footer class="premium-footer">
    <div class="footer-inner">
      <div class="footer-top">
        <div class="footer-brand">
          <div class="footer-brand-logo">
            <div class="footer-brand-mark">AX</div>
            <span class="footer-brand-name">AX Revenue OS</span>
          </div>
          <p>AI 솔루션 계약·수익·KPI 통합 관리 플랫폼. 계약서 AI 파싱부터 지불 알림, 솔루션별 성과 분석, AI 전략 추천까지 — 운영의 전체 라이프사이클을 하나의 OS로.</p>
        </div>
        <div class="footer-section">
          <h4>Platform</h4>
          <a href="dashboard.html" class="footer-link">대시보드</a>
          <a href="contracts.html" class="footer-link">계약 관리</a>
          <a href="solutions.html" class="footer-link">솔루션 카탈로그</a>
          <a href="analytics.html" class="footer-link">분석 리포트</a>
        </div>
        <div class="footer-section">
          <h4>AI Engine</h4>
          <a href="contract-upload.html" class="footer-link">계약서 AI 파싱</a>
          <a href="ai-advisor.html" class="footer-link">전략 어드바이저</a>
          <a href="chatbot.html" class="footer-link">RAG 챗봇</a>
          <span class="footer-link" style="cursor:default;">Gemini 1.5 Pro</span>
        </div>
        <div class="footer-section">
          <h4>Categories</h4>
          <span class="footer-link" style="cursor:default;">AX비즈</span>
          <span class="footer-link" style="cursor:default;">AX덴탈</span>
          <span class="footer-link" style="cursor:default;">AX마케팅</span>
          <span class="footer-link" style="cursor:default;">AX에듀</span>
        </div>
      </div>
      <div class="footer-bottom">
        <div class="footer-copy">&copy; ${new Date().getFullYear()} AX Revenue OS. AI × Revenue Operating System.</div>
        <div class="footer-badges">
          <span class="footer-badge">Gemini AI</span>
          <span class="footer-badge">Supabase</span>
          <span class="footer-badge">v1.0</span>
        </div>
      </div>
    </div>
  </footer>`;
}

document.addEventListener('DOMContentLoaded', () => {
  const content = document.querySelector('.content');
  if (content) content.insertAdjacentHTML('afterend', renderFooter());
});

// --- Supabase Config Functions ---
function saveSupabaseConfig() {
  const url = (document.getElementById('supabaseUrlInput')?.value || '').trim();
  const key = (document.getElementById('supabaseKeyInput')?.value || '').trim();
  if (!url || !key) { showToast('URL과 Key를 모두 입력하세요', 'warning'); return; }

  if (typeof SupabaseDB !== 'undefined') {
    SupabaseDB.setConfig(url, key);
    SupabaseDB.ping()
      .then(ok => {
        document.getElementById('supabaseStatus').innerHTML =
          '<span style="color:var(--success); font-weight:600;">&#x2713; 연결 성공!</span>';
        showToast('Supabase 연결 성공!', 'success');
        updateSidebarDbState();
        setTimeout(() => closeModal('supabaseModal'), 900);
      })
      .catch(err => {
        document.getElementById('supabaseStatus').innerHTML =
          '<span style="color:var(--danger); font-weight:600;">&#x274C; 연결 실패: ' + err.message + '</span>';
      });
  } else {
    Store.set('supabase_url', url);
    Store.set('supabase_key', key);
    showToast('설정 저장됨', 'warning');
  }
}

function removeSupabaseConfig() {
  Store.remove('supabase_url');
  Store.remove('supabase_key');
  if (typeof SupabaseDB !== 'undefined') SupabaseDB.client = null;
  updateSidebarDbState();
  showToast('Supabase 연결이 해제되었습니다', 'info');
}

// --- Gemini API ---
const GeminiAPI = {
  apiKey: '',
  setKey(key) { this.apiKey = key; Store.set('gemini_key', key); },
  getKey() {
    if (!this.apiKey) this.apiKey = Store.get('gemini_key', '');
    return this.apiKey;
  },

  async chat(prompt, opts = {}) {
    const key = this.getKey();
    if (!key) throw new Error('Gemini API 키가 설정되지 않았습니다.');
    const model = opts.model || 'gemini-2.0-flash';
    const parts = [];
    if (opts.imageBase64) {
      const data = opts.imageBase64.includes(',') ? opts.imageBase64.split(',')[1] : opts.imageBase64;
      parts.push({ inline_data: { mime_type: opts.mime || 'image/jpeg', data } });
    }
    if (opts.pdfBase64) {
      const data = opts.pdfBase64.includes(',') ? opts.pdfBase64.split(',')[1] : opts.pdfBase64;
      parts.push({ inline_data: { mime_type: 'application/pdf', data } });
    }
    parts.push({ text: prompt });

    const body = { contents: [{ parts }] };
    if (opts.temperature !== undefined) body.generationConfig = { temperature: opts.temperature };
    if (opts.json) body.generationConfig = { ...(body.generationConfig||{}), responseMimeType: 'application/json' };

    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`,
      { method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body) }
    );
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error?.message || `Gemini API ${res.status}`);
    }
    const data = await res.json();
    return data.candidates?.[0]?.content?.parts?.[0]?.text || '';
  },

  async parseJson(prompt, opts = {}) {
    const text = await this.chat(prompt, { ...opts, json: true, temperature: opts.temperature ?? 0.2 });
    try { return JSON.parse(text); }
    catch {
      const m = text.match(/\{[\s\S]*\}/);
      if (m) return JSON.parse(m[0]);
      throw new Error('JSON 파싱 실패: ' + text.slice(0, 200));
    }
  }
};

// --- Gemini API Modal Functions ---
function openApiKeyModal() {
  const key = GeminiAPI.getKey();
  const input = document.getElementById('geminiKeyInput');
  if (input) { input.value = key || ''; input.type = 'password'; }
  const toggleBtn = document.getElementById('toggleKeyBtn');
  if (toggleBtn) toggleBtn.innerHTML = '&#x1F441;';
  updateGeminiKeyStatus();
  openModal('geminiApiModal');
}
function saveGeminiKey() {
  const input = document.getElementById('geminiKeyInput');
  const key = input ? input.value.trim() : '';
  if (!key) { showToast('API 키를 입력하세요', 'warning'); return; }
  GeminiAPI.setKey(key);
  updateSidebarApiState();
  updateGeminiKeyStatus();
  showToast('API 키가 저장되었습니다', 'success');
  closeModal('geminiApiModal');
}
function removeApiKey() {
  GeminiAPI.apiKey = '';
  Store.remove('gemini_key');
  const input = document.getElementById('geminiKeyInput');
  if (input) input.value = '';
  updateSidebarApiState();
  updateGeminiKeyStatus();
  showToast('API 키가 삭제되었습니다', 'info');
}
function toggleKeyVisibility() {
  const input = document.getElementById('geminiKeyInput');
  const btn = document.getElementById('toggleKeyBtn');
  if (!input) return;
  if (input.type === 'password') { input.type = 'text'; btn.innerHTML = '&#x1F648;'; }
  else { input.type = 'password'; btn.innerHTML = '&#x1F441;'; }
}
function updateGeminiKeyStatus() {
  const el = document.getElementById('geminiKeyStatus');
  if (!el) return;
  const key = GeminiAPI.getKey();
  if (key) {
    const masked = key.substring(0, 6) + '••••••' + key.substring(key.length - 4);
    el.innerHTML = `<div style="display:flex; align-items:center; gap:8px; font-size:0.8125rem;">
      <span style="color:var(--success); font-weight:600;">&#x2713; 연결됨</span>
      <span style="color:var(--text-tertiary); font-family:monospace; font-size:0.75rem;">${masked}</span>
    </div>`;
  } else {
    el.innerHTML = '<span style="font-size:0.8125rem; color:var(--text-tertiary);">API 키가 설정되지 않았습니다</span>';
  }
}

function updateSidebarApiState() {
  const key = GeminiAPI.getKey();
  const btn = document.querySelectorAll('.sidebar-api-btn')[0];
  const icon = document.getElementById('sidebarApiIcon');
  const label = document.getElementById('sidebarApiLabel');
  const status = document.getElementById('sidebarApiStatus');
  if (!btn) return;
  if (key) {
    btn.classList.add('connected');
    icon.innerHTML = '&#x2705;';
    label.textContent = 'Gemini API';
    status.textContent = '연결됨 — ' + key.substring(0, 6) + '••••';
    status.className = 'sidebar-api-status on';
  } else {
    btn.classList.remove('connected');
    icon.innerHTML = '&#x1F511;';
    label.textContent = 'Gemini API 키';
    status.textContent = '키를 설정하세요';
    status.className = 'sidebar-api-status off';
  }
}
function updateSidebarDbState() {
  const btn = document.getElementById('sidebarSupabaseBtn');
  const icon = document.getElementById('sidebarDbIcon');
  const label = document.getElementById('sidebarDbLabel');
  const status = document.getElementById('sidebarDbStatus');
  if (!btn) return;
  const cfg = Store.get('supabase_url', '');
  if (cfg) {
    btn.classList.add('connected');
    icon.innerHTML = '&#x2705;';
    label.textContent = 'Supabase DB';
    status.textContent = '연결됨';
    status.className = 'sidebar-api-status on';
  } else {
    btn.classList.remove('connected');
    icon.innerHTML = '&#x1F5C4;';
    label.textContent = 'Supabase DB';
    status.textContent = 'DB를 연결하세요';
    status.className = 'sidebar-api-status off';
  }
}

document.addEventListener('DOMContentLoaded', () => {
  updateSidebarApiState();
  updateSidebarDbState();
});

// --- Common Header ---
function renderHeader(title, subtitle = '') {
  return `
  <header class="header">
    <div style="display:flex; align-items:center; gap:10px;">
      <button class="hamburger" onclick="toggleSidebar()">&#9776;</button>
      <div>
        <div class="header-title">${title}</div>
        ${subtitle ? `<div class="header-subtitle">${subtitle}</div>` : ''}
      </div>
    </div>
    <div class="header-actions" id="headerActions"></div>
  </header>`;
}

// --- Sample / Demo Data ---
const DemoData = {
  categories: [
    { id: 1, code: 'biz',       name_ko: 'AX비즈',     color: '#4F46E5', icon: '&#x1F4BC;' },
    { id: 2, code: 'dental',    name_ko: 'AX덴탈',     color: '#06B6D4', icon: '&#x1FA78;' },
    { id: 3, code: 'marketing', name_ko: 'AX마케팅',   color: '#EC4899', icon: '&#x1F4E3;' },
    { id: 4, code: 'edu',       name_ko: 'AX에듀',     color: '#F59E0B', icon: '&#x1F393;' },
  ],
  solutions: [
    { id: 11, cat: 1, name: 'GPT-4o 오피스',    tagline: '사무 자동화',     price: 990000 },
    { id: 12, cat: 1, name: 'AX 워크플로우',     tagline: '업무 봇 빌더',     price: 1500000 },
    { id: 21, cat: 2, name: '스마일비전 AI',     tagline: '라미네이트 시뮬레이터', price: 2900000 },
    { id: 22, cat: 2, name: '파이어 내비',       tagline: '치과 상담 네비',    price: 1200000 },
    { id: 31, cat: 3, name: 'GPT-4o 마케팅',    tagline: '콘텐츠 자동 생성',   price: 1800000 },
    { id: 32, cat: 3, name: '아트디렉터 AI',     tagline: '브랜드 비주얼',     price: 2200000 },
    { id: 41, cat: 4, name: '바이브 튜터',       tagline: 'AI 학습 튜터',      price: 690000 },
    { id: 42, cat: 4, name: '에듀큐브',          tagline: '완강률 부스터',     price: 990000 },
  ],
  customers: [
    { id: 1, name: '(주)한빛덴탈',   email: 'contact@hanbit.co.kr',   industry: '치과',    size: 'SMB' },
    { id: 2, name: '마크로마케팅',    email: 'ops@macromarketing.kr',  industry: '마케팅',  size: 'Mid' },
    { id: 3, name: '에듀큐브학원',    email: 'hq@educube.kr',          industry: '교육',    size: 'SMB' },
    { id: 4, name: '피오니어디자인',  email: 'contact@pioneer.kr',     industry: '디자인',  size: 'SMB' },
    { id: 5, name: '퀀텀솔루션즈',    email: 'sales@quantum.co.kr',    industry: 'IT',     size: 'Mid' },
    { id: 6, name: '그린덴탈의원',    email: 'info@greendental.kr',    industry: '치과',    size: 'SMB' },
  ],
  contracts: [
    { id: 'C-2601', customer_id: 1, solution_id: 22, status: 'active',  stage: 'live',   start: '2026-01-15', end: '2026-07-15', amount: 7200000,  cycle: 'monthly',  payDay: 15, next: '2026-04-27' },
    { id: 'C-2602', customer_id: 2, solution_id: 31, status: 'active',  stage: 'live',   start: '2025-11-01', end: '2026-11-01', amount: 21600000, cycle: 'quarterly', payDay: 1, next: '2026-05-01' },
    { id: 'C-2603', customer_id: 3, solution_id: 42, status: 'active',  stage: 'live',   start: '2025-09-01', end: '2026-05-01', amount: 11880000, cycle: 'monthly',  payDay: 1, next: '2026-05-01' },
    { id: 'C-2604', customer_id: 4, solution_id: 32, status: 'draft',   stage: 'negotiation', start: '2026-05-01', end: '2026-11-01', amount: 13200000, cycle: 'monthly', payDay: 1, next: null },
    { id: 'C-2605', customer_id: 5, solution_id: 11, status: 'active',  stage: 'live',   start: '2026-02-01', end: '2027-02-01', amount: 11880000, cycle: 'monthly',  payDay: 1, next: '2026-05-01' },
    { id: 'C-2606', customer_id: 6, solution_id: 21, status: 'active',  stage: 'live',   start: '2026-03-01', end: '2026-09-01', amount: 17400000, cycle: 'monthly',  payDay: 1, next: '2026-05-01' },
    { id: 'C-2607', customer_id: 1, solution_id: 21, status: 'ended',   stage: 'ended',  start: '2025-03-01', end: '2026-03-01', amount: 17400000, cycle: 'monthly',  payDay: 1, next: null },
  ],
};

function getCategory(id) { return DemoData.categories.find(c => c.id === id); }
function getSolution(id) { return DemoData.solutions.find(s => s.id === id); }
function getCustomer(id) { return DemoData.customers.find(c => c.id === id); }
function getContract(id) { return DemoData.contracts.find(c => c.id === id); }

function categoryBadgeClass(catId) {
  const map = { 1: 'badge-cat-biz', 2: 'badge-cat-dental', 3: 'badge-cat-marketing', 4: 'badge-cat-edu' };
  return map[catId] || 'badge-gray';
}

// --- Today / Current Date ---
function getToday() {
  // 시스템 날짜 사용 (2026-04-24 기준)
  return new Date();
}
