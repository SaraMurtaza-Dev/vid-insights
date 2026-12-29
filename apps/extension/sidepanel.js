import { renderMarkdown } from "./markdown.js";

const DEFAULT_API_URL = "http://localhost:8000";
const MAX_HISTORY = 15;

// DOM Elements
const videoCard = document.getElementById("video-card");
const emptyCard = document.getElementById("empty-card");
const videoThumb = document.getElementById("video-thumb");
const videoTitle = document.getElementById("video-title");
const btnSummarize = document.getElementById("btn-summarize");
const btnStop = document.getElementById("btn-stop");

const manualForm = document.getElementById("manual-form");
const manualUrlInput = document.getElementById("manual-url");

const errorBox = document.getElementById("error-box");
const errorText = document.getElementById("error-text");
const btnRetry = document.getElementById("btn-retry");

const summaryCard = document.getElementById("summary-card");
const summaryMeta = document.getElementById("summary-meta");
const summaryActions = document.getElementById("summary-actions");
const summaryContent = document.getElementById("summary-content");
const skeleton = document.getElementById("skeleton");
const btnCopy = document.getElementById("btn-copy");
const btnDownload = document.getElementById("btn-download");

const btnHistory = document.getElementById("btn-history");
const historyBadge = document.getElementById("history-badge");
const historyPanel = document.getElementById("history-panel");
const historyList = document.getElementById("history-list");
const btnCloseHistory = document.getElementById("btn-close-history");
const btnClearHistory = document.getElementById("btn-clear-history");

const btnSettings = document.getElementById("btn-settings");
const settingsPanel = document.getElementById("settings-panel");
const btnCloseSettings = document.getElementById("btn-close-settings");
const apiUrlInput = document.getElementById("api-url-input");
const btnSaveSettings = document.getElementById("btn-save-settings");
const apiStatus = document.getElementById("api-status");

// State
let apiBaseUrl = DEFAULT_API_URL;
let currentVideo = null; // { videoId, url, title }
let currentMarkdown = "";
let isStreaming = false;
let abortController = null;
let history = [];

function extractYouTubeId(input) {
  if (!input) return null;
  try {
    const parsed = new URL(input.startsWith("http") ? input : `https://${input}`);
    const host = parsed.hostname.replace(/^www\./, "").toLowerCase();
    if (host === "youtu.be") {
      const id = parsed.pathname.slice(1).split("/")[0];
      return /^[0-9A-Za-z_-]{11}$/.test(id) ? id : null;
    }
    if (host === "youtube.com" || host === "m.youtube.com" || host === "music.youtube.com") {
      if (parsed.pathname === "/watch") {
        const v = parsed.searchParams.get("v");
        return v && /^[0-9A-Za-z_-]{11}$/.test(v) ? v : null;
      }
      const m = parsed.pathname.match(/^\/(embed|shorts|v|live)\/([0-9A-Za-z_-]{11})/);
      if (m) return m[2];
    }
  } catch {
    return null;
  }
  return null;
}

function cleanYouTubeTitle(rawTitle, videoId) {
  if (!rawTitle) return `Video (${videoId})`;
  return rawTitle.replace(/\s*-\s*YouTube$/i, "").replace(/^\(\d+\)\s*/, "").trim() || `Video (${videoId})`;
}

