(() => {
  const PANEL_ID = "notegpt-panel";
  const STORAGE_PREFIX = "notegpt:";
  const HIGHLIGHT_COLORS = [
    { key: "yellow", label: "黄", value: "#fff59d" },
    { key: "green", label: "绿", value: "#c8e6c9" },
    { key: "pink", label: "粉", value: "#f8bbd0" }
  ];

  let selectedMessageId = null;
  let notesById = {};

  function getConversationKey() {
    return `${STORAGE_PREFIX}${location.pathname}`;
  }

  function uid() {
    return crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  }

  function getChatMessages() {
    const selectors = [
      '[data-message-id]',
      'article[data-testid^="conversation-turn-"]',
      'main article',
      'main [class*="message"]'
    ];

    for (const selector of selectors) {
      const candidates = [...document.querySelectorAll(selector)]
        .map((el, index) => ({
          id: el.getAttribute("data-message-id") || el.getAttribute("data-testid") || `${selector}-${index}`,
          text: el.innerText?.trim() || ""
        }))
        .filter((item) => item.text.length > 0);
      if (candidates.length > 0) {
        return candidates;
      }
    }
    return [];
  }

  function buildMessageCard(message) {
    const existing = notesById[message.id] || {};

    const card = document.createElement("section");
    card.className = "notegpt-message";
    card.dataset.messageId = message.id;

    const title = document.createElement("div");
    title.className = "notegpt-message-title";
    title.textContent = `消息 ${message.id.slice(0, 8)}`;

    const editable = document.createElement("div");
    editable.className = "notegpt-editable";
    editable.contentEditable = "true";
    editable.dataset.messageId = message.id;
    editable.innerText = existing.text ?? message.text;
    editable.addEventListener("focus", () => {
      selectedMessageId = message.id;
    });
    editable.addEventListener("input", () => {
      notesById[message.id] = {
        ...(notesById[message.id] || {}),
        text: editable.innerText,
        annotation: annotation.value
      };
    });

    const annotation = document.createElement("textarea");
    annotation.className = "notegpt-annotation";
    annotation.placeholder = "在这里输入批注...";
    annotation.value = existing.annotation || "";
    annotation.addEventListener("focus", () => {
      selectedMessageId = message.id;
    });
    annotation.addEventListener("input", () => {
      notesById[message.id] = {
        ...(notesById[message.id] || {}),
        text: editable.innerText,
        annotation: annotation.value
      };
    });

    card.append(title, editable, annotation);
    return card;
  }

  async function saveNotes() {
    const key = getConversationKey();
    const payload = {
      updatedAt: new Date().toISOString(),
      notesById
    };
    await chrome.storage.local.set({ [key]: payload });

    const state = document.querySelector("#notegpt-save-state");
    if (state) {
      state.textContent = `已保存（${new Date().toLocaleTimeString()}）`;
    }
  }

  async function loadNotes() {
    const key = getConversationKey();
    const data = await chrome.storage.local.get([key]);
    notesById = data[key]?.notesById || {};
  }

  function applyHighlight(color) {
    if (!selectedMessageId) {
      return;
    }
    const editable = document.querySelector(`.notegpt-editable[data-message-id="${CSS.escape(selectedMessageId)}"]`);
    if (!editable) {
      return;
    }

    editable.focus();
    document.execCommand("styleWithCSS", false, true);
    document.execCommand("hiliteColor", false, color);

    notesById[selectedMessageId] = {
      ...(notesById[selectedMessageId] || {}),
      text: editable.innerText,
      annotation: editable.closest(".notegpt-message")?.querySelector(".notegpt-annotation")?.value || ""
    };
  }

  function buildPanel() {
    let panel = document.getElementById(PANEL_ID);
    if (panel) {
      return panel;
    }

    panel = document.createElement("aside");
    panel.id = PANEL_ID;
    panel.innerHTML = `
      <header class="notegpt-header">
        <div>
          <h2>NoteGPT</h2>
          <p>聊天笔记 / 高亮 / 批注</p>
        </div>
        <button class="notegpt-close" title="关闭">×</button>
      </header>
      <div class="notegpt-toolbar"></div>
      <div class="notegpt-actions">
        <button id="notegpt-save-btn">保存</button>
        <span id="notegpt-save-state"></span>
      </div>
      <div class="notegpt-list"></div>
    `;

    panel.querySelector(".notegpt-close")?.addEventListener("click", () => {
      panel.remove();
      document.body.classList.remove("notegpt-open");
    });

    panel.querySelector("#notegpt-save-btn")?.addEventListener("click", saveNotes);

    const toolbar = panel.querySelector(".notegpt-toolbar");
    HIGHLIGHT_COLORS.forEach((item) => {
      const btn = document.createElement("button");
      btn.className = "notegpt-highlight";
      btn.textContent = `${item.label}色高亮`;
      btn.style.background = item.value;
      btn.addEventListener("click", () => applyHighlight(item.value));
      toolbar?.appendChild(btn);
    });

    document.body.appendChild(panel);
    document.body.classList.add("notegpt-open");
    return panel;
  }

  async function renderPanel() {
    await loadNotes();
    const panel = buildPanel();
    const list = panel.querySelector(".notegpt-list");
    if (!list) {
      return;
    }

    list.innerHTML = "";
    const messages = getChatMessages();
    if (messages.length === 0) {
      const empty = document.createElement("p");
      empty.className = "notegpt-empty";
      empty.textContent = "未检测到聊天内容，请确认当前页面为对话页。";
      list.appendChild(empty);
      return;
    }

    messages.forEach((message) => {
      list.appendChild(buildMessageCard(message));
      if (!notesById[message.id]) {
        notesById[message.id] = { text: message.text, annotation: "" };
      }
    });
  }

  chrome.runtime.onMessage.addListener((message) => {
    if (message.type === "NOTEGPT_CAPTURE") {
      renderPanel();
    }

    if (message.type === "NOTEGPT_EXPORT") {
      renderPanel().then(() => window.print());
    }
  });
})();
