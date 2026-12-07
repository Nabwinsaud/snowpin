// Service worker: keyboard commands, context menu and note reminders -> message the active tab.

async function activeTabId() {
  const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
  return tab && tab.id;
}

async function sendToTab(tabId, msg) {
  if (tabId == null) tabId = await activeTabId();
  if (tabId == null) return false;
  try { await chrome.tabs.sendMessage(tabId, msg); return true; } catch (e) { return false; } // no content script (chrome://, Web Store)
}

chrome.runtime.onInstalled.addListener((details) => {
  // Show the New Tab scenes right away on first install.
  if (details.reason === 'install') chrome.tabs.create({ url: chrome.runtime.getURL('newtab/newtab.html') });
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: 'sp-note',
      title: 'Add a Snowpin sticky note',
      contexts: ['page', 'selection', 'link', 'image'],
      documentUrlPatterns: ['http://*/*', 'https://*/*']
    });
  });
});

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === 'sp-note') sendToTab(tab && tab.id, { type: 'cmd', cmd: 'new-note', selection: info.selectionText || '' });
});

const COMMANDS = { 'toggle-snow': 'toggle-snow', 'new-note': 'new-note', santa: 'santa', fireworks: 'fireworks', fog: 'fog', 'play-mode': 'play' };
chrome.commands.onCommand.addListener((command, tab) => {
  if (COMMANDS[command]) sendToTab(tab && tab.id, { type: 'cmd', cmd: COMMANDS[command] });
});

chrome.runtime.onMessage.addListener((m, sender, reply) => {
  if (!m || typeof m !== 'object') return;
  if (m.type === 'setReminder' && typeof m.id === 'string' && Number.isFinite(m.when)) {
    chrome.alarms.create('sp-remind:' + m.id, { when: Math.max(Date.now() + 1000, m.when) });
  } else if (m.type === 'clearReminder' && typeof m.id === 'string') {
    chrome.alarms.clear('sp-remind:' + m.id);
  } else if (m.type === 'clearBadge') {
    chrome.action.setBadgeText({ text: '' });
  }
  reply && reply(true);
});

chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (!alarm.name.startsWith('sp-remind:')) return;
  const id = alarm.name.slice('sp-remind:'.length), key = 'note:' + id;
  const note = (await chrome.storage.local.get(key))[key];
  if (!note) return;
  note.dropPending = true; note.by = 'bg'; note.updated = Date.now();
  await chrome.storage.local.set({ [key]: note }); // tabs that open later pick it up from storage
  chrome.action.setBadgeBackgroundColor({ color: '#c4243a' });
  chrome.action.setBadgeText({ text: '!' });
  sendToTab(null, { type: 'reminder', id });
});
