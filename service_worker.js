'use strict';

// MV3 service worker (kept minimal).
chrome.runtime.onInstalled.addListener(() => {
  // Initialize defaults if not set.
  chrome.storage.sync.get(['words', 'enabled', 'wholeWord'], (res) => {
    const update = {};
    if (!Array.isArray(res.words)) update.words = [];
    if (typeof res.enabled !== 'boolean') update.enabled = true;
    if (typeof res.wholeWord !== 'boolean') update.wholeWord = true;
    if (Object.keys(update).length) chrome.storage.sync.set(update);
  });
});
