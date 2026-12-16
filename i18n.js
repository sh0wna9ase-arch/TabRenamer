// 多言語対応: chrome.i18n のメッセージを HTML に適用する
//   data-i18n="key"             → textContent
//   data-i18n-html="key"        → innerHTML（拡張内の固定メッセージのみ）
//   data-i18n-placeholder="key" → placeholder 属性
//   data-i18n-title="key"       → title 属性
function t(key, subs) {
  return chrome.i18n.getMessage(key, subs) || key;
}

function applyI18n(root = document) {
  root.querySelectorAll("[data-i18n]").forEach((el) => { el.textContent = t(el.dataset.i18n); });
  root.querySelectorAll("[data-i18n-html]").forEach((el) => { el.innerHTML = t(el.dataset.i18nHtml); });
  root.querySelectorAll("[data-i18n-placeholder]").forEach((el) => { el.placeholder = t(el.dataset.i18nPlaceholder); });
  root.querySelectorAll("[data-i18n-title]").forEach((el) => { el.title = t(el.dataset.i18nTitle); });
}

document.documentElement.lang = chrome.i18n.getUILanguage();
applyI18n();
document.querySelectorAll("template").forEach((tpl) => applyI18n(tpl.content));
