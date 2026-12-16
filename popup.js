const $ = (id) => document.getElementById(id);

let tab = null;
let rules = [];
let existing = null;     // 現在のURLに一致している既存ルール
let originalTitle = "";  // ページ本来のタイトル（置換前）

function patternFor(scope, url) {
  try {
    const u = new URL(url);
    switch (scope) {
      case "exact":  return { matchType: "exact", pattern: url };
      case "prefix": return { matchType: "prefix", pattern: u.origin + u.pathname };
      case "host":   return { matchType: "wildcard", pattern: `${u.protocol}//${u.host}/*` };
    }
  } catch (e) { /* ignore */ }
  return { matchType: "prefix", pattern: url };
}

function updatePattern() {
  const p = patternFor($("scope").value, tab.url);
  $("pattern").value = p.pattern;
  $("pattern").dataset.matchType = p.matchType;
  updatePreview();
}

function draftRule() {
  return {
    enabled: true,
    matchType: $("pattern").dataset.matchType || "wildcard",
    pattern: $("pattern").value.trim(),
    find: $("find").value,
    title: $("title").value,
  };
}

function updatePreview() {
  const rule = draftRule();
  const badFind = !!rule.find && !TabRenamerRules.isValidRegex(rule.find);
  $("find").classList.toggle("invalid", badFind);
  $("title").placeholder = t(rule.find ? "replacementPlaceholder" : "popupTitlePlaceholder");
  if (badFind) { $("preview").textContent = t("invalidRegex"); return; }
  if (!rule.find && !rule.title) { $("preview").textContent = ""; return; }
  $("preview").textContent = t("preview", [TabRenamerRules.render(rule, originalTitle, tab.url)]);
}

function status(msg) {
  $("status").textContent = msg;
}

// content script から置換前のタイトルを取得（取得できなければタブのタイトル）
async function fetchOriginalTitle() {
  try {
    const res = await chrome.tabs.sendMessage(tab.id, { type: "getOriginalTitle" });
    if (res && typeof res.originalTitle === "string") return res.originalTitle;
  } catch (e) { /* content script が未注入のページ */ }
  return tab.title || "";
}

async function init() {
  [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  rules = await TabRenamerRules.load();

  $("curUrl").textContent = tab?.url || "";

  if (!tab?.url || !/^(https?|file):/.test(tab.url)) {
    $("curTitle").textContent = tab?.title || t("noTitle");
    status(t("unsupportedPage"));
    $("save").disabled = true;
    for (const id of ["title", "find", "scope", "pattern"]) $(id).disabled = true;
    return;
  }

  originalTitle = await fetchOriginalTitle();
  $("curTitle").textContent = originalTitle || t("noTitle");

  existing = TabRenamerRules.findRule(rules, tab.url);
  if (existing) {
    $("title").value = existing.title;
    $("find").value = existing.find || "";
    $("pattern").value = existing.pattern;
    $("pattern").dataset.matchType = existing.matchType;
    $("scope").disabled = true;
    $("remove").hidden = false;
    $("advanced").open = !!existing.find;
    status(t("existingRule"));
    updatePreview();
  } else {
    $("scope").value = "host";
    updatePattern();
  }
  $("title").focus();
}

$("scope").addEventListener("change", updatePattern);

$("save").addEventListener("click", async () => {
  const rule = draftRule();
  // 置換モードでは置換後が空（一致部分の削除）も許可し、前後の空白も保持する
  if (!rule.find) rule.title = rule.title.trim();
  if (!rule.find && !rule.title) { $("title").classList.add("invalid"); return; }
  if (!rule.pattern) { $("pattern").classList.add("invalid"); return; }
  if (rule.find && !TabRenamerRules.isValidRegex(rule.find)) { $("find").classList.add("invalid"); return; }

  if (existing) {
    Object.assign(existing, { title: rule.title, find: rule.find, pattern: rule.pattern, enabled: true });
  } else {
    // 新しいルールは先頭に追加（優先度が最も高い）
    rules.unshift({ id: TabRenamerRules.newId(), ...rule });
  }
  await TabRenamerRules.save(rules);
  status(t("saved"));
  setTimeout(() => window.close(), 400);
});

$("remove").addEventListener("click", async () => {
  rules = rules.filter((r) => r.id !== existing.id);
  await TabRenamerRules.save(rules);
  status(t("deleted"));
  setTimeout(() => window.close(), 400);
});

for (const id of ["title", "find"]) {
  $(id).addEventListener("keydown", (e) => {
    if (e.key === "Enter") $("save").click();
  });
}
for (const id of ["title", "find", "pattern"]) {
  $(id).addEventListener("input", () => {
    $(id).classList.remove("invalid");
    updatePreview();
  });
}

$("openOptions").addEventListener("click", () => chrome.runtime.openOptionsPage());

init();
