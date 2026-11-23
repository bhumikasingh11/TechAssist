/**
 * Tech Assist - AtlasWorks Intelligent IT Workplace
 * Frontend Application Logic & View Controller
 */

// DOM Elements - Navigation & Views
const navChatBtn = document.getElementById('navChatBtn');
const navKbBtn = document.getElementById('navKbBtn');
const switchChatBtn = document.getElementById('switchChatBtn');
const switchKbBtn = document.getElementById('switchKbBtn');
const chatView = document.getElementById('chatView');
const kbView = document.getElementById('kbView');
const sidebarToggleBtn = document.getElementById('sidebarToggleBtn');
const sidebar = document.querySelector('.sidebar');
const themeToggle = document.getElementById('themeToggle');

// DOM Elements - Chat Workspace
const chat = document.getElementById('chat');
const form = document.getElementById('chatForm');
const question = document.getElementById('question');
const sendBtn = document.getElementById('sendBtn');

// DOM Elements - Knowledge Base
const docsTableBody = document.getElementById('docsTableBody');
const docsEmptyState = document.getElementById('docsEmptyState');
const refreshDocsBtn = document.getElementById('refreshDocsBtn');
const kbUploadTriggerBtn = document.getElementById('kbUploadTriggerBtn');
const kbDocCountBadge = document.getElementById('kbDocCountBadge');
const totalDocsCount = document.getElementById('totalDocsCount');
const totalChunksCount = document.getElementById('totalChunksCount');
const kbNamespaceDisplay = document.getElementById('kbNamespaceDisplay');

// DOM Elements - Upload Modal
const modal = document.getElementById('uploadModal');
const openUpload = document.getElementById('openUpload');
const closeUpload = document.getElementById('closeUpload');
const uploadBtn = document.getElementById('uploadBtn');
const fileInput = document.getElementById('fileInput');
const adminKey = document.getElementById('adminKey');
const uploadStatus = document.getElementById('uploadStatus');
const selectedFileName = document.getElementById('selectedFileName');

// ---------------------------------------------------------------------------
// 1. Theme Management (Light / Dark)
// ---------------------------------------------------------------------------
function getInitialTheme() {
  try {
    const saved = localStorage.getItem('techassist_theme');
    if (saved === 'dark' || saved === 'light') return saved;
  } catch (e) {}
  return 'light';
}

function setTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  try {
    localStorage.setItem('techassist_theme', theme);
  } catch (e) {}
}

setTheme(getInitialTheme());

if (themeToggle) {
  themeToggle.addEventListener('click', () => {
    const currentTheme = document.documentElement.getAttribute('data-theme') || 'light';
    const nextTheme = currentTheme === 'dark' ? 'light' : 'dark';
    setTheme(nextTheme);
  });
}

// Mobile sidebar toggle
if (sidebarToggleBtn && sidebar) {
  sidebarToggleBtn.addEventListener('click', () => {
    sidebar.classList.toggle('mobile-open');
  });
}

// ---------------------------------------------------------------------------
// 2. View Switching (Chat vs Knowledge Base)
// ---------------------------------------------------------------------------
function switchView(target) {
  if (target === 'kb') {
    chatView.classList.remove('active');
    kbView.classList.add('active');
    if (navChatBtn) navChatBtn.classList.remove('active');
    if (navKbBtn) navKbBtn.classList.add('active');
    if (switchChatBtn) switchChatBtn.classList.remove('active');
    if (switchKbBtn) switchKbBtn.classList.add('active');
    loadDocuments();
  } else {
    kbView.classList.remove('active');
    chatView.classList.add('active');
    if (navKbBtn) navKbBtn.classList.remove('active');
    if (navChatBtn) navChatBtn.classList.add('active');
    if (switchKbBtn) switchKbBtn.classList.remove('active');
    if (switchChatBtn) switchChatBtn.classList.add('active');
  }
  if (sidebar) sidebar.classList.remove('mobile-open');
}

if (navChatBtn) navChatBtn.addEventListener('click', () => switchView('chat'));
if (navKbBtn) navKbBtn.addEventListener('click', () => switchView('kb'));
if (switchChatBtn) switchChatBtn.addEventListener('click', () => switchView('chat'));
if (switchKbBtn) switchKbBtn.addEventListener('click', () => switchView('kb'));

// ---------------------------------------------------------------------------
// 3. Markdown & Text Formatting
// ---------------------------------------------------------------------------
function escapeHtml(s = '') {
  return s.replace(/[&<>'"]/g, c => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    "'": '&#39;',
    '"': '&quot;'
  }[c]));
}

