const express = require('express');
const cors = require('cors');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

// ─── Static Frontend ─────────────────────────────────────────────────────────
app.use(express.static(path.join(__dirname, '..', 'frontend')));

// ─── CORS & Body Parsing ────────────────────────────────────────────────────
app.use(cors());
app.use(express.json());

// ─── Credentials ─────────────────────────────────────────────────────────────
const USER_ID = "john_doe_01012000";           // Replace: fullname_ddmmyyyy
const EMAIL_ID = "john.doe@example.com";       // Replace: your actual email
const COLLEGE_ROLL_NUMBER = "CB.EN.U4CSE00000"; // Replace: your roll number

// ─── Helpers ──────────────────────────────────────────────────────────────────

/**
 * Validate that a raw string strictly matches X->Y  (single uppercase letters,
 * no self-loops, no extra whitespace).
 */
function isValidEdge(str) {
  return /^[A-Z]->[A-Z]$/.test(str);
}

/**
 * Depth of a tree rooted at `node` (recursive, using adjList).
 * Returns 1 for a lone root (leaf = 0 children).
 */
function calcDepth(node, adjList) {
  const children = adjList[node] || [];
  if (children.length === 0) return 1;
  return 1 + Math.max(...children.map(c => calcDepth(c, adjList)));
}

/**
 * Detect if there is a cycle reachable from `start` in the given adjList,
 * restricted to the set of nodes in `nodeSet`.
 */
function hasCycle(nodes, adjList) {
  const visited = new Set();
  const recStack = new Set();

  function dfs(node) {
    visited.add(node);
    recStack.add(node);
    for (const child of (adjList[node] || [])) {
      if (!nodes.has(child)) continue;
      if (!visited.has(child)) {
        if (dfs(child)) return true;
      } else if (recStack.has(child)) {
        return true;
      }
    }
    recStack.delete(node);
    return false;
  }

  for (const n of nodes) {
    if (!visited.has(n) && dfs(n)) return true;
  }
  return false;
}

/**
 * Build a nested tree object starting from `root`, using `adjList`.
 * Children are sorted lexicographically for deterministic output.
 */
function buildTree(node, adjList) {
  const children = (adjList[node] || []).slice().sort();
  const obj = { node };
  if (children.length > 0) {
    obj.children = children.map(c => buildTree(c, adjList));
  }
  return obj;
}

/**
 * Find all connected components (undirected) among the given nodes,
 * using the directed adjList as an undirected graph for grouping.
 */
function connectedComponents(nodes, adjList) {
  const visited = new Set();
  const components = [];

  // Build undirected adjacency from directed edges
  const undirected = {};
  for (const n of nodes) {
    undirected[n] = new Set();
  }
  for (const n of nodes) {
    for (const child of (adjList[n] || [])) {
      if (nodes.has(child)) {
        undirected[n].add(child);
        undirected[child].add(n);
      }
    }
  }

  for (const start of [...nodes].sort()) {
    if (visited.has(start)) continue;
    const comp = new Set();
    const queue = [start];
    while (queue.length) {
      const cur = queue.shift();
      if (visited.has(cur)) continue;
      visited.add(cur);
      comp.add(cur);
      for (const nb of (undirected[cur] || [])) {
        if (!visited.has(nb)) queue.push(nb);
      }
    }
    components.push(comp);
  }
  return components;
}

