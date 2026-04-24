/* ─────────────────────────────────────────────
   BFHL Graph Explorer  –  app.js
   ───────────────────────────────────────────── */

const API_URL = 'http://localhost:3000/bfhl';
const TIMEOUT_MS = 5000;

// ─── Example Payloads ─────────────────────────────────────────────────────────
const EXAMPLES = {
  simple:  JSON.stringify(["A->B","A->C","B->D","C->E"], null, 2),
  cycle:   JSON.stringify(["A->B","B->C","C->A","D->E","E->F"], null, 2),
  complex: JSON.stringify(["A->B","A->C","B->D","B->E","C->F","F->G","H->I","H->J","J->K"], null, 2),
  invalid: JSON.stringify(["A->B","A->C","a->b","A->AA","1->2","A->A","A->B","D->C","B->C"], null, 2),
};

function loadExample(type) {
  document.getElementById('edgeInput').value = EXAMPLES[type] || '';
}

// ─── Clear ────────────────────────────────────────────────────────────────────
document.getElementById('clearBtn').addEventListener('click', () => {
  document.getElementById('edgeInput').value = '';
  hideResults();
});

// ─── Submit ───────────────────────────────────────────────────────────────────
document.getElementById('submitBtn').addEventListener('click', handleSubmit);
document.getElementById('edgeInput').addEventListener('keydown', e => {
  if (e.ctrlKey && e.key === 'Enter') handleSubmit();
});

async function handleSubmit() {
  const raw = document.getElementById('edgeInput').value.trim();
  if (!raw) { showError('Please enter a JSON array of edge strings.'); return; }

  let parsed;
  try {
    parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) throw new Error('not array');
  } catch {
    showError('Invalid JSON – expected an array like ["A->B", "B->C"].');
    return;
  }

  setLoading(true);
  hideError();
  hideResults();

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    const res = await fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ data: parsed }),
      signal: controller.signal,
    });
    clearTimeout(timer);

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || `Server returned ${res.status}`);
    }

    const data = await res.json();
    renderResults(data);
    setStatus('success', `Processed ${parsed.length} edges`);
  } catch (err) {
    clearTimeout(timer);
    if (err.name === 'AbortError') {
      showError('Request timed out after 5 seconds. Make sure the backend is running on port 3000.');
    } else if (err.message.includes('Failed to fetch') || err.message.includes('NetworkError')) {
      showError('Cannot reach the backend. Make sure the server is running: node server.js');
    } else {
      showError(err.message);
    }
    setStatus('error', 'Failed');
  } finally {
    setLoading(false);
  }
}

