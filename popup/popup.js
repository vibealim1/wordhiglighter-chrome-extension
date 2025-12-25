'use strict';

const $ = (id) => document.getElementById(id);

const enabledEl = $('enabled');
const wholeWordEl = $('wholeWord');
const wordInputEl = $('wordInput');
const addBtnEl = $('addBtn');
const clearBtnEl = $('clearBtn');
const refreshBtnEl = $('refreshBtn');
const wordsListEl = $('wordsList');

function uniqCaseInsensitive(list) {
  const seen = new Set();
  const out = [];
  for (const w of list) {
    const s = (w || '').trim();
    if (!s) continue;
    const key = s.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(s);
  }
  return out;
}

async function getActiveTabId() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return tab?.id;
}

async function refreshCurrentTab() {
  const tabId = await getActiveTabId();
  if (!tabId) return;
  try {
    await chrome.tabs.sendMessage(tabId, { type: 'WH_REFRESH' });
  } catch {
    // Some pages (Chrome Web Store, internal chrome:// pages) won't allow content scripts.
  }
}

function renderWords(words) {
  wordsListEl.textContent = '';
  for (const w of words) {
    const li = document.createElement('li');
    li.className = 'item';

    const span = document.createElement('span');
    span.className = 'word';
    span.textContent = w;

    const btn = document.createElement('button');
    btn.className = 'x';
    btn.type = 'button';
    btn.setAttribute('aria-label', `Remove ${w}`);
    btn.textContent = 'Remove';
    btn.addEventListener('click', async () => {
      const res = await chrome.storage.sync.get(['words']);
      const next = (res.words || []).filter((x) => (x || '').toLowerCase() !== w.toLowerCase());
      await chrome.storage.sync.set({ words: next });
      renderWords(next);
      await refreshCurrentTab();
    });

    li.append(span, btn);
    wordsListEl.appendChild(li);
  }
}

async function load() {
  const res = await chrome.storage.sync.get(['words', 'enabled', 'wholeWord']);
  const words = Array.isArray(res.words) ? res.words : [];
  enabledEl.checked = typeof res.enabled === 'boolean' ? res.enabled : true;
  wholeWordEl.checked = typeof res.wholeWord === 'boolean' ? res.wholeWord : true;
  renderWords(words);
}

enabledEl.addEventListener('change', async () => {
  await chrome.storage.sync.set({ enabled: enabledEl.checked });
  await refreshCurrentTab();
});

wholeWordEl.addEventListener('change', async () => {
  await chrome.storage.sync.set({ wholeWord: wholeWordEl.checked });
  await refreshCurrentTab();
});

addBtnEl.addEventListener('click', async () => {
  const raw = wordInputEl.value || '';
  const word = raw.trim();
  if (!word) return;

  const res = await chrome.storage.sync.get(['words']);
  const next = uniqCaseInsensitive([...(res.words || []), word]);

  await chrome.storage.sync.set({ words: next });
  wordInputEl.value = '';
  wordInputEl.focus();
  renderWords(next);
  await refreshCurrentTab();
});

wordInputEl.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') addBtnEl.click();
});

clearBtnEl.addEventListener('click', async () => {
  await chrome.storage.sync.set({ words: [] });
  renderWords([]);
  await refreshCurrentTab();
});

refreshBtnEl.addEventListener('click', async () => {
  await refreshCurrentTab();
});

load();
