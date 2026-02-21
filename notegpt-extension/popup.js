const statusEl = document.getElementById("status");

async function getActiveTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return tab;
}

async function sendAction(action) {
  const tab = await getActiveTab();
  if (!tab?.id) {
    statusEl.textContent = "未找到活动标签页。";
    return;
  }

  if (!tab.url || (!tab.url.startsWith("https://chatgpt.com/") && !tab.url.startsWith("https://chat.openai.com/"))) {
    statusEl.textContent = "请先打开 ChatGPT 对话页面。";
    return;
  }

  try {
    await chrome.tabs.sendMessage(tab.id, { type: action });
    statusEl.textContent = action === "NOTEGPT_CAPTURE" ? "已打开笔记区。" : "已触发打印，请在系统打印页中另存为 PDF。";
  } catch (error) {
    statusEl.textContent = "页面尚未就绪，请刷新后重试。";
  }
}

document.getElementById("capture").addEventListener("click", () => sendAction("NOTEGPT_CAPTURE"));
document.getElementById("export").addEventListener("click", () => sendAction("NOTEGPT_EXPORT"));