function getThumbUrl(videoId) {
  return `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
}

function showError(msg) {
  errorText.textContent = msg;
  errorBox.classList.remove("hidden");
}

function clearError() {
  errorBox.classList.add("hidden");
  errorText.textContent = "";
}

function updateStats(markdown) {
  const words = markdown.trim() ? markdown.trim().split(/\s+/).length : 0;
  const minutes = Math.max(1, Math.ceil(words / 220));
  summaryMeta.textContent = `${minutes} min read · ${words} words`;
  summaryMeta.classList.remove("streaming");
}

function setStreamingUI(active, statusText = "") {
  isStreaming = active;
  btnSummarize.classList.toggle("hidden", active);
  btnStop.classList.toggle("hidden", !active);

  if (active) {
    summaryCard.classList.remove("hidden");
    summaryMeta.textContent = statusText || "Generating insights...";
    summaryMeta.classList.add("streaming");
    summaryContent.classList.add("streaming");
  } else {
    summaryContent.classList.remove("streaming");
  }
}

function renderVideoCard(video) {
  currentVideo = video;
  if (!video) {
    videoCard.classList.add("hidden");
    emptyCard.classList.remove("hidden");
    return;
  }

  emptyCard.classList.add("hidden");
  videoCard.classList.remove("hidden");
  videoThumb.src = getThumbUrl(video.videoId);
  videoTitle.textContent = video.title;

  // Check if we already have a cached summary for this video
  const cached = history.find((h) => h.videoId === video.videoId);
  if (cached && !isStreaming) {
    currentMarkdown = cached.analysis;
    summaryCard.classList.remove("hidden");
    skeleton.classList.add("hidden");
    summaryActions.classList.remove("hidden");
    summaryContent.innerHTML = renderMarkdown(cached.analysis);
    updateStats(cached.analysis);
    btnSummarize.textContent = "Regenerate summary";
  } else if (!isStreaming) {
    btnSummarize.textContent = "Summarize this video";
  }
}

async function detectActiveTab() {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.url) {
      renderVideoCard(null);
      return;
    }
    const videoId = extractYouTubeId(tab.url);
    if (!videoId) {
      renderVideoCard(null);
      return;
    }
    const title = cleanYouTubeTitle(tab.title, videoId);
    renderVideoCard({ videoId, url: tab.url, title });
  } catch (err) {
    console.error("Could not inspect active tab:", err);
  }
}

async function summarizeVideo(video) {
  if (!video?.url || !video?.videoId) return;

  abortController?.abort();
  abortController = new AbortController();

  clearError();
  currentMarkdown = "";
  summaryContent.innerHTML = "";
  summaryActions.classList.add("hidden");
  skeleton.classList.remove("hidden");
  setStreamingUI(true, "Fetching transcript...");

  const endpoint = `${apiBaseUrl.replace(/\/+$/, "")}/api/analyze/stream`;

  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url: video.url }),
      signal: abortController.signal,
    });

    if (!response.ok) {
      const errJson = await response.json().catch(() => null);
      throw new Error(errJson?.detail || `Server responded with ${response.status}`);
    }

    if (!response.body) {
      throw new Error("No response stream received from backend.");
    }

    setStreamingUI(true, "Streaming AI summary...");
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let accumulated = "";

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      accumulated += decoder.decode(value, { stream: true });
      if (accumulated) {
        skeleton.classList.add("hidden");
        summaryActions.classList.remove("hidden");
        currentMarkdown = accumulated;
        summaryContent.innerHTML = renderMarkdown(accumulated);
      }
    }

    accumulated += decoder.decode();
    if (accumulated) {
      skeleton.classList.add("hidden");
      summaryActions.classList.remove("hidden");
      currentMarkdown = accumulated;
      summaryContent.innerHTML = renderMarkdown(accumulated);
      updateStats(accumulated);
      btnSummarize.textContent = "Regenerate summary";

      if (!accumulated.includes("**Error during analysis:**")) {
        await saveHistoryItem({
          videoId: video.videoId,
          url: video.url,
          title: video.title,
          analysis: accumulated,
          createdAt: Date.now(),
        });
      }
    }
  } catch (err) {
    skeleton.classList.add("hidden");
    if (err.name === "AbortError") {
      if (currentMarkdown) updateStats(currentMarkdown);
      return;
    }
    const msg =
      err.message === "Failed to fetch"
        ? `Cannot reach backend at ${apiBaseUrl}. Is FastAPI running?`
        : err.message;
    showError(msg);
  } finally {
    setStreamingUI(false);
    abortController = null;
  }
}

// Storage & History
async function loadState() {
  const data = await chrome.storage.local.get(["apiBaseUrl", "history"]);
  if (data.apiBaseUrl) {
    apiBaseUrl = data.apiBaseUrl;
  }
  apiUrlInput.value = apiBaseUrl;

  if (Array.isArray(data.history)) {
    history = data.history;
  }
  renderHistory();
}

async function saveHistoryItem(item) {
  history = [item, ...history.filter((h) => h.videoId !== item.videoId)].slice(0, MAX_HISTORY);
  await chrome.storage.local.set({ history });
  renderHistory();
}

function renderHistory() {
  if (history.length > 0) {
    historyBadge.textContent = String(history.length);
    historyBadge.classList.remove("hidden");
  } else {
    historyBadge.classList.add("hidden");
  }

  historyList.innerHTML = "";
  if (history.length === 0) {
    historyList.innerHTML = `<p class="empty-sub">No saved summaries yet.</p>`;
    return;
  }

  for (const item of history) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "history-item";
    const dateStr = new Date(item.createdAt).toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });

    btn.innerHTML = `
      <img class="history-thumb" src="${getThumbUrl(item.videoId)}" alt="" />
      <div class="history-info">
        <div class="history-title"></div>
        <div class="history-date">${dateStr}</div>
      </div>
    `;
    btn.querySelector(".history-title").textContent = item.title;

    btn.addEventListener("click", () => {
      historyPanel.classList.add("hidden");
      renderVideoCard({ videoId: item.videoId, url: item.url, title: item.title });
      currentMarkdown = item.analysis;
      summaryCard.classList.remove("hidden");
      skeleton.classList.add("hidden");
      summaryActions.classList.remove("hidden");
      summaryContent.innerHTML = renderMarkdown(item.analysis);
      updateStats(item.analysis);
    });

    historyList.appendChild(btn);
  }
}

async function testApiConnection(url) {
  apiStatus.textContent = "Checking connection...";
  apiStatus.className = "api-status";
  try {
    const res = await fetch(`${url.replace(/\/+$/, "")}/`);
    if (res.ok) {
      apiStatus.textContent = "Connected to VidInsights API";
      apiStatus.className = "api-status ok";
    } else {
      apiStatus.textContent = `Server returned status ${res.status}`;
      apiStatus.className = "api-status err";
    }
  } catch {
    apiStatus.textContent = "Could not connect — make sure the backend is running.";
    apiStatus.className = "api-status err";
  }
}

// Event Listeners
btnSummarize.addEventListener("click", () => {
  if (currentVideo) summarizeVideo(currentVideo);
});

btnStop.addEventListener("click", () => {
  abortController?.abort();
});

btnRetry.addEventListener("click", () => {
  if (currentVideo) summarizeVideo(currentVideo);
});

manualForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const raw = manualUrlInput.value.trim();
  const videoId = extractYouTubeId(raw);
  if (!videoId) {
    showError("Please paste a valid YouTube URL.");
    return;
  }
  clearError();
  const video = { videoId, url: raw, title: `YouTube Video (${videoId})` };
  renderVideoCard(video);
  manualUrlInput.value = "";
  summarizeVideo(video);
});

btnCopy.addEventListener("click", async () => {
  if (!currentMarkdown) return;
  await navigator.clipboard.writeText(currentMarkdown);
  btnCopy.textContent = "Copied";
  btnCopy.classList.add("copied");
  setTimeout(() => {
    btnCopy.textContent = "Copy";
    btnCopy.classList.remove("copied");
  }, 1800);
});

btnDownload.addEventListener("click", () => {
  if (!currentMarkdown) return;
  const blob = new Blob([currentMarkdown], { type: "text/markdown;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `vid-insights-${currentVideo?.videoId || "summary"}.md`;
  a.click();
  URL.revokeObjectURL(url);
});

btnHistory.addEventListener("click", () => {
  settingsPanel.classList.add("hidden");
  historyPanel.classList.toggle("hidden");
});

btnCloseHistory.addEventListener("click", () => {
  historyPanel.classList.add("hidden");
});

btnClearHistory.addEventListener("click", async () => {
  history = [];
  await chrome.storage.local.set({ history: [] });
  renderHistory();
});

btnSettings.addEventListener("click", () => {
  historyPanel.classList.add("hidden");
  const willOpen = settingsPanel.classList.contains("hidden");
  settingsPanel.classList.toggle("hidden");
  if (willOpen) testApiConnection(apiBaseUrl);
});

btnCloseSettings.addEventListener("click", () => {
  settingsPanel.classList.add("hidden");
});

btnSaveSettings.addEventListener("click", async () => {
  const cleaned = apiUrlInput.value.trim().replace(/\/+$/, "") || DEFAULT_API_URL;
  apiBaseUrl = cleaned;
  apiUrlInput.value = cleaned;
  await chrome.storage.local.set({ apiBaseUrl });
  testApiConnection(apiBaseUrl);
});

// React to tab changes and navigation on YouTube
chrome.tabs.onActivated.addListener(() => {
  if (!isStreaming) detectActiveTab();
});

chrome.tabs.onUpdated.addListener((_tabId, changeInfo, tab) => {
  if (tab.active && (changeInfo.url || changeInfo.title) && !isStreaming) {
    detectActiveTab();
  }
});

// React to "Summarize" button clicks injected on YouTube watch pages
chrome.runtime.onMessage.addListener((message) => {
  if (message?.type === "TRIGGER_SUMMARIZE" && message.url) {
    const videoId = extractYouTubeId(message.url);
    if (videoId) {
      const video = {
        videoId,
        url: message.url,
        title: cleanYouTubeTitle(message.title, videoId),
      };
      renderVideoCard(video);
      summarizeVideo(video);
    }
  }
});

// Initialize
await loadState();
await detectActiveTab();
