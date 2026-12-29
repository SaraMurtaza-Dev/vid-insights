const BUTTON_ID = "vidinsights-summarize-btn";

function isWatchPage() {
  return (
    window.location.pathname === "/watch" &&
    new URLSearchParams(window.location.search).has("v")
  );
}

function createSummarizeButton() {
  const btn = document.createElement("button");
  btn.id = BUTTON_ID;
  btn.type = "button";
  btn.className = "vidinsights-yt-btn";
  btn.title = "Summarize this video with VidInsights";
  btn.innerHTML = `
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z"/>
    </svg>
    <span>Summarize</span>
  `;

  btn.addEventListener("click", () => {
    chrome.runtime.sendMessage({
      type: "OPEN_SIDE_PANEL",
      autoSummarize: true,
    });
  });

  return btn;
}

function injectButton() {
  if (!isWatchPage()) {
    document.getElementById(BUTTON_ID)?.remove();
    return;
  }

  if (document.getElementById(BUTTON_ID)) return;

  // YouTube's action bar next to Like / Share buttons
  const actionsContainer =
    document.querySelector("#top-level-buttons-computed") ||
    document.querySelector("ytd-watch-metadata #actions-inner #menu");

  if (!actionsContainer) return;

  const btn = createSummarizeButton();
  actionsContainer.prepend(btn);
}

// Handle YouTube's SPA navigation and lazy DOM hydration
window.addEventListener("yt-navigate-finish", () => {
  setTimeout(injectButton, 400);
});

const observer = new MutationObserver(() => {
  if (isWatchPage() && !document.getElementById(BUTTON_ID)) {
    injectButton();
  }
});

observer.observe(document.body, { childList: true, subtree: true });
injectButton();
