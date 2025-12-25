'use strict';

const STORAGE_KEYS = ['words', 'enabled', 'wholeWord'];

let currentConfig = {
  words: [],
  enabled: true,
  wholeWord: true
};

let observer = null;
let scheduled = false;

function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildRegex(words, wholeWord) {
  const cleaned = words
    .map((w) => (typeof w === 'string' ? w.trim() : ''))
    .filter(Boolean)
    .slice(0, 500); // safety cap

  if (cleaned.length === 0) return null;

  // Longer words first to reduce partial overlap issues.
  cleaned.sort((a, b) => b.length - a.length);

  const pattern = cleaned.map(escapeRegExp).join('|');
  const boundary = wholeWord ? '\\b' : '';
  return new RegExp(`${boundary}(${pattern})${boundary}`, 'gi');
}

function isSkippableElement(el) {
  if (!el) return true;
  const tag = el.tagName ? el.tagName.toLowerCase() : '';
  return (
    tag === 'script' ||
    tag === 'style' ||
    tag === 'noscript' ||
    tag === 'textarea' ||
    tag === 'input' ||
    tag === 'select' ||
    tag === 'option' ||
    tag === 'button' ||
    tag === 'code' ||
    tag === 'pre' ||
    tag === 'svg' ||
    el.isContentEditable
  );
}

function unwrapHighlights(root = document.body) {
  const marks = root.querySelectorAll('span.word-highlighter__mark[data-wh="1"]');
  for (const mark of marks) {
    const text = document.createTextNode(mark.textContent || '');
    mark.replaceWith(text);
  }
}

function highlightInRoot(root, regex) {
  if (!root || !regex) return;

  const walker = document.createTreeWalker(
    root,
    NodeFilter.SHOW_TEXT,
    {
      acceptNode(node) {
        const parent = node.parentElement;
        if (!parent) return NodeFilter.FILTER_REJECT;
        if (isSkippableElement(parent)) return NodeFilter.FILTER_REJECT;

        // Skip if already inside our highlight
        if (parent.closest && parent.closest('span.word-highlighter__mark[data-wh="1"]')) {
          return NodeFilter.FILTER_REJECT;
        }

        // Ignore very short nodes and whitespace-only
        const val = node.nodeValue || '';
        if (val.trim().length < 2) return NodeFilter.FILTER_REJECT;

        // Quick check before regex work
        regex.lastIndex = 0;
        if (!regex.test(val)) return NodeFilter.FILTER_REJECT;

        return NodeFilter.FILTER_ACCEPT;
      }
    },
    false
  );

  const toProcess = [];
  while (walker.nextNode()) toProcess.push(walker.currentNode);

  for (const textNode of toProcess) {
    const text = textNode.nodeValue || '';
    regex.lastIndex = 0;

    // Build fragment with matched spans
    let last = 0;
    let match;
    const frag = document.createDocumentFragment();

    while ((match = regex.exec(text)) !== null) {
      const start = match.index;
      const end = start + match[0].length;

      if (start > last) {
        frag.appendChild(document.createTextNode(text.slice(last, start)));
      }

      const span = document.createElement('span');
      span.className = 'word-highlighter__mark';
      span.setAttribute('data-wh', '1');
      span.textContent = text.slice(start, end);

      frag.appendChild(span);
      last = end;

      // Prevent infinite loops on zero-length matches (defensive)
      if (regex.lastIndex === match.index) regex.lastIndex++;
    }

    if (last < text.length) {
      frag.appendChild(document.createTextNode(text.slice(last)));
    }

    textNode.replaceWith(frag);
  }
}

function applyHighlights() {
  if (!document.body) return;

  // Remove old highlights first to avoid nested spans and to apply updated word list.
  unwrapHighlights(document.body);

  if (!currentConfig.enabled) return;

  const regex = buildRegex(currentConfig.words, currentConfig.wholeWord);
  if (!regex) return;

  highlightInRoot(document.body, regex);
}

function scheduleApply() {
  if (scheduled) return;
  scheduled = true;

  const run = () => {
    scheduled = false;
    try {
      applyHighlights();
    } catch (e) {
      // Avoid breaking pages if something unexpected happens.
      console.warn('Word Highlighter: apply failed', e);
    }
  };

  // Prefer idle time; fall back quickly.
  if ('requestIdleCallback' in window) {
    window.requestIdleCallback(run, { timeout: 800 });
  } else {
    setTimeout(run, 150);
  }
}

function startObserver() {
  if (observer) return;

  observer = new MutationObserver((mutations) => {
    // If nodes are added/changed, re-apply highlights (throttled).
    for (const m of mutations) {
      if (m.type === 'childList' && (m.addedNodes?.length || m.removedNodes?.length)) {
        scheduleApply();
        return;
      }
      if (m.type === 'characterData') {
        scheduleApply();
        return;
      }
    }
  });

  observer.observe(document.documentElement, {
    subtree: true,
    childList: true,
    characterData: true
  });
}

function loadConfigAndApply() {
  chrome.storage.sync.get(STORAGE_KEYS, (res) => {
    currentConfig.words = Array.isArray(res.words) ? res.words : [];
    currentConfig.enabled = typeof res.enabled === 'boolean' ? res.enabled : true;
    currentConfig.wholeWord = typeof res.wholeWord === 'boolean' ? res.wholeWord : true;
    scheduleApply();
  });
}

// Listen to storage changes (sync across windows/devices).
chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'sync') return;
  let touched = false;
  for (const key of STORAGE_KEYS) {
    if (changes[key]) touched = true;
  }
  if (touched) loadConfigAndApply();
});

// Listen for popup-triggered refresh requests.
chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (!msg || typeof msg !== 'object') return;
  if (msg.type === 'WH_REFRESH') {
    loadConfigAndApply();
    sendResponse({ ok: true });
  }
});

// Initial run
loadConfigAndApply();
startObserver();