function renderMarkdown(rawText = '') {
  let text = escapeHtml(rawText);

  // Code blocks: ```code```
  text = text.replace(/```([\s\S]*?)```/g, (match, p1) => `<pre><code>${p1.trim()}</code></pre>`);

  // Inline code: `code`
  text = text.replace(/`([^`]+)`/g, '<code>$1</code>');

  // Headings: ### Heading, ## Heading
  text = text.replace(/^### (.*$)/gim, '<h3>$1</h3>');
  text = text.replace(/^## (.*$)/gim, '<h2>$1</h2>');

  // Bold: **text**
  text = text.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');

  // Italics: *text*
  text = text.replace(/\*(.*?)\*/g, '<em>$1</em>');

  // Bullet Lists
  const lines = text.split('\n');
  let inList = false;
  let inNumberedList = false;
  const processed = [];

  for (let line of lines) {
    const trimmed = line.trim();
    if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
      if (!inList) {
        processed.push('<ul>');
        inList = true;
      }
      processed.push(`<li>${trimmed.substring(2)}</li>`);
    } else if (/^\d+\.\s/.test(trimmed)) {
      if (!inNumberedList) {
        processed.push('<ol>');
        inNumberedList = true;
      }
      processed.push(`<li>${trimmed.replace(/^\d+\.\s/, '')}</li>`);
    } else {
      if (inList) {
        processed.push('</ul>');
        inList = false;
      }
      if (inNumberedList) {
        processed.push('</ol>');
        inNumberedList = false;
      }
      processed.push(line);
    }
  }
  if (inList) processed.push('</ul>');
  if (inNumberedList) processed.push('</ol>');

  text = processed.join('\n');

  // Paragraphs
  return text.split(/\n\s*\n/).map(p => {
    p = p.trim();
    if (!p) return '';
    if (p.startsWith('<pre>') || p.startsWith('<h3>') || p.startsWith('<h2>') || p.startsWith('<ul>') || p.startsWith('<ol>')) {
      return p;
    }
    return `<p>${p.replace(/\n/g, '<br>')}</p>`;
  }).join('');
}

// ---------------------------------------------------------------------------
// 4. Source & Execution Trace Formatting
// ---------------------------------------------------------------------------
function getSourceBadge(source = '') {
  const norm = (source || '').toLowerCase();
  if (norm.includes('private') || norm.includes('kb')) {
    return `<span class="source-pill-badge kb">● Private Knowledge Base</span>`;
  }
  if (norm.includes('web')) {
    return `<span class="source-pill-badge web">● Web Search</span>`;
  }
  if (norm.includes('direct')) {
    return `<span class="source-pill-badge direct">● Direct Response</span>`;
  }
  if (norm.includes('insufficient')) {
    return `<span class="source-pill-badge insufficient">● Insufficient Evidence</span>`;
  }
  return source ? `<span class="source-pill-badge kb">${escapeHtml(source)}</span>` : '';
}

function renderExecutionTrace(trace = [], source = '') {
  if (!trace || !trace.length) return '';

  const norm = (source || '').toLowerCase();
  const isWeb = norm.includes('web');
  const isDirect = norm.includes('direct');

  // Pipeline step sequence
  let stepsHtml = '';
  if (isDirect) {
    stepsHtml = `
      <span class="pipeline-step active">1. User Query</span>
      <span class="pipeline-arrow">→</span>
      <span class="pipeline-step active">2. Router (Direct)</span>
      <span class="pipeline-arrow">→</span>
      <span class="pipeline-step active">3. Direct Response</span>
    `;
  } else if (isWeb) {
    stepsHtml = `
      <span class="pipeline-step active">1. User Query</span>
      <span class="pipeline-arrow">→</span>
      <span class="pipeline-step active">2. Router (KB)</span>
      <span class="pipeline-arrow">→</span>
      <span class="pipeline-step active">3. Private KB (Weak)</span>
      <span class="pipeline-arrow">→</span>
      <span class="pipeline-step active">4. Web Search</span>
      <span class="pipeline-arrow">→</span>
      <span class="pipeline-step active">5. Web Answer</span>
    `;
  } else {
    stepsHtml = `
      <span class="pipeline-step active">1. User Query</span>
      <span class="pipeline-arrow">→</span>
      <span class="pipeline-step active">2. Router (KB)</span>
      <span class="pipeline-arrow">→</span>
      <span class="pipeline-step active">3. Private Retrieval</span>
      <span class="pipeline-arrow">→</span>
      <span class="pipeline-step active">4. Evidence Evaluation</span>
      <span class="pipeline-arrow">→</span>
      <span class="pipeline-step active">5. Grounded Generation</span>
    `;
  }

  // Count chunks if found
  let chunkCount = '';
  for (let t of trace) {
    const match = t.match(/retrieval\s*→\s*(\d+)\s*chunks/i);
    if (match) {
      chunkCount = ` • ${match[1]} chunks retrieved`;
      break;
    }
  }

  const itemsHtml = trace.map(item => `
    <div class="trace-step-item">
      <span class="trace-step-bullet">›</span>
      <span>${escapeHtml(item)}</span>
    </div>
  `).join('');

  return `
    <div class="execution-trace-card">
      <button type="button" class="trace-toggle-header" onclick="this.parentElement.classList.toggle('open')">
        <div class="trace-title-group">
          <svg viewBox="0 0 20 20" fill="currentColor" width="14" height="14">
            <path fill-rule="evenodd" d="M11.3 1.046A1 1 0 0112 2v5h4a1 1 0 01.82 1.573l-7 10A1 1 0 018 18v-5H4a1 1 0 01-.82-1.573l7-10a1 1 0 011.12-.38z" clip-rule="evenodd" />
          </svg>
          <span>AI Execution Trace</span>
          <span class="trace-badge">${trace.length} steps${chunkCount}</span>
        </div>
        <svg class="trace-chevron" viewBox="0 0 20 20" fill="currentColor" width="16" height="16">
          <path fill-rule="evenodd" d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" clip-rule="evenodd" />
        </svg>
      </button>
      <div class="trace-body">
        <div class="trace-pipeline">${stepsHtml}</div>
        <div class="trace-items-list">${itemsHtml}</div>
      </div>
    </div>
  `;
}

// ---------------------------------------------------------------------------
// 5. Message Rendering & Chat Interaction
// ---------------------------------------------------------------------------
function addMessage(role, text, source = '', citations = [], trace = []) {
  const wrap = document.createElement('div');
  wrap.className = `message ${role}`;

  if (role === 'user') {
    wrap.innerHTML = `<div class="bubble"><p>${escapeHtml(text).replace(/\n/g, '<br>')}</p></div>`;
  } else {
    const formattedAnswer = renderMarkdown(text);
    const sourceBadge = getSourceBadge(source);

    const citeHtml = citations && citations.length ? `
      <div class="citations">
        <strong>Sources &amp; References</strong><br>
        ${citations.map(c => c.url
          ? `<a href="${escapeHtml(c.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(c.title || c.url)}</a>`
          : escapeHtml(c.title || 'Internal Document')
        ).join('<br>')}
      </div>
    ` : '';

    const traceCardHtml = renderExecutionTrace(trace, source);

    const avatarHtml = `
      <div class="avatar">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" width="18" height="18">
          <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5"/>
        </svg>
      </div>
    `;

    wrap.innerHTML = `
      ${avatarHtml}
      <div class="bubble">
        ${formattedAnswer}
        ${sourceBadge}
        ${citeHtml}
        ${traceCardHtml}
      </div>
    `;
  }

  chat.appendChild(wrap);
  chat.scrollTop = chat.scrollHeight;
}

async function askAgent(q) {
  if (!q) return;

  // Make sure we are on Chat view
  switchView('chat');

  addMessage('user', q);
  question.value = '';
  question.style.height = 'auto';

  if (sendBtn) sendBtn.disabled = true;

  try {
    const res = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question: q })
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.detail || 'Request failed');
    }

    addMessage('assistant', data.answer, data.source_used, data.citations || [], data.trace || []);
  } catch (e) {
    addMessage('assistant', `⚠️ **Service Error:** ${e.message}`, 'error', [], ['Request failed: ' + e.message]);
  } finally {
    if (sendBtn) sendBtn.disabled = false;
    question.focus();
  }
}

// Form Submission & Keyboard Handling
form.addEventListener('submit', e => {
  e.preventDefault();
  const q = question.value.trim();
  if (q) askAgent(q);
});

question.addEventListener('keydown', e => {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    const q = question.value.trim();
    if (q) askAgent(q);
  }
});

question.addEventListener('input', () => {
  question.style.height = 'auto';
  question.style.height = `${Math.min(question.scrollHeight, 140)}px`;
});

// Click handlers for example query buttons & sidebar topic tags
document.addEventListener('click', e => {
  const btn = e.target.closest('.example') || e.target.closest('.topic-tag');
  if (btn) {
    const q = btn.dataset.query || btn.querySelector('.starter-text')?.textContent || btn.textContent;
    if (q) askAgent(q.trim());
  }
});

// ---------------------------------------------------------------------------
// 6. Knowledge Base Document Management
// ---------------------------------------------------------------------------
async function loadDocuments() {
  if (!docsTableBody) return;
  docsTableBody.innerHTML = `<tr><td colspan="6" class="table-loading">Loading indexed documents...</td></tr>`;
  if (docsEmptyState) docsEmptyState.classList.add('hidden');

  try {
    const res = await fetch('/api/documents');
    const data = await res.json();
    if (!res.ok) throw new Error(data.detail || 'Failed to load documents');

    const docs = data.documents || [];

    // Update stats bar
    if (kbDocCountBadge) kbDocCountBadge.textContent = docs.length;
    if (totalDocsCount) totalDocsCount.textContent = docs.length;
    if (kbNamespaceDisplay) kbNamespaceDisplay.textContent = data.namespace || 'company-it-kb';

    const totalChunks = docs.reduce((acc, d) => acc + (d.chunks || 0), 0);
    if (totalChunksCount) totalChunksCount.textContent = totalChunks;

    if (!docs.length) {
      docsTableBody.innerHTML = '';
      if (docsEmptyState) docsEmptyState.classList.remove('hidden');
      return;
    }

    docsTableBody.innerHTML = docs.map(doc => `
      <tr>
        <td>
          <div class="doc-name-cell">
            <svg class="doc-icon" viewBox="0 0 20 20" fill="currentColor" width="16" height="16">
              <path fill-rule="evenodd" d="M4 4a2 2 0 012-2h4.586A2 2 0 0112 2.586L15.414 6A2 2 0 0116 7.414V16a2 2 0 01-2 2H6a2 2 0 01-2-2V4z" clip-rule="evenodd" />
            </svg>
            <span>${escapeHtml(doc.filename)}</span>
          </div>
        </td>
        <td><span class="type-badge">${escapeHtml(doc.file_type || 'DOC')}</span></td>
        <td><span class="status-badge">${escapeHtml(doc.status || 'Indexed')}</span></td>
        <td>${doc.chunks || 1} chunks</td>
        <td>${escapeHtml(doc.upload_date || '—')}</td>
        <td><code>${escapeHtml(doc.namespace || 'company-it-kb')}</code></td>
      </tr>
    `).join('');
  } catch (err) {
    docsTableBody.innerHTML = `<tr><td colspan="6" class="table-loading" style="color: #c95656;">Failed to load documents: ${escapeHtml(err.message)}</td></tr>`;
  }
}

if (refreshDocsBtn) refreshDocsBtn.addEventListener('click', loadDocuments);
if (kbUploadTriggerBtn) kbUploadTriggerBtn.addEventListener('click', () => {
  if (modal) modal.classList.remove('hidden');
});

// Load document counts initially
loadDocuments();

// ---------------------------------------------------------------------------
// 7. Document Upload Experience
// ---------------------------------------------------------------------------
if (openUpload) {
  openUpload.onclick = () => {
    modal.classList.remove('hidden');
    adminKey.focus();
  };
}

if (closeUpload) {
  closeUpload.onclick = () => {
    modal.classList.add('hidden');
  };
}

if (modal) {
  modal.addEventListener('click', e => {
    if (e.target === modal) modal.classList.add('hidden');
  });

  window.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !modal.classList.contains('hidden')) {
      modal.classList.add('hidden');
    }
  });
}

if (fileInput) {
  fileInput.addEventListener('change', () => {
    const file = fileInput.files[0];
    if (file && selectedFileName) {
      selectedFileName.textContent = `Selected: ${file.name} (${(file.size / 1024).toFixed(1)} KB)`;
      selectedFileName.classList.remove('hidden');
    } else if (selectedFileName) {
      selectedFileName.textContent = '';
      selectedFileName.classList.add('hidden');
    }
  });
}

if (uploadBtn) {
  uploadBtn.onclick = async () => {
    const file = fileInput.files[0];
    const key = adminKey.value.trim();

    if (!file) {
      uploadStatus.className = 'upload-status error';
      uploadStatus.textContent = 'Please choose a document file first (.pdf, .txt, .md, .docx).';
      return;
    }

    if (!key) {
      uploadStatus.className = 'upload-status error';
      uploadStatus.textContent = 'Please enter the Admin API Key.';
      adminKey.focus();
      return;
    }

    uploadStatus.className = 'upload-status';
    uploadStatus.textContent = 'Uploading, chunking, and indexing into Pinecone...';
    uploadBtn.disabled = true;

    const fd = new FormData();
    fd.append('file', file);

    try {
      const r = await fetch('/api/ingest', {
        method: 'POST',
        headers: { 'X-Admin-Key': key },
        body: fd
      });

      const d = await r.json();
      if (!r.ok) {
        throw new Error(d.detail || 'Upload failed');
      }

      uploadStatus.className = 'upload-status success';
      uploadStatus.textContent = `Successfully indexed "${d.file}" (${d.chunks} chunks created in Pinecone).`;
      fileInput.value = '';
      if (selectedFileName) selectedFileName.classList.add('hidden');

      // Refresh Knowledge Base table immediately
      loadDocuments();
    } catch (e) {
      uploadStatus.className = 'upload-status error';
      uploadStatus.textContent = `Error: ${e.message}`;
    } finally {
      uploadBtn.disabled = false;
    }
  };
}