// ─── Render ───────────────────────────────────────────────────────────────────
function renderResults(data) {
  // Summary cards
  const { summary, hierarchies = [], invalid_entries = [], duplicate_edges = [], user_id, email_id, college_roll_number } = data;

  const sg = document.getElementById('summaryGrid');
  sg.innerHTML = '';

  const cards = [
    { label: 'Total Trees',   value: summary?.total_trees   ?? 0, cls: 'card-indigo',  sub: 'non-cyclic' },
    { label: 'Total Cycles',  value: summary?.total_cycles  ?? 0, cls: 'card-rose',    sub: 'cyclic groups' },
    { label: 'Largest Tree',  value: summary?.largest_tree_root ?? '–', cls: 'card-purple', sub: 'root node' },
    { label: 'Invalid',       value: invalid_entries.length,  cls: 'card-amber',   sub: 'entries' },
    { label: 'Duplicates',    value: duplicate_edges.length,  cls: 'card-emerald', sub: 'edges' },
  ];
  cards.forEach((c, i) => {
    const el = document.createElement('div');
    el.className = `summary-card ${c.cls}`;
    el.style.animationDelay = `${i * 0.07}s`;
    el.innerHTML = `
      <span class="card-label">${c.label}</span>
      <span class="card-value">${c.value}</span>
      <span class="card-sub">${c.sub}</span>
    `;
    sg.appendChild(el);
  });

  // User info card
  const infoCard = document.createElement('div');
  infoCard.className = 'summary-card card-indigo';
  infoCard.style.gridColumn = '1 / -1';
  infoCard.style.animationDelay = `${cards.length * 0.07}s`;
  infoCard.innerHTML = `
    <span class="card-label">Submitted By</span>
    <span style="font-size:.95rem;font-weight:700;color:var(--text-1)">${user_id ?? '—'}</span>
    <span class="card-sub">${email_id ?? ''} &nbsp;|&nbsp; Roll: ${college_roll_number ?? ''}</span>
  `;
  sg.appendChild(infoCard);

  // Hierarchies
  const hGrid = document.getElementById('hierarchiesGrid');
  hGrid.innerHTML = '';
  document.getElementById('hierarchiesCount').textContent = `${hierarchies.length} item(s)`;

  if (hierarchies.length === 0) {
    hGrid.innerHTML = '<p class="empty-state">No hierarchies found.</p>';
  } else {
    hierarchies.forEach((h, i) => {
      const card = buildTreeCard(h, i);
      hGrid.appendChild(card);
    });
  }

  // Invalid entries
  const invList = document.getElementById('invalidList');
  invList.innerHTML = '';
  document.getElementById('invalidCount').textContent = `${invalid_entries.length} item(s)`;
  if (invalid_entries.length === 0) {
    invList.innerHTML = '<p class="empty-state">✔ No invalid entries</p>';
  } else {
    invalid_entries.forEach(e => {
      const t = document.createElement('span');
      t.className = 'tag tag-invalid';
      t.textContent = e;
      invList.appendChild(t);
    });
  }

  // Duplicate edges
  const dupList = document.getElementById('duplicateList');
  dupList.innerHTML = '';
  document.getElementById('duplicateCount').textContent = `${duplicate_edges.length} item(s)`;
  if (duplicate_edges.length === 0) {
    dupList.innerHTML = '<p class="empty-state">✔ No duplicate edges</p>';
  } else {
    duplicate_edges.forEach(e => {
      const t = document.createElement('span');
      t.className = 'tag tag-dup';
      t.textContent = e;
      dupList.appendChild(t);
    });
  }

  // Raw JSON
  const rawEl = document.getElementById('rawJson');
  rawEl.textContent = JSON.stringify(data, null, 2);

  // Copy raw
  document.getElementById('copyRaw').onclick = () => {
    navigator.clipboard.writeText(JSON.stringify(data, null, 2));
    const btn = document.getElementById('copyRaw');
    btn.textContent = 'Copied!';
    setTimeout(() => btn.textContent = 'Copy', 1500);
  };

  document.getElementById('resultsSection').style.display = 'flex';
  document.getElementById('resultsSection').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

// ─── Build Tree Card ──────────────────────────────────────────────────────────
function buildTreeCard(h, idx) {
  const card = document.createElement('div');
  card.className = h.has_cycle ? 'tree-card cycle-card' : 'tree-card';
  card.style.animationDelay = `${idx * 0.06}s`;

  const badgeHtml = h.has_cycle
    ? '<span class="cycle-badge">⟳ Cycle</span>'
    : `<span class="tree-depth-badge">Depth ${h.depth}</span>`;

  card.innerHTML = `
    <div class="tree-card-header">
      <div class="tree-root-label">
        <div class="tree-root-node">${h.root}</div>
        <span>Root</span>
      </div>
      ${badgeHtml}
    </div>
    <div class="tree-card-body">
      ${h.has_cycle
        ? '<div class="tree-visual" style="color:var(--rose);font-size:.82rem;">⚠ Cyclic group — no tree representation</div>'
        : `<div class="tree-visual">${renderAsciiTree(h.root, h.tree, '', true)}</div>`
      }
    </div>
  `;
  return card;
}

// ─── ASCII Tree ───────────────────────────────────────────────────────────────
function renderAsciiTree(root, treeObj, prefix, isRoot) {
  // treeObj is like: { node: 'A', children: [ { node: 'B', ... }, ... ] }
  if (!treeObj || !treeObj.node) return '';

  const isRootNode = isRoot;
  const label = isRootNode
    ? `<span class="tree-node-root-text">${treeObj.node}</span>`
    : `<span class="tree-node-text">${treeObj.node}</span>`;

  let result = `<span class="tree-node-line">${escHtml(prefix)}${label}</span>`;

  const children = treeObj.children || [];
  children.forEach((child, i) => {
    const isLast = i === children.length - 1;
    const connector = isLast ? '└── ' : '├── ';
    const childPrefix = prefix + (isLast ? '    ' : '│   ');
    result += `<span class="tree-node-line"><span class="tree-connector">${escHtml(prefix + connector)}</span>`;
    result += renderChildNode(child, childPrefix);
    result += '</span>';
  });
  return result;
}

function renderChildNode(node, prefix) {
  if (!node) return '';
  const label = `<span class="tree-node-text">${node.node}</span>`;
  let result = label;
  const children = node.children || [];
  children.forEach((child, i) => {
    const isLast = i === children.length - 1;
    const connector = isLast ? '└── ' : '├── ';
    const childPrefix = prefix + (isLast ? '    ' : '│   ');
    result += `\n<span class="tree-node-line"><span class="tree-connector">${escHtml(prefix + connector)}</span>` + renderChildNode(child, childPrefix) + '</span>';
  });
  return result;
}

function escHtml(str) {
  return str.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
}

// ─── UI Helpers ───────────────────────────────────────────────────────────────
function setLoading(on) {
  const btn = document.getElementById('submitBtn');
  btn.classList.toggle('loading', on);
}

function setStatus(type, text) {
  const chip = document.getElementById('statusChip');
  chip.className = `status-chip ${type}`;
  chip.textContent = type === 'success' ? `✓ ${text}` : `✕ ${text}`;
}

function hideResults() {
  document.getElementById('resultsSection').style.display = 'none';
  document.getElementById('statusChip').className = 'status-chip';
}

function showError(msg) {
  document.getElementById('errorMsg').textContent = msg;
  document.getElementById('errorBanner').style.display = 'flex';
}

function hideError() {
  document.getElementById('errorBanner').style.display = 'none';
}

function dismissError() {
  hideError();
}
