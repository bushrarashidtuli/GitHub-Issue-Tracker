const API_BASE = "https://phi-lab-server.vercel.app/api/v1/lab";
const ENDPOINTS = {
  allIssues: `${API_BASE}/issues`,
  singleIssue: (id) => `${API_BASE}/issue/${encodeURIComponent(id)}`,
  searchIssues: (query) => `${API_BASE}/issues/search?q=${encodeURIComponent(query)}`,
};

// Redirect to login page if not logged in
if (localStorage.getItem("isLoggedIn") !== "true") {
  window.location.href = "./index.html";
}

// DOM Elements
const issuesGrid = document.getElementById("issues-grid");
const issuesCountTitle = document.getElementById("issues-count-title");
const loadingState = document.getElementById("loading-state");
const statusState = document.getElementById("status-state");
const statusMessage = document.getElementById("status-message");
const searchInput = document.getElementById("search-input");
const filterTabs = document.querySelectorAll(".filter-tab");
const logoutBtn = document.getElementById("logout-btn");
const newIssueBtn = document.getElementById("new-issue-btn");

// Modal Elements
const issueModal = document.getElementById("issue-modal");
const modalLoading = document.getElementById("modal-loading");
const modalContent = document.getElementById("modal-content");
const closeModalBtn = document.getElementById("close-modal-btn");
const modalTitle = document.getElementById("modal-title");
const modalStatusBadge = document.getElementById("modal-status-badge");
const modalMeta = document.getElementById("modal-meta");
const modalLabels = document.getElementById("modal-labels");
const modalDescription = document.getElementById("modal-description");
const modalAssignee = document.getElementById("modal-assignee");
const modalPriority = document.getElementById("modal-priority");

// App State
let allIssues = [];
let activeFilter = "all"; // "all" | "open" | "closed"
let searchTimer = null;

function normalizeIssuesResponse(payload) {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.data)) return payload.data;
  if (Array.isArray(payload?.issues)) return payload.issues;
  return [];
}

function normalizeSingleIssueResponse(payload) {
  if (!payload) return null;
  if (payload.data && !Array.isArray(payload.data)) return payload.data;
  if (payload.issue) return payload.issue;
  return payload;
}

function getIssueStatus(issue) {
  const raw = String(issue?.status || issue?.state || "").toLowerCase();
  return raw === "closed" ? "closed" : "open";
}

function getIssueId(issue) {
  return issue?.id ?? issue?._id ?? issue?.issueNumber ?? "";
}

function formatDate(dateString) {
  if (!dateString) return "N/A";
  const parsed = new Date(dateString);
  if (Number.isNaN(parsed.getTime())) return String(dateString);
  return parsed.toLocaleDateString("en-US", {
    month: "numeric",
    day: "numeric",
    year: "numeric",
  });
}

function getPriorityClasses(priority) {
  const level = String(priority || "low").toLowerCase();
  if (level === "high" || level === "critical") {
    return "bg-rose-100 text-rose-600";
  }
  if (level === "medium") {
    return "bg-amber-100 text-amber-700";
  }
  return "bg-slate-100 text-slate-600";
}

function getLabelClasses(label) {
  const name = String(label || "").toLowerCase();
  if (name.includes("bug")) {
    return "bg-rose-50 text-rose-600 border-rose-200";
  }
  if (name.includes("help") || name.includes("enhancement") || name.includes("feature")) {
    return "bg-amber-50 text-amber-700 border-amber-200";
  }
  return "bg-purple-50 text-purple-700 border-purple-200";
}

