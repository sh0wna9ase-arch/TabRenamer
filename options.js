const $ = (id) => document.getElementById(id);
let rules = [];
let saveTimer = null;

function isValidRegex(p) {
  try { new RegExp(p); return true; } catch (e) { return false; }
}

function scheduleSave() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(async () => {
    await TabRenamerRules.save(rules);
    const s = $("saved");
    s.classList.add("show");
    setTimeout(() => s.classList.remove("show"), 1200);
  }, 400);
}

function render() {
  const tbody = $("rules");
  tbody.textContent = "";

  if (rules.length === 0) {
    const tr = document.createElement("tr");
    const td = document.createElement("td");
    td.colSpan = 7;
    td.className = "empty muted";
    td.textContent = "ルールがありません。「＋ ルールを追加」か、ツールバーのアイコンから追加してください。";
    tr.appendChild(td);
    tbody.appendChild(tr);
    runTest();
    return;
  }

  const tpl = $("rowTpl");
  rules.forEach((rule, i) => {
    const tr = tpl.content.firstElementChild.cloneNode(true);
    tr.dataset.id = rule.id;
    const q = (sel) => tr.querySelector(sel);

    q(".enabled").checked = rule.enabled;
    q(".matchType").value = rule.matchType || "wildcard";
    q("input.pattern").value = rule.pattern;
    q("input.title").value = rule.title;
    q(".up").disabled = i === 0;
    q(".down").disabled = i === rules.length - 1;
    tr.classList.toggle("disabled", !rule.enabled);

    const validate = () => {
      const bad = rule.matchType === "regex" && !isValidRegex(rule.pattern);
      q("input.pattern").classList.toggle("invalid", bad);
      q("input.pattern").title = bad ? "正規表現が正しくありません" : "";
    };
    validate();

    q(".enabled").addEventListener("change", (e) => {
      rule.enabled = e.target.checked;
      tr.classList.toggle("disabled", !rule.enabled);
      scheduleSave(); runTest();
    });
    q(".matchType").addEventListener("change", (e) => {
      rule.matchType = e.target.value;
      validate(); scheduleSave(); runTest();
    });
    q("input.pattern").addEventListener("input", (e) => {
      rule.pattern = e.target.value;
      validate(); scheduleSave(); runTest();
    });
    q("input.title").addEventListener("input", (e) => {
      rule.title = e.target.value;
      scheduleSave(); runTest();
    });
    q(".up").addEventListener("click", () => move(i, -1));
    q(".down").addEventListener("click", () => move(i, 1));
    q(".del").addEventListener("click", () => {
      if (!confirm(`ルール「${rule.title || rule.pattern}」を削除しますか？`)) return;
      rules.splice(i, 1);
      scheduleSave(); render();
    });

    tbody.appendChild(tr);
  });
  runTest();
}

function move(i, d) {
  const j = i + d;
  if (j < 0 || j >= rules.length) return;
  [rules[i], rules[j]] = [rules[j], rules[i]];
  scheduleSave(); render();
}

function runTest() {
  const url = $("testUrl").value.trim();
  document.querySelectorAll("#rules tr.hit").forEach((tr) => tr.classList.remove("hit"));
  if (!url) { $("testResult").textContent = ""; return; }
  const rule = TabRenamerRules.findRule(rules, url);
  if (!rule) {
    $("testResult").textContent = "一致するルールはありません（タブ名は変更されません）。";
    return;
  }
  const idx = rules.indexOf(rule) + 1;
  $("testResult").textContent =
    `${idx} 番目のルールに一致 → タブ名: 「${TabRenamerRules.render(rule.title, "(元のタイトル)", url)}」`;
  document.querySelector(`#rules tr[data-id="${CSS.escape(rule.id)}"]`)?.classList.add("hit");
}

$("add").addEventListener("click", () => {
  rules.push({ id: TabRenamerRules.newId(), enabled: true, matchType: "wildcard", pattern: "", title: "" });
  render();
  const rows = $("rules").querySelectorAll("input.pattern");
  rows[rows.length - 1]?.focus();
});

$("testUrl").addEventListener("input", runTest);

$("export").addEventListener("click", () => {
  const blob = new Blob([JSON.stringify(rules, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "tab-renamer-rules.json";
  a.click();
  URL.revokeObjectURL(a.href);
});

$("import").addEventListener("click", () => $("importFile").click());
$("importFile").addEventListener("change", async (e) => {
  const file = e.target.files[0];
  e.target.value = "";
  if (!file) return;
  try {
    const data = JSON.parse(await file.text());
    if (!Array.isArray(data)) throw new Error("配列ではありません");
    const imported = data
      .filter((r) => r && typeof r.pattern === "string" && typeof r.title === "string")
      .map((r) => ({
        id: TabRenamerRules.newId(),
        enabled: r.enabled !== false,
        matchType: ["wildcard", "exact", "prefix", "contains", "regex"].includes(r.matchType) ? r.matchType : "wildcard",
        pattern: r.pattern,
        title: r.title,
      }));
    const replace = confirm(`${imported.length} 件のルールを読み込みます。\n[OK] 既存のルールを置き換える / [キャンセル] 末尾に追加する`);
    rules = replace ? imported : rules.concat(imported);
    await TabRenamerRules.save(rules);
    render();
  } catch (err) {
    alert("インポートに失敗しました: " + err.message);
  }
});

// ポップアップなど他の画面から変更された場合に反映
chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== "sync" || !changes[TabRenamerRules.STORAGE_KEY]) return;
  const next = changes[TabRenamerRules.STORAGE_KEY].newValue || [];
  if (JSON.stringify(next) === JSON.stringify(rules)) return; // 自分の保存
  if (document.activeElement && document.activeElement.closest("#rules")) return; // 入力中は上書きしない
  rules = next;
  render();
});

TabRenamerRules.load().then((r) => { rules = r; render(); });