// ─── POST /bfhl ───────────────────────────────────────────────────────────────
app.post('/bfhl', (req, res) => {
  const start = Date.now();

  const { data } = req.body;

  if (!Array.isArray(data)) {
    return res.status(400).json({ error: 'Request body must contain a "data" array.' });
  }

  const invalid_entries = [];
  const duplicate_edges = [];

  // adjList maps parent -> [children]  (ordered by first encounter)
  const adjList = {};
  // parentOf maps child -> first parent that claimed it
  const parentOf = {};
  // seenEdges: track exact duplicate edges (same X->Y)
  const seenEdges = new Set();
  // allNodes: every node mentioned in valid edges
  const allNodes = new Set();

  // ── Step 1 & 2: Validate and build graph ───────────────────────────────────
  for (const entry of data) {
    // Type check
    if (typeof entry !== 'string') {
      invalid_entries.push(String(entry));
      continue;
    }

    const trimmed = entry.trim();

    if (!isValidEdge(trimmed)) {
      invalid_entries.push(entry);
      continue;
    }

    const [parent, child] = trimmed.split('->');

    // Self-loop check (already caught by regex but defensive)
    if (parent === child) {
      invalid_entries.push(entry);
      continue;
    }

    // Exact duplicate edge
    if (seenEdges.has(trimmed)) {
      duplicate_edges.push(entry);
      continue;
    }
    seenEdges.add(trimmed);

    // Multiple-parent rule: first parent wins, silently discard later ones
    if (parentOf[child] !== undefined && parentOf[child] !== parent) {
      // Silently discard – do NOT add to adjList, do NOT add to duplicates
      continue;
    }

    // Register edge
    parentOf[child] = parent;
    if (!adjList[parent]) adjList[parent] = [];
    adjList[parent].push(child);

    allNodes.add(parent);
    allNodes.add(child);
  }

  // ── Step 3: Find connected components ──────────────────────────────────────
  const components = connectedComponents(allNodes, adjList);

  const hierarchies = [];
  let total_trees = 0;
  let total_cycles = 0;
  let largest_tree_root = null;
  let largest_tree_depth = -1;

  for (const comp of components) {
    const compNodes = comp;

    // Roots = nodes in this component that are never a child
    const childNodes = new Set(
      [...compNodes].filter(n => parentOf[n] !== undefined && compNodes.has(parentOf[n]))
    );
    const roots = [...compNodes].filter(n => !childNodes.has(n)).sort();

    // ── Cycle detection ───────────────────────────────────────────────────────
    if (hasCycle(compNodes, adjList)) {
      // If there is a valid root despite the cycle (shouldn't happen for pure cycle)
      // Use lex-smallest node as root per spec
      const cycleRoot = roots.length > 0 ? roots[0] : [...compNodes].sort()[0];
      total_cycles++;
      hierarchies.push({
        root: cycleRoot,
        tree: {},
        depth: 0,
        has_cycle: true,
      });
      continue;
    }

    // ── Non-cyclic trees ──────────────────────────────────────────────────────
    // Each root in this component forms its own tree
    for (const root of roots) {
      const depth = calcDepth(root, adjList);
      const tree = buildTree(root, adjList);
      total_trees++;
      hierarchies.push({
        root,
        tree,
        depth,
        has_cycle: false,
      });

      if (
        depth > largest_tree_depth ||
        (depth === largest_tree_depth && (largest_tree_root === null || root < largest_tree_root))
      ) {
        largest_tree_depth = depth;
        largest_tree_root = root;
      }
    }
  }

  // Sort hierarchies: non-cyclic first (by root), then cyclic
  hierarchies.sort((a, b) => {
    if (a.has_cycle !== b.has_cycle) return a.has_cycle ? 1 : -1;
    return a.root < b.root ? -1 : a.root > b.root ? 1 : 0;
  });

  const elapsed = Date.now() - start;

  return res.json({
    user_id: USER_ID,
    email_id: EMAIL_ID,
    college_roll_number: COLLEGE_ROLL_NUMBER,
    hierarchies,
    invalid_entries,
    duplicate_edges,
    summary: {
      total_trees,
      total_cycles,
      largest_tree_root,
    },
    _meta: { processing_ms: elapsed },
  });
});

// ─── Health check ─────────────────────────────────────────────────────────────
app.get('/health', (_req, res) => res.json({ status: 'ok' }));

app.listen(PORT, () => {
  console.log(`✅  BFHL backend running on http://localhost:${PORT}`);
});
