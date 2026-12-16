// 共通: ルールの保存形式と照合ロジック（content / popup / options で共有）
//
// rule = {
//   id: string,
//   enabled: boolean,
//   matchType: "wildcard" | "exact" | "prefix" | "contains" | "regex",
//   pattern: string,
//   title: string   // {title} = 元のタイトル, {host} = ホスト名, {path} = パス
// }

const TabRenamerRules = (() => {
  const STORAGE_KEY = "rules";

  function escapeRegex(s) {
    return s.replace(/[.+?^${}()|[\]\\]/g, "\\$&");
  }

  function wildcardToRegex(pattern) {
    // * は任意の文字列に一致
    return new RegExp("^" + pattern.split("*").map(escapeRegex).join(".*") + "$", "i");
  }

  function matches(rule, url) {
    if (!rule || !rule.enabled || !rule.pattern) return false;
    try {
      switch (rule.matchType) {
        case "exact":
          return url.toLowerCase() === rule.pattern.toLowerCase();
        case "prefix":
          return url.toLowerCase().startsWith(rule.pattern.toLowerCase());
        case "contains":
          return url.toLowerCase().includes(rule.pattern.toLowerCase());
        case "regex":
          return new RegExp(rule.pattern, "i").test(url);
        case "wildcard":
        default:
          return wildcardToRegex(rule.pattern).test(url);
      }
    } catch (e) {
      return false; // 不正な正規表現など
    }
  }

  function findRule(rules, url) {
    return (rules || []).find((r) => matches(r, url)) || null;
  }

  function render(template, originalTitle, url) {
    let host = "", path = "";
    try {
      const u = new URL(url);
      host = u.host;
      path = u.pathname;
    } catch (e) { /* ignore */ }
    return template
      .replace(/\{title\}/g, originalTitle || "")
      .replace(/\{host\}/g, host)
      .replace(/\{path\}/g, path);
  }

  async function load() {
    const data = await chrome.storage.sync.get(STORAGE_KEY);
    return Array.isArray(data[STORAGE_KEY]) ? data[STORAGE_KEY] : [];
  }

  async function save(rules) {
    await chrome.storage.sync.set({ [STORAGE_KEY]: rules });
  }

  function newId() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }

  return { STORAGE_KEY, matches, findRule, render, load, save, newId };
})();
