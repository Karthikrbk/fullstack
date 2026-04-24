# BFHL Graph Explorer

A full-stack web application for the **Bajaj Finserv Health Hiring challenge** that processes directed graph data structures from an array of edge strings, detects cycles, builds tree hierarchies, and calculates tree depth.

![BFHL Graph Explorer](https://img.shields.io/badge/BFHL-Graph%20Explorer-6366f1?style=for-the-badge&logo=node.js)

## 🚀 Features

- **Graph Processing** – Parses directed edge strings (e.g. `"A->B"`)
- **Cycle Detection** – Identifies cyclic connected components
- **Tree Hierarchy** – Builds and visualises nested tree structures (ASCII)
- **Duplicate & Invalid Entry Handling** – Flags bad input clearly
- **Summary Statistics** – Total trees, cycles, deepest tree root
- **Beautiful Dark UI** – Glassmorphism design with animated orbs

## 🗂️ Project Structure

```
fullstack/
├── backend/
│   ├── server.js        # Express API server
│   └── package.json
├── frontend/
│   ├── index.html       # Main UI
│   ├── app.js           # Frontend logic
│   └── style.css        # Styles
└── README.md
```

## ⚙️ Setup & Running

### Prerequisites
- [Node.js](https://nodejs.org/) v18+

### 1. Install dependencies

```bash
cd backend
npm install
```

### 2. Start the backend

```bash
node server.js
# or for development with auto-reload:
npm run dev
```

The server starts on **http://localhost:3000**.

### 3. Open the frontend

Open `frontend/index.html` directly in your browser — the backend serves it statically at `http://localhost:3000`.

## 📡 API Reference

### `POST /bfhl`

**Request Body:**
```json
{
  "data": ["A->B", "A->C", "B->D", "C->E"]
}
```

**Response:**
```json
{
  "user_id": "...",
  "email_id": "...",
  "college_roll_number": "...",
  "hierarchies": [
    {
      "root": "A",
      "tree": { "node": "A", "children": [...] },
      "depth": 3,
      "has_cycle": false
    }
  ],
  "invalid_entries": [],
  "duplicate_edges": [],
  "summary": {
    "total_trees": 1,
    "total_cycles": 0,
    "largest_tree_root": "A"
  }
}
```

### `GET /health`

Returns `{ "status": "ok" }`.

## 🧪 Example Inputs

| Preset | Input |
|---|---|
| Simple Tree | `["A->B","A->C","B->D","C->E"]` |
| With Cycle | `["A->B","B->C","C->A","D->E","E->F"]` |
| Complex | `["A->B","A->C","B->D","B->E","C->F","F->G","H->I","H->J","J->K"]` |
| With Errors | `["A->B","A->C","a->b","A->AA","1->2","A->A","A->B","D->C","B->C"]` |

## 🛠️ Tech Stack

| Layer | Technology |
|---|---|
| Backend | Node.js, Express |
| Frontend | Vanilla HTML/CSS/JS |
| Fonts | Inter, JetBrains Mono |
| Design | Glassmorphism, CSS animations |

## 📝 Notes

- Update `USER_ID`, `EMAIL_ID`, and `COLLEGE_ROLL_NUMBER` in `backend/server.js` with your actual credentials before submission.
- The multiple-parent rule: the **first parent wins**; subsequent conflicting edges are silently discarded.
- Self-loops and non-uppercase single-letter nodes are treated as invalid entries.

## 📄 License

MIT
