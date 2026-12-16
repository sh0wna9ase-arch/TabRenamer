const $ = (id) => document.getElementById(id);

let tab = null;
let rules = [];
let existing = null; // 現在のURLに一致している既存ルール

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
}

function status(msg) {
  $("status").textContent = msg;
}

async function init() {
  [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  rules = await TabRenamerRules.load();

  $("curTitle").textContent = tab?.title || t("noTitle");
  $("curUrl").textContent = tab?.url || "";

  if (!tab?.url || !/^(https?|file):/.test(tab.url)) {
    status(t("unsupportedPage"));
    $("save").disabled = true;
    $("title").disabled = $("scope").disabled = $("pattern").disabled = true;
    return;
  }

  existing = TabRenamerRules.findRule(rules, tab.url);
  if (existing) {
    $("title").value = existing.title;
    $("pattern").value = existing.pattern;
    $("pattern").dataset.matchType = existing.matchType;
    $("scope").disabled = true;
    $("remove").hidden = false;
    status(t("existingRule"));
  } else {
    $("scope").value = "host";
    updatePattern();
  }
  $("title").focus();
}

$("scope").addEventListener("change", updatePattern);

$("save").addEventListener("click", async () => {
  const title = $("title").value.trim();
  const pattern = $("pattern").value.trim();
  if (!title) { $("title").classList.add("invalid"); return; }
  if (!pattern) { $("pattern").classList.add("invalid"); return; }

  const matchType = $("pattern").dataset.matchType || "wildcard";
  if (existing) {
    Object.assign(existing, { title, pattern, enabled: true });
  } else {
    // 新しいルールは先頭に追加（優先度が最も高い）
    rules.unshift({ id: TabRenamerRules.newId(), enabled: true, matchType, pattern, title });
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

$("title").addEventListener("keydown", (e) => {
  if (e.key === "Enter") $("save").click();
});
for (const id of ["title", "pattern"]) {
  $(id).addEventListener("input", () => $(id).classList.remove("invalid"));
}

$("openOptions").addEventListener("click", () => chrome.runtime.openOptionsPage());

init();
