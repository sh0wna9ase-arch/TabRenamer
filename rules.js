// 共通: ルールの保存形式と照合・置換ロジック（content / popup / options で共有）
//
// rule = {
//   id: string,
//   enabled: boolean,
//   matchType: "wildcard" | "exact" | "prefix" | "contains" | "regex",
//   pattern: string,   // URL パターン
//   find: string,      // 任意: 元のタイトルに対する検索正規表現（"/.../flags" 形式も可）
//   title: string      // タブ名（find 指定時は置換後の文字列）
// }
//
// title で使える置き換え文字:
//   {title} 元のタイトル / {host} ホスト名 / {path} パス
//   $1..$99, $<name>, $& … find 指定時はタイトルの一致、
//                          未指定で matchType=regex のときは URL の一致を参照
//   $$ … "$" そのもの

const TabRenamerRules = (() => {
  const STORAGE_KEY = "rules";

  function escapeRegex(s) {
    return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }

  function wildcardToRegex(pattern) {
    // * は任意の文字列に一致
    return new RegExp("^" + pattern.split("*").map(escapeRegex).join(".*") + "$", "i");
  }

  // "/pattern/flags" 形式なら flags を取り出す。それ以外は既定のフラグを使う
  function parseRegex(src, defaultFlags) {
    const m = /^\/(.+)\/([dgimsuvy]*)$/s.exec(src);
    return m ? new RegExp(m[1], m[2]) : new RegExp(src, defaultFlags);
  }

  function isValidRegex(src, defaultFlags = "") {
    try { parseRegex(src, defaultFlags); return true; } catch (e) { return false; }
  }

  // URL に一致すれば一致情報（配列）を、しなければ null を返す
  function execUrl(rule, url) {
    if (!rule || !rule.enabled || !rule.pattern) return null;
    try {
      const p = rule.pattern.toLowerCase();
      const u = url.toLowerCase();
      switch (rule.matchType) {
        case "exact":    return u === p ? [url] : null;
        case "prefix":   return u.startsWith(p) ? [url] : null;
        case "contains": return u.includes(p) ? [url] : null;
        case "regex":    return new RegExp(rule.pattern, "i").exec(url);
        case "wildcard":
        default:         return wildcardToRegex(rule.pattern).test(url) ? [url] : null;
      }
    } catch (e) {
      return null; // 不正な正規表現など
    }
  }

  function matches(rule, url) {
    return execUrl(rule, url) !== null;
  }

  function findRule(rules, url) {
    return (rules || []).find((r) => matches(r, url)) || null;
  }

  // テンプレートを展開する。正規表現の一致 (match) は $n / $<name> / $& で参照できる。
  // 置き換える値に "$" や "{...}" が含まれていても再解釈しない。
  function expand(template, match, ctx) {
    return (template || "").replace(
      /\$\$|\$&|\$(\d{1,2})|\$<([^>]+)>|\{(title|host|path)\}/g,
      (tok, num, name, key) => {
        if (tok === "$$") return "$";
        if (tok === "$&") return match ? match[0] ?? "" : tok;
        if (num !== undefined) {
          const i = Number(num);
          return match && i < match.length ? match[i] ?? "" : tok;
        }
        if (name !== undefined) {
          return match && match.groups && name in match.groups ? match.groups[name] ?? "" : tok;
        }
        return ctx[key] ?? "";
      }
    );
  }

  // ルールに従って表示するタブ名を求める
  function render(rule, originalTitle, url) {
    let host = "", path = "";
    try {
      const u = new URL(url);
      host = u.host;
      path = u.pathname;
    } catch (e) { /* ignore */ }
    const ctx = { title: originalTitle || "", host, path };

    if (rule.find) {
      // タイトルの正規表現置換（既定で一致箇所をすべて置換）
      let re;
      try { re = parseRegex(rule.find, "g"); } catch (e) { return ctx.title; }
      return ctx.title.replace(re, (...args) => {
        const hasGroups = typeof args[args.length - 1] === "object";
        const groups = hasGroups ? args[args.length - 1] : undefined;
        const captures = args.slice(0, hasGroups ? -3 : -2);
        const match = Object.assign(captures, { groups });
        return expand(rule.title, match, ctx);
      });
    }

    return expand(rule.title, execUrl(rule, url), ctx);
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

  return { STORAGE_KEY, matches, findRule, render, isValidRegex, load, save, newId };
})();
