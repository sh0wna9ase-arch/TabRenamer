// ページ内で動作し、ルールに一致すればタブ名（document.title）を置き換え続ける
(() => {
  let rules = [];
  let originalTitle = null;   // ページ本来のタイトル
  let appliedTitle = null;    // 拡張が設定したタイトル
  let lastUrl = location.href;
  let titleObserver = null;

  function currentRule() {
    return TabRenamerRules.findRule(rules, location.href);
  }

  function apply() {
    const rule = currentRule();
    if (rule) {
      // ページ側がタイトルを変えた場合は、それを「元タイトル」として記録し直す
      if (document.title !== appliedTitle) originalTitle = document.title;
      const next = TabRenamerRules.render(rule, originalTitle, location.href);
      appliedTitle = next;
      if (document.title !== next) document.title = next;
    } else if (appliedTitle !== null) {
      // 一致ルールがなくなったら元に戻す
      if (document.title === appliedTitle && originalTitle !== null) {
        document.title = originalTitle;
      }
      appliedTitle = null;
      originalTitle = null;
    }
  }

  function observeTitle() {
    const head = document.head || document.documentElement;
    if (!head) return;
    if (titleObserver) titleObserver.disconnect();
    titleObserver = new MutationObserver(() => {
      if (location.href !== lastUrl) lastUrl = location.href;
      if (document.title !== appliedTitle) apply();
    });
    titleObserver.observe(head, { subtree: true, childList: true, characterData: true });
  }

  // SPA の URL 変化（pushState 等）を検知
  setInterval(() => {
    if (location.href !== lastUrl) {
      lastUrl = location.href;
      apply();
    }
  }, 1000);

  // ポップアップから置換前のタイトルを問い合わせる
  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (msg && msg.type === "getOriginalTitle") {
      const renamed = appliedTitle !== null && document.title === appliedTitle;
      sendResponse({ originalTitle: renamed ? originalTitle : document.title });
    }
  });

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "sync" && changes[TabRenamerRules.STORAGE_KEY]) {
      rules = changes[TabRenamerRules.STORAGE_KEY].newValue || [];
      apply();
    }
  });

  TabRenamerRules.load().then((r) => {
    rules = r;
    apply();
    observeTitle();
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", () => {
        observeTitle(); // <head> が生成された後に付け直す
        apply();
      });
    }
  });
})();
