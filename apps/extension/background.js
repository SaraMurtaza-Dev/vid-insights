// Open the Side Panel when the toolbar icon is clicked
chrome.sidePanel
  .setPanelBehavior({ openPanelOnActionClick: true })
  .catch((err) => console.error("Failed to set sidePanel behavior:", err));

// Listen for messages from the YouTube content script
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type === "OPEN_SIDE_PANEL" && sender.tab?.windowId) {
    chrome.sidePanel
      .open({ windowId: sender.tab.windowId })
      .then(() => {
        if (message.autoSummarize && sender.tab?.url) {
          // Give the side panel a moment to mount if it was just opened
          setTimeout(() => {
            chrome.runtime
              .sendMessage({
                type: "TRIGGER_SUMMARIZE",
                url: sender.tab.url,
                title: sender.tab.title || "",
              })
              .catch(() => {
                // Panel will pick up active tab automatically
              });
          }, 350);
        }
        sendResponse({ ok: true });
      })
      .catch((err) => {
        console.error("Failed to open side panel:", err);
        sendResponse({ ok: false, error: String(err) });
      });
    return true;
  }
});