function escapeHtml(text) {
  return String(text ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function setLoading(isLoading) {
  loadingState.classList.toggle("hidden", !isLoading);
  if (isLoading) {
    issuesGrid.classList.add("hidden");
    statusState.classList.add("hidden");
  }
}

function showStatus(message) {
  loadingState.classList.add("hidden");
  issuesGrid.classList.add("hidden");
  statusState.classList.remove("hidden");
  statusMessage.textContent = message;
}

function updateActiveTabUI() {
  filterTabs.forEach((tab) => {
    const isSelected = tab.dataset.filter === activeFilter;
    tab.classList.toggle("bg-[#4F00FF]", isSelected);
    tab.classList.toggle("text-white", isSelected);
    tab.classList.toggle("text-slate-600", !isSelected);
    tab.classList.toggle("hover:bg-slate-100", !isSelected);
  });
}

function getFilteredIssues() {
  if (activeFilter === "all") return allIssues;
  return allIssues.filter((issue) => getIssueStatus(issue) === activeFilter);
}

function renderIssues() {
  const visibleIssues = getFilteredIssues();
  issuesCountTitle.textContent = `${visibleIssues.length} ${visibleIssues.length === 1 ? "Issue" : "Issues"}`;

  if (visibleIssues.length === 0) {
    showStatus("No issues match the current filter or search.");
    return;
  }

  statusState.classList.add("hidden");
  loadingState.classList.add("hidden");
  issuesGrid.classList.remove("hidden");

  issuesGrid.innerHTML = visibleIssues
    .map((issue) => {
      const id = getIssueId(issue);
      const status = getIssueStatus(issue);
      const isClosed = status === "closed";
      const topBorderClass = isClosed ? "border-t-purple-500" : "border-t-emerald-500";
      const statusIconClass = isClosed
        ? "fa-solid fa-circle-check text-purple-600"
        : "fa-regular fa-circle-dot text-emerald-500";

      const title = escapeHtml(issue?.title || "Untitled Issue");
      const description = escapeHtml(issue?.description || "No description provided.");
      const priority = escapeHtml(issue?.priority || "LOW");
      const author = escapeHtml(issue?.author || issue?.createdBy || issue?.username || "unknown");
      const createdAt = formatDate(issue?.createdAt || issue?.created_at || issue?.date);

      const rawLabels = Array.isArray(issue?.labels) ? issue.labels : [];
      const labelsHtml = rawLabels
        .slice(0, 2)
        .map((lbl) => {
          const labelName = typeof lbl === "string" ? lbl : lbl?.name || "label";
          return `<span class="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase border ${getLabelClasses(labelName)}">${escapeHtml(labelName)}</span>`;
        })
        .join("");

      return `
        <article
          data-issue-id="${escapeHtml(id)}"
          class="issue-card bg-white rounded-lg border border-slate-200 border-t-[3px] ${topBorderClass} p-4 flex flex-col justify-between gap-3 hover:shadow-md transition-shadow cursor-pointer"
        >
          <div class="space-y-2">
            <div class="flex items-center justify-between gap-2">
              <i class="${statusIconClass} text-sm"></i>
              <span class="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${getPriorityClasses(priority)}">
                ${priority}
              </span>
            </div>

            <h2 class="font-bold text-sm text-slate-900 line-clamp-2 leading-snug">
              ${title}
            </h2>

            <p class="text-xs text-slate-500 line-clamp-2 leading-relaxed">
              ${description}
            </p>

            ${labelsHtml ? `<div class="flex flex-wrap gap-1.5 pt-1">${labelsHtml}</div>` : ""}
          </div>

          <div class="pt-2.5 border-t border-slate-100 text-[11px] text-slate-400 space-y-0.5">
            <p>#${escapeHtml(id || "—")} by ${author}</p>
            <p>${escapeHtml(createdAt)}</p>
          </div>
        </article>
      `;
    })
    .join("");
}

async function loadAllIssues() {
  setLoading(true);
  try {
    const response = await fetch(ENDPOINTS.allIssues);
    if (!response.ok) {
      throw new Error(`Request failed (${response.status})`);
    }
    const data = await response.json();
    allIssues = normalizeIssuesResponse(data);
    renderIssues();
  } catch (error) {
    console.error("Failed to fetch issues:", error);
    showStatus("Could not load issues from the server. Please try again.");
  }
}

async function searchIssues(query) {
  const trimmed = query.trim();
  if (!trimmed) {
    await loadAllIssues();
    return;
  }

  setLoading(true);
  try {
    const response = await fetch(ENDPOINTS.searchIssues(trimmed));
    if (!response.ok) {
      throw new Error(`Search failed (${response.status})`);
    }
    const data = await response.json();
    allIssues = normalizeIssuesResponse(data);
    renderIssues();
  } catch (error) {
    console.error("Search error:", error);
    showStatus(`No results found for "${trimmed}" or search failed.`);
  }
}

async function openIssueModal(issueId) {
  if (!issueId) return;

  modalLoading.classList.remove("hidden");
  modalContent.classList.add("hidden");
  issueModal.showModal();

  try {
    const response = await fetch(ENDPOINTS.singleIssue(issueId));
    if (!response.ok) {
      throw new Error(`Failed to fetch issue #${issueId}`);
    }
    const data = await response.json();
    const issue = normalizeSingleIssueResponse(data);

    if (!issue) {
      throw new Error("Issue data missing");
    }

    const status = getIssueStatus(issue);
    const isClosed = status === "closed";
    const author = issue?.author || issue?.createdBy || issue?.username || "Unknown";
    const dateText = formatDate(issue?.createdAt || issue?.created_at || issue?.date);
    const priority = issue?.priority || "LOW";

    modalTitle.textContent = issue?.title || `Issue #${issueId}`;
    modalStatusBadge.textContent = isClosed ? "Closed" : "Opened";
    modalStatusBadge.className = `px-2.5 py-0.5 rounded-full text-xs font-semibold ${
      isClosed ? "bg-purple-100 text-purple-700" : "bg-emerald-100 text-emerald-700"
    }`;
    modalMeta.textContent = `• Opened by ${author} • ${dateText}`;
    modalDescription.textContent = issue?.description || "No description provided.";
    modalAssignee.textContent = issue?.assignee || author;

    modalPriority.textContent = priority;
    modalPriority.className = `inline-block mt-1 px-2.5 py-0.5 rounded-full text-xs font-bold uppercase ${getPriorityClasses(priority)}`;

    const rawLabels = Array.isArray(issue?.labels) ? issue.labels : [];
    modalLabels.innerHTML = rawLabels
      .map((lbl) => {
        const name = typeof lbl === "string" ? lbl : lbl?.name || "label";
        return `<span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold uppercase border ${getLabelClasses(name)}">${escapeHtml(name)}</span>`;
      })
      .join("");

    modalLoading.classList.add("hidden");
    modalContent.classList.remove("hidden");
  } catch (error) {
    console.error("Modal fetch error:", error);
    modalLoading.innerHTML = `<p class="text-sm text-rose-600">Could not load issue details.</p>`;
  }
}

// Event Listeners
filterTabs.forEach((tab) => {
  tab.addEventListener("click", () => {
    activeFilter = tab.dataset.filter;
    updateActiveTabUI();
    renderIssues();
  });
});

searchInput?.addEventListener("input", (event) => {
  clearTimeout(searchTimer);
  const value = event.target.value;
  searchTimer = setTimeout(() => {
    searchIssues(value);
  }, 300);
});

issuesGrid?.addEventListener("click", (event) => {
  const card = event.target.closest(".issue-card");
  if (!card) return;
  const issueId = card.dataset.issueId;
  openIssueModal(issueId);
});

closeModalBtn?.addEventListener("click", () => {
  issueModal.close();
});

logoutBtn?.addEventListener("click", () => {
  localStorage.removeItem("isLoggedIn");
  localStorage.removeItem("issueTrackerUser");
  window.location.href = "./index.html";
});

newIssueBtn?.addEventListener("click", () => {
  searchInput.focus();
});

// Initial Load
updateActiveTabUI();
loadAllIssues();