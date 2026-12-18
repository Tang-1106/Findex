(() => {
  "use strict";
  const U = FinUI, A = FinArt, API = FinAPI, { esc } = U, ic = A.icon;
  const ST = () => globalThis.FinStudioTools || null;
  const app = document.getElementById("app"), modal = document.getElementById("modal"), toast = document.getElementById("toast");
  const uid = () => crypto.randomUUID(), saved = U.read("sessions", []), sessions = Array.isArray(saved) ? saved : [];
  const jobs = new Map(), drafts = new Map(), catalog = new Map(), quotes = new Map(), artifactCache = new Map();
  const vaultSelected = new Set(), vaultExpanded = new Set(), vaultSamples = new Map();

  let marketBusy = false, lastQuotes = 0, filter = "core", view = "home", sid = null, drawer = false, toastTimer, modalKind = "", uploading = false;
  let filesPane = "auto", filesQuery = "", filesRole = "all";
  let animEnabled = U.read("workAnim", true) !== false;
  let railExpanded = U.read("railExpanded", false) === true;
  let focusMode = false;
  let homeDock = ["closed", "market", "calc"].includes(U.read("homeDock", "closed")) ? U.read("homeDock", "closed") : "closed";
  let calcTab = ["dcf", "cagr", "bond", "option", "capbud", "comps"].includes(U.read("calcTab", "dcf")) ? U.read("calcTab", "dcf") : "dcf";
  let filesTab = "list", previewTarget = null;
  let slashOpen = false, slashQuery = "", slashIndex = 0, slashCat = "all";
  let tocOpen = false, historyQuery = "";
  let typingTimer = null, dragDepth = 0, marketState = { filter: "core", selected: null, range: 3 };
  let mtermHandle = null, calcHandle = null;

  const EFFORT_STORAGE_KEY = "findex_effort";
  const EFFORT_TIERS = [
    { id: "fast", label: "快速" },
    { id: "standard", label: "标准" },
    { id: "deep", label: "深度" }
  ];
  const EFFORT_TOOLTIP = "快速：省流快答 · 标准：均衡研报 · 深度：全量双审+深度检索";
  function readEffortTier() {
    try {
      const raw = String(localStorage.getItem(EFFORT_STORAGE_KEY) || "").trim().toLowerCase();
      if (raw === "fast" || raw === "standard" || raw === "deep") return raw;
    } catch {}
    return "standard";
  }
  function writeEffortTier(tier) {
    const val = (tier === "fast" || tier === "deep") ? tier : "standard";
    effortTier = val;
    try { localStorage.setItem(EFFORT_STORAGE_KEY, val); } catch {}
    return val;
  }
  let effortTier = readEffortTier();

  const BYOK_SEARCH_KEY = "findex_search_keys";
  const BYOK_SEARCH_FIELDS = [
    { id: "tavily", label: "Tavily Key", placeholder: "tvly-..." },
    { id: "brave", label: "Brave Key", placeholder: "BSA..." },
    { id: "serper", label: "Serper Key", placeholder: "Serper API Key" },
    { id: "bocha", label: "Bocha Key", placeholder: "sk-..." },
    { id: "jina", label: "Jina Key", placeholder: "jina_..." }
  ];
  function sanitizeSearchKeys(raw) {
    const out = {};
    if (!raw || typeof raw !== "object") return out;
    for (const f of BYOK_SEARCH_FIELDS) {
      const v = String(raw[f.id] ?? "").trim();
      if (v) out[f.id] = v;
    }
    return out;
  }
  function readSearchKeys() {
    try {
      const raw = localStorage.getItem(BYOK_SEARCH_KEY);
      return raw ? sanitizeSearchKeys(JSON.parse(raw)) : {};
    } catch { return {}; }
  }
  function applySearchKeys(keys) {
    const clean = sanitizeSearchKeys(keys);
    try {
      if (Object.keys(clean).length) localStorage.setItem(BYOK_SEARCH_KEY, JSON.stringify(clean));
      else localStorage.removeItem(BYOK_SEARCH_KEY);
    } catch {}
    globalThis.__FINDEX_SEARCH_KEYS__ = clean;
    try { globalThis.FinMarket?.setSearchKeys?.(clean); } catch {}
    try { globalThis.FinAPI?.setSearchKeys?.(clean); } catch {}
    try { window.dispatchEvent(new CustomEvent("findex:search-keys", { detail: clean })); } catch {}
    return clean;
  }
  let byokSearchOpen = false, byokShowKeys = false, settingsObserver = null, lastRunUsage = null;

  const PHASE_META = {
    think: { badge: "思考规划", hint: "拆解问题并规划分析路径" },
    data: { badge: "数据处理", hint: "检阅字段、按键合并与清洗样本" },
    quant: { badge: "模型核算", hint: "运行计量回归与金融估值核算" },
    market: { badge: "市场检索", hint: "拉取公开行情与可核验文献" },
    deliver: { badge: "文件落盘", hint: "正在分段写入并核验交付文件" },
    verify: { badge: "审校质检", hint: "执行程序化财务审计与独立买方风控复核" },
    write: { badge: "撰写答复", hint: "整理核心结论、表格与可视化图表" }
  };

  const FALLBACK_TEMPLATES = [
    { id: "tearsheet", cmd: "/tearsheet", title: "深度研报 Tearsheet", tag: "投委会", icon: "paper", prompt: "请为目标资产撰写机构级投委会研报，包含核心结论速览、多空辩论、财务趋势图表、估值中枢与风控触发条件：" },
    { id: "dcf", cmd: "/dcf", title: "两阶段 DCF 估值", tag: "估值", icon: "calc", prompt: "帮我做一份 5 年期现金流 [12, 14, 16, 18, 20] 亿元、WACC 9.5%、永续增长率 2.5% 的 DCF 估值与敏感性矩阵分析。" },
    { id: "did", cmd: "/did", title: "多表面板实证研究", tag: "计量", icon: "table", prompt: "请检阅当前附加的数据表，设计按键合并、清洗与缩尾流水线，并运行固定效应 DID 回归与事件研究稳健性检验。" },
    { id: "market", cmd: "/market", title: "多资产行情对比", tag: "行情", icon: "market", prompt: "比较黄金和布伦特原油近三个月的表现，注明行情日期与来源，给出趋势图与多空风险观察。" }
  ];

  const FONT_SHORT = { editorial: "典藏", modern: "极简", studio: "研报" };
  const empty = () => ({ id: uid(), title: "", messages: [], refs: [], files: [], workspace: null, seq: 0, fileSeq: 0, time: Date.now() });
  let active = empty();

  function getTemplates() {
    const t = ST()?.WORKFLOW_TEMPLATES;
    return Array.isArray(t) && t.length ? t : FALLBACK_TEMPLATES;
  }

  function hydrate(s) {
    if (!Array.isArray(s.refs)) s.refs = [];
    if (!Array.isArray(s.files)) s.files = [];
    if (!Array.isArray(s.messages)) s.messages = [];
    if (!s.workspace || typeof s.workspace !== "object") s.workspace = null;
    s.refs = s.refs.map(r => ({ kind: r.kind || "raw", stage: r.stage || "", role: r.role || (r.parents?.length ? "intermediate" : "raw"), parents: Array.isArray(r.parents) ? r.parents : [], provenance: r.provenance || "", ...r }));
    s.seq = Math.max(Number(s.seq) || 0, 0, ...s.refs.map(r => Number(r.handle.slice(1)) || 0));
    s.fileSeq = Math.max(Number(s.fileSeq) || 0, 0, ...s.files.map(f => Number(String(f.id || "").slice(1)) || 0));
    return s;
  }
  function notify(msg) { toast.textContent = msg; toast.classList.add("show"); clearTimeout(toastTimer); toastTimer = setTimeout(() => toast.classList.remove("show"), 3200); }

  function compactSessionsForStorage(list, includeCurrent = false) {
    const startIdx = includeCurrent ? 0 : 1;
    for (let si = startIdx; si < list.length; si++) {
      const sess = list[si];
      if (!Array.isArray(sess?.messages)) continue;
      const storedFileNames = new Set((sess.files || []).map(f => f?.name).filter(Boolean));
      for (const m of sess.messages) {
        if (Array.isArray(m?.trace)) {
          for (const t of m.trace) {
            if (typeof t?.detail === "string" && t.detail.length > 400) t.detail = t.detail.slice(0, 396) + "…";
          }
        }
        if (m?.document?.body && m.document.body.length > 4000 && (storedFileNames.has(m.document.name) || m.files?.length)) {
          delete m.document;
        }
      }
    }
  }
  function persistSessions() {
    if (!U.write("sessions", sessions)) {
      compactSessionsForStorage(sessions, false);
      if (!U.write("sessions", sessions)) {
        compactSessionsForStorage(sessions, true);
        if (!U.write("sessions", sessions)) notify("浏览器存储空间不足，本次内容可在当前页面导出。");
      }
    }
  }
  function save(s) {
    s.time = Date.now();
    const i = sessions.findIndex(x => x.id === s.id);
    if (i >= 0) sessions.splice(i, 1);
    sessions.unshift(s);
    persistSessions();
    if (active === s) U.write("currentChat", s.id);
  }
  function address(hash, replace = false) { if (location.hash !== hash) history[replace ? "replaceState" : "pushState"]({}, "", hash); }
  function select(s, push = true) {
    active = hydrate(s); sid = s.id; view = s.messages.length ? "thread" : "home"; drawer = false;
    filesTab = "list"; previewTarget = null; slashOpen = false; tocOpen = false;
    if (view !== "thread") focusMode = false;
    U.write("currentChat", sid);
    if (push) address("#thread/" + encodeURIComponent(sid));
    render();
  }
  function fresh() {
    if (active.messages.length || active.refs.length || drafts.get(active.id)) save(active);
    active = empty(); sid = active.id; view = "home"; drawer = false; focusMode = false;
    filesTab = "list"; previewTarget = null; slashOpen = false; tocOpen = false;
    U.write("currentChat", null); address("#home"); render(); focusInput();
  }
  function route() {
    const h = location.hash.slice(1); drawer = false; slashOpen = false;
    if (h.startsWith("thread/")) {
      const id = decodeURIComponent(h.slice(7));
      const found = sessions.find(s => s.id === id);
      if (found) { select(found, false); return; }
    }
    if (h === "market" || h === "data" || h === "history") { focusMode = false; view = h; render(); return; }
    if (h === "chat") { const found = sessions.find(s => s.id === U.read("currentChat", null)); if (found) { select(found); return; } }
    active = empty(); sid = active.id; view = "home"; focusMode = false; filesTab = "list"; previewTarget = null;
    if (h && h !== "home") address("#home", true);
    render();
  }
  function openPage(p) { drawer = false; focusMode = false; slashOpen = false; view = p; address("#" + p); render(); }
  function focusInput() { requestAnimationFrame(() => app.querySelector("[data-input]")?.focus()); }
  function closeDialog() { if (settingsObserver) { settingsObserver.disconnect(); settingsObserver = null; } if (modal.open) modal.close(); modal.classList.remove("dialog-compact"); modalKind = ""; }
  function dialog(title, icon, body, init) {
    if (modal.open) modal.close(); modal.classList.remove("dialog-compact");
    modal.innerHTML = `<div class="dialog-head"><h2 id="desk-dlg">${ic(icon)} ${esc(title)}</h2><button type="button" class="desk-icon" aria-label="关闭" data-dismiss>${ic("close")}</button></div><div class="dialog-body">${body}</div>`;
    modal.setAttribute("aria-labelledby", "desk-dlg"); modal.showModal(); modal.querySelector("[data-dismiss]").onclick = closeDialog; init?.(modal);
  }
  function injectByokSearchSection(m) {
    if (modalKind !== "settings" || !m) return;
    const host = m.querySelector(".api-simple");
    if (!host || host.querySelector("[data-byok-search]")) return;
    const keys = readSearchKeys();
    const configuredCount = Object.keys(keys).length;
    const box = document.createElement("details");
    box.className = "byok-search-box";
    box.dataset.byokSearch = "1";
    if (byokSearchOpen) box.open = true;
    box.innerHTML = `
      <summary class="byok-search-summary">
        <span class="byok-sum-left">${ic("search", 13)}<span>联网搜索增强</span><small>可选 · 默认免密多源即用</small></span>
        <span class="byok-sum-right"><em class="byok-count-pill ${configuredCount ? "" : "is-idle"}">${configuredCount ? `已配 ${configuredCount} 项` : "免密模式"}</em></span>
      </summary>
      <div class="byok-search-body">
        <p class="byok-search-note">默认已内置多源免密财经检索（Bing/东财/巨潮/SEC/Nasdaq/中债等）；如需更高并发或专属搜索配额，可按需选填以下密钥。密钥仅保存在本机浏览器，留空时不发送。</p>
        <div class="byok-search-grid">
          ${BYOK_SEARCH_FIELDS.map(f => `<label class="api-field byok-field">
            <span>${esc(f.label)}</span>
            <input type="${byokShowKeys ? "text" : "password"}" data-byok-key="${esc(f.id)}" value="${esc(keys[f.id] || "")}" placeholder="${esc(f.placeholder)}" autocomplete="off" spellcheck="false">
          </label>`).join("")}
        </div>
        <div class="byok-search-actions">
          <button type="button" class="file-mini-btn subtle" data-byok-eye>${ic("eye", 12)} <span>${byokShowKeys ? "隐藏密钥" : "显示密钥"}</span></button>
          <button type="button" class="file-mini-btn subtle" data-byok-clear ${configuredCount ? "" : "disabled"}>${ic("close", 12)} 清空搜索密钥</button>
        </div>
      </div>
    `;
    const foot = host.querySelector(".api-foot");
    if (foot) host.insertBefore(box, foot);
    else host.appendChild(box);
    const updateBadge = cur => {
      const n = Object.keys(cur).length;
      const pill = box.querySelector(".byok-count-pill");
      if (pill) { pill.textContent = n ? `已配 ${n} 项` : "免密模式"; pill.classList.toggle("is-idle", n === 0); }
      const clr = box.querySelector("[data-byok-clear]");
      if (clr) clr.disabled = n === 0;
    };
    const saveFromDom = () => {
      const next = {};
      box.querySelectorAll("[data-byok-key]").forEach(inp => {
        const val = inp.value.trim();
        if (val) next[inp.dataset.byokKey] = val;
      });
      updateBadge(applySearchKeys(next));
    };
    box.ontoggle = () => { byokSearchOpen = box.open; };
    box.querySelectorAll("[data-byok-key]").forEach(inp => {
      inp.oninput = saveFromDom;
      inp.onchange = saveFromDom;
    });
    const eyeBtn = box.querySelector("[data-byok-eye]");
    if (eyeBtn) {
      eyeBtn.onclick = () => {
        byokShowKeys = !byokShowKeys;
        box.querySelectorAll("[data-byok-key]").forEach(inp => { inp.type = byokShowKeys ? "text" : "password"; });
        const sp = eyeBtn.querySelector("span");
        if (sp) sp.textContent = byokShowKeys ? "隐藏密钥" : "显示密钥";
      };
    }
    const clearBtn = box.querySelector("[data-byok-clear]");
    if (clearBtn) {
      clearBtn.onclick = () => {
        box.querySelectorAll("[data-byok-key]").forEach(inp => { inp.value = ""; });
        updateBadge(applySearchKeys({}));
        notify("已清空联网搜索密钥，恢复默认免密多源模式");
      };
    }
  }
  function settings() {
    if (settingsObserver) { settingsObserver.disconnect(); settingsObserver = null; }
    modalKind = "settings";
    FinModelSettings.open({ dialog, notify, closeDialog, render });
    injectByokSearchSection(modal);
    const body = modal.querySelector(".dialog-body");
    if (body && typeof MutationObserver === "function") {
      settingsObserver = new MutationObserver(() => {
        if (modalKind === "settings" && modal.open) injectByokSearchSection(modal);
      });
      settingsObserver.observe(body, { childList: true, subtree: true });
    }
  }
  const safeHref = value => { try { const u = new URL(value); return ["http:", "https:"].includes(u.protocol) ? esc(u.href) : ""; } catch { return ""; } };
  function messageText(m) { return m.text || m.answer?.text || ""; }
  function pending(s = active) { return jobs.get(s.id); }

  /* ---------- Workspace Artifacts & File Grouping ---------- */
  function sessionArtifacts(s = active) {
    const items = [];
    for (const r of s.refs || []) {
      const cat = catalog.get(r.entryId);
      const rows = r.rows ?? cat?.rowCount;
      const cols = r.cols ?? cat?.columns?.length;
      const text = Boolean(cat?.meta?.deskText);
      items.push({
        uid: "ref:" + r.handle, id: r.handle, entryId: r.entryId, name: r.name,
        kind: r.kind || (r.parents?.length ? "derived" : "raw"),
        stage: r.stage || "", role: r.role || (r.parents?.length ? "intermediate" : "raw"),
        parents: r.parents || [],
        provenance: r.provenance || "用户导入的原始资料",
        dims: rows != null ? (text ? rows.toLocaleString() + " 段" : rows.toLocaleString() + " 行" + (cols ? " × " + cols + " 列" : "")) : "",
        canTable: !text
      });
    }
    const fileNames = new Set();
    for (const f of s.files || []) {
      fileNames.add(f.name);
      const dims = f.sheetsCount
        ? `${f.sheetsCount} 个工作表 · ${(f.rowsCount || 0).toLocaleString()} 行 · ${String(f.format || "xlsx").toUpperCase()}`
        : `${(f.chars || 0).toLocaleString()} 字 · ${String(f.format || "md").toUpperCase()}`;
      items.push({
        uid: "file:" + f.id, id: f.id, storageId: f.storageId, name: f.name, format: f.format || "md",
        kind: "file", stage: f.stage || "03 交付文件与文稿", role: f.role || "primary",
        parents: f.parents || [], provenance: f.provenance || "对话生成的交付文件",
        dims, hasSheets: Boolean(f.sheetsCount)
      });
    }
    let docN = 0, recN = 0;
    (s.messages || []).forEach((m, i) => {
      if (m.document?.body && !fileNames.has(m.document.name)) {
        docN++;
        items.push({
          uid: "doc:" + i, id: "D" + docN, msgIndex: i, name: m.document.name, kind: "document", stage: "03 交付文件与文稿", role: "primary",
          parents: [], provenance: "对话生成的 Markdown 交付文稿", dims: m.document.body.length.toLocaleString() + " 字 · MD"
        });
      }
      if (m.recipes?.length) {
        recN++;
        items.push({
          uid: "rec:" + i, id: "R" + recN, msgIndex: i, name: `模型复核_${recN}.json`, kind: "recipe", stage: "03 交付文件与文稿", role: "artifact",
          parents: [], provenance: `包含 ${m.recipes.length} 组回归/规格复核参数`, dims: m.recipes.length + " 组规格 · JSON"
        });
      }
    });
    return items;
  }

  function buildFileGroups(s = active) {
    const all = sessionArtifacts(s);
    const byId = new Map(), byName = new Map();
    for (const it of all) { byId.set(it.id, it); byName.set(it.name, it); }
    const resolveItem = key => byId.get(key) || byName.get(key) || null;
    const placed = new Set(), groups = [];

    if (s.workspace?.groups?.length) {
      for (const g of s.workspace.groups) {
        const items = [];
        for (const gi of g.items || []) {
          const hit = resolveItem(gi.id);
          if (!hit || placed.has(hit.uid)) continue;
          placed.add(hit.uid);
          items.push({ ...hit, role: gi.role || hit.role, note: gi.note || hit.provenance, parentHint: gi.parent || "" });
        }
        if (items.length) groups.push({ title: g.title, description: g.description || "", collapsed: Boolean(g.collapsed), items });
      }
    }

    const leftovers = all.filter(it => !placed.has(it.uid));
    if (leftovers.length) {
      const stageOrder = ["00 原始输入", "01 数据合并", "02 清洗与变量构造", "03 交付文件与文稿", "03 统计、文稿与复核"];
      const stageDesc = {
        "00 原始输入": "导入当前对话的原始数据表与文本资料",
        "01 数据合并": "多表按键关联产生的合并表",
        "02 清洗与变量构造": "筛选、去重、缩尾与衍生变量构建后的样本表",
        "03 交付文件与文稿": "AI 生成的 Markdown、Word、Excel、HTML 报告与复核文件",
        "03 统计、文稿与复核": "聚合结果、交付文稿与可重跑模型复核文件"
      };
      const buckets = new Map();
      for (const it of leftovers) {
        let st = it.stage;
        if (!st) {
          if (it.kind === "raw") st = "00 原始输入";
          else if (it.kind === "join") st = "01 数据合并";
          else if (it.kind === "transform") st = "02 清洗与变量构造";
          else st = "03 交付文件与文稿";
        }
        if (!buckets.has(st)) buckets.set(st, []);
        buckets.get(st).push({ ...it, note: it.provenance });
      }
      const orderedKeys = [...stageOrder.filter(k => buckets.has(k)), ...[...buckets.keys()].filter(k => !stageOrder.includes(k))];
      for (const k of orderedKeys) {
        const list = buckets.get(k);
        const existing = groups.find(g => g.title === k);
        if (existing) existing.items.push(...list);
        else groups.push({ title: k, description: stageDesc[k] || "", collapsed: k === "01 数据合并" && all.length >= 6, items: list });
      }
    }
    return { all, groups };
  }

  function showFilesPane() {
    if (focusMode) return false;
    if (view !== "home" && view !== "thread") return false;
    if (filesPane === true) return true;
    if (filesPane === false) return false;
    const count = sessionArtifacts(active).length;
    return count > 0 && typeof window !== "undefined" && window.innerWidth > 1180;
  }

  /* ---------- Telemetry & Context Budget Pills ---------- */
  function telemetryLabel(snap = API.getUsageStats()) {
    const live = snap.live;
    if (live?.active) {
      const speed = live.tokPerSec > 0 ? live.tokPerSec.toFixed(1) + " tok/s" : "生成中…";
      return { live: true, text: speed + (live.completionTokens > 0 ? " · " + live.completionTokens + " tok" : ""), tip: `实时生成速率 ${speed} · 首字延迟 ${live.ttftMs}ms` };
    }
    if (snap.lastTokPerSec > 0) {
      return { live: false, text: snap.lastTokPerSec.toFixed(1) + " tok/s", tip: `最近 ${snap.lastTokPerSec.toFixed(1)} tok/s · 峰值 ${snap.peakTokPerSec.toFixed(1)} tok/s · 累计 ${API.formatTokens(snap.totalTokens)} tok` };
    }
    const st = API.getStatus();
    return { live: false, text: st.enabled ? "— tok/s" : "本地模式", tip: st.enabled ? "尚无速率记录，发送任务后实时显示 tok/s" : "连接模型后实时显示生成速率（tok/s）" };
  }
  function tokPillHtml() {
    const t = telemetryLabel();
    return `<button type="button" class="tok-pill ${t.live ? "is-live" : ""}" data-act="telemetry" data-tok-pill title="${esc(t.tip)}"><i class="tok-dot"></i><span>${esc(t.text)}</span></button>`;
  }

  function normalizeUsageTelemetry(raw, fallbackCompactions = 0) {
    if (!raw || typeof raw !== "object") return null;
    const promptTokens = Math.max(0, Number(raw.promptTokens ?? raw.prompt_tokens ?? raw.inputTokens ?? raw.totalPromptTokens ?? 0) || 0);
    const cachedTokens = Math.max(0, Number(raw.cachedTokens ?? raw.cachedPromptTokens ?? raw.prompt_cache_hit_tokens ?? raw.cacheReadTokens ?? raw.cache_read_input_tokens ?? raw.prompt_tokens_details?.cached_tokens ?? 0) || 0);
    const completionTokens = Math.max(0, Number(raw.completionTokens ?? raw.completion_tokens ?? raw.outputTokens ?? 0) || 0);
    const totalTokens = Math.max(0, Number(raw.totalTokens ?? raw.total_tokens ?? (promptTokens + completionTokens)) || 0);
    const compactions = Math.max(0, Number(raw.compactions ?? raw.compactionCount ?? fallbackCompactions ?? 0) || 0);
    const boundedCached = promptTokens > 0 ? Math.min(promptTokens, cachedTokens) : cachedTokens;
    const rawRate = raw.cacheHitRate != null
      ? Number(raw.cacheHitRate)
      : (raw.cacheHitPct != null ? Number(raw.cacheHitPct) / 100 : (promptTokens > 0 ? boundedCached / promptTokens : 0));
    const hitRate = Number.isFinite(rawRate) ? Math.max(0, Math.min(1, rawRate)) : 0;
    const savedTokens = Math.max(0, Number(raw.savedTokens ?? boundedCached) || 0);
    if (promptTokens <= 0 && boundedCached <= 0 && completionTokens <= 0 && compactions <= 0) return null;
    return { promptTokens, cachedTokens: boundedCached, completionTokens, totalTokens, hitRate, savedTokens, compactions };
  }

  function currentUsageTelemetry(s = active) {
    const job = jobs.get(s.id);
    if (job?.usage) return job.usage;
    const lastMsg = [...(s.messages || [])].reverse().find(m => m?.role === "assistant" && m?.usage);
    if (lastMsg?.usage) {
      const norm = normalizeUsageTelemetry(lastMsg.usage);
      if (norm && (norm.promptTokens > 0 || norm.cachedTokens > 0)) return norm;
    }
    const snap = API.getUsageStats?.();
    if (snap) {
      const snapPrompt = Number(snap.promptTokens ?? snap.totalPromptTokens ?? snap.live?.promptTokens ?? 0) || 0;
      const snapCached = Number(snap.cachedPromptTokens ?? snap.cachedTokens ?? snap.live?.cachedPromptTokens ?? snap.live?.cachedTokens ?? 0) || 0;
      if (snapPrompt > 0 || snapCached > 0) {
        return normalizeUsageTelemetry({ promptTokens: snapPrompt, cachedTokens: snapCached, completionTokens: snap.completionTokens || 0, totalTokens: snap.totalTokens || 0 });
      }
    }
    return lastRunUsage;
  }

  function cachePillHtml(rawUsage) {
    const u = normalizeUsageTelemetry(rawUsage);
    if (!u || (u.promptTokens <= 0 && u.cachedTokens <= 0)) return "";
    const pct = Math.round(u.hitRate * 100);
    const fmt = n => (API.formatTokens ? API.formatTokens(n) : String(n));
    const tone = pct >= 60 ? "is-high-hit" : pct > 0 ? "is-mid-hit" : "is-cold";
    const tip = [
      `KV 缓存命中率 ${pct}%`,
      `命中缓存 ${fmt(u.cachedTokens)} / 总输入 ${fmt(u.promptTokens)} tok`,
      u.savedTokens > 0 ? `约节省 ${fmt(u.savedTokens)} 输入 tok` : "",
      u.compactions > 0 ? `纪元压缩 ${u.compactions} 次` : ""
    ].filter(Boolean).join(" · ");
    return `<span class="cache-pill ${tone}" data-cache-meter title="${esc(tip)}">${ic("sparkle", 11)}<span>缓存 ${pct}%</span></span>`;
  }

  function updateCacheMeter(rawUsage) {
    const slot = app.querySelector("[data-cache-slot]");
    if (!slot) return;
    const u = rawUsage ? normalizeUsageTelemetry(rawUsage) : currentUsageTelemetry();
    slot.innerHTML = cachePillHtml(u);
  }

  function currentContextStats(s = active) {
    const job = jobs.get(s.id);
    if (job?.ctxStats) return job.ctxStats;
    try {
      const tbls = new Map();
      for (const r of s.refs || []) {
        if (!r?.handle) continue;
        const e = catalog.get(r.entryId);
        tbls.set(r.handle, e || { name: r.name, rowCount: r.rows || 0, columns: [], meta: {} });
      }
      const msgs = [...(s.messages || [])];
      const draft = drafts.get(s.id);
      if (draft && draft.trim()) msgs.push({ role: "user", text: draft });
      const filesMap = new Map((s.files || []).filter(f => f && f.id).map(f => [f.id, { meta: f }]));
      return FinDeskAgent.estimateContext({ messages: msgs, tables: tbls, files: filesMap, contextWindow: API.getStatus().contextWindow, api: API });
    } catch (err) {
      console.error("[Findex] estimateContext fallback:", err);
      const p = API.getContextPreset?.(API.getStatus().contextWindow) || { id: "128k", label: "128K", tokens: 131072, promptBudget: 106000, maxOutputTokens: 16384 };
      return { usedTokens: 0, limitTokens: p.tokens, promptBudget: p.promptBudget, maxOutputTokens: p.maxOutputTokens, pct: 0, presetId: p.id, label: p.label, breakdown: { system: 0, workspace: 0, history: 0, events: 0 } };
    }
  }
  function ctxPillHtml() {
    const c = currentContextStats();
    const tone = c.pct >= 90 ? "is-high" : c.pct >= 70 ? "is-warn" : "";
    const tip = `上下文窗口 ${c.label} · 已占约 ${API.formatTokens(c.usedTokens)} / ${API.formatTokens(c.limitTokens)} tok (${c.pct}%) · 点击切换窗口长度`;
    return `<button type="button" class="ctx-pill ${tone}" data-act="context" data-ctx-pill title="${esc(tip)}">${A.ctxRing(c.pct)}<span>${esc(c.label)}</span><small>${esc(Math.round(c.pct))}%</small></button>`;
  }
  function updateContextPill(stats) {
    const pill = app.querySelector("[data-ctx-pill]");
    if (!pill) return;
    const c = stats || currentContextStats();
    const tone = c.pct >= 90 ? "is-high" : c.pct >= 70 ? "is-warn" : "";
    pill.className = `ctx-pill ${tone}`.trim();
    pill.title = `上下文窗口 ${c.label} · 已占约 ${API.formatTokens(c.usedTokens)} / ${API.formatTokens(c.limitTokens)} tok (${c.pct}%) · 点击切换窗口长度`;
    pill.innerHTML = `${A.ctxRing(c.pct)}<span>${esc(c.label)}</span><small>${esc(Math.round(c.pct))}%</small>`;
  }

  function openContextModal() {
    modalKind = "context";
    const renderModal = m => {
      const c = currentContextStats();
      const b = c.breakdown || { system: 0, workspace: 0, history: 0, events: 0 };
      const pctOf = v => Math.max(0, Math.min(100, (v / c.limitTokens) * 100)).toFixed(2);
      const activeWin = API.getStatus().contextWindow;
      m.querySelector(".dialog-body").innerHTML = `
        <div class="ctx-summary-card">
          <div class="ctx-summary-head">
            <div><strong>${API.formatTokens(c.usedTokens)}</strong> <small>/ ${API.formatTokens(c.limitTokens)} tokens（${c.pct}%）</small></div>
            <span class="provenance-badge">单次输出上限 ${API.formatTokens(c.maxOutputTokens)}</span>
          </div>
          <div class="ctx-meter" aria-label="上下文占用分布">
            <i class="seg-sys" style="width:${pctOf(b.system)}%" title="系统指令与工具：${API.formatTokens(b.system)}"></i>
            <i class="seg-ws" style="width:${pctOf(b.workspace)}%" title="工作台表结构与账本：${API.formatTokens(b.workspace)}"></i>
            <i class="seg-hist" style="width:${pctOf(b.history)}%" title="对话历史：${API.formatTokens(b.history)}"></i>
            <i class="seg-ev" style="width:${pctOf(b.events)}%" title="本轮工具观测：${API.formatTokens(b.events)}"></i>
          </div>
          <div class="ctx-legend">
            <span><i class="seg-sys"></i>系统 ${API.formatTokens(b.system)}</span>
            <span><i class="seg-ws"></i>工作台 ${API.formatTokens(b.workspace)}</span>
            <span><i class="seg-hist"></i>历史 ${API.formatTokens(b.history)}</span>
            ${b.events ? `<span><i class="seg-ev"></i>工具观测 ${API.formatTokens(b.events)}</span>` : ""}
            <span class="ctx-free">可用约 ${API.formatTokens(Math.max(0, c.promptBudget - c.usedTokens))}</span>
          </div>
        </div>
        <div class="ctx-picker-title">选择上下文窗口长度</div>
        <div class="ctx-preset-grid">
          ${API.CONTEXT_PRESETS.map(p => `<button type="button" class="ctx-preset-card ${activeWin === p.id ? "is-active" : ""}" data-set-ctx="${esc(p.id)}">
            <div class="ctx-preset-top"><strong>${esc(p.title)}</strong><span>${API.formatTokens(p.promptBudget)} 输入预算</span></div>
            <small>${esc(p.desc)}</small>
            <div class="ctx-preset-meta">保留最近 ${Math.round(p.historyMessages / 2)} 轮历史 · 输出上限 ${API.formatTokens(p.maxOutputTokens)}</div>
          </button>`).join("")}
        </div>
        <p class="share-note" style="padding:0">原始数据行留在浏览器分块存储，不占用上下文；超预算时系统按「历史轮次 → 非原题旧观测 → 文本节选」分层折叠，优先保留核心账本与文档原题约束。</p>
      `;
      m.querySelectorAll("[data-set-ctx]").forEach(btn => {
        btn.onclick = () => {
          const p = API.setContextWindow(btn.dataset.setCtx);
          updateContextPill(); renderModal(m); notify("上下文窗口已切换为 " + p.title);
        };
      });
    };
    dialog("上下文窗口", "layers", "", m => { m.classList.add("dialog-compact"); renderModal(m); });
  }

  function updateTelemetry(snap) {
    const pill = app.querySelector("[data-tok-pill]");
    if (pill) {
      const t = telemetryLabel(snap);
      pill.classList.toggle("is-live", t.live);
      pill.title = t.tip;
      const span = pill.querySelector("span");
      if (span) span.textContent = t.text;
    }
    const job = pending();
    if (job && snap?.live?.active) {
      const meta = app.querySelector("[data-live-meta]");
      if (meta) {
        const spd = snap.live.tokPerSec > 0 ? snap.live.tokPerSec.toFixed(1) + " tok/s" : "响应中";
        const tok = snap.live.completionTokens > 0 ? " · " + snap.live.completionTokens + " tok" : "";
        meta.textContent = `${job.trace.length ? `已完成 ${job.trace.length} 步 · ` : ""}${spd}${tok}`;
      }
    }
    if (snap && (Number(snap.cachedPromptTokens || snap.cachedTokens || snap.live?.cachedPromptTokens || 0) > 0 || Number(snap.promptTokens || snap.totalPromptTokens || 0) > 0)) {
      updateCacheMeter();
    }
  }

  function openTelemetryModal() {
    modalKind = "telemetry";
    const s = API.getUsageStats();
    const speeds = s.recent.slice(0, 18).reverse().map(r => r.tokPerSec || 0);
    const spark = speeds.length >= 2 ? U.plotSparkline(speeds, 320, 64, "var(--desk-pine, #1B4332)") : '<p class="empty-files">发送模型任务后将在此绘制近 18 次速率曲线。</p>';
    const rows = s.recent.slice(0, 12).map(r => `<tr><td>${esc(r.model || "—")}</td><td class="num">${r.tokPerSec ? r.tokPerSec.toFixed(1) : "—"}</td><td class="num">${r.ttftMs || "—"} ms</td><td class="num">${API.formatTokens(r.promptTokens)} / ${API.formatTokens(r.completionTokens)}</td><td>${r.exact ? "精确" : "估算"}</td></tr>`).join("");
    dialog("Token 速率与用量", "bolt", `
      <div class="telemetry-grid">
        <div class="telemetry-kpi"><small>最近速率</small><strong>${s.lastTokPerSec ? s.lastTokPerSec.toFixed(1) + " tok/s" : "—"}</strong></div>
        <div class="telemetry-kpi"><small>峰值 / 均值</small><strong>${s.peakTokPerSec ? s.peakTokPerSec.toFixed(1) + " / " + s.avgTokPerSec.toFixed(1) : "—"}</strong></div>
        <div class="telemetry-kpi"><small>最近首字延迟</small><strong>${s.lastTtftMs ? s.lastTtftMs + " ms" : "—"}</strong></div>
        <div class="telemetry-kpi"><small>累计用量</small><strong>${API.formatTokens(s.totalTokens)} tok</strong></div>
      </div>
      <div style="margin-bottom:12px"><small style="color:var(--desk-dim)">近 18 次请求生成速率（tok/s）</small><div style="margin-top:6px">${spark}</div></div>
      ${rows ? `<div class="table-scroll"><table class="results dense"><thead><tr><th>模型</th><th class="num">tok/s</th><th class="num">TTFT</th><th class="num">输入 / 输出</th><th>口径</th></tr></thead><tbody>${rows}</tbody></table></div>` : ""}
      <div style="display:flex;justify-content:flex-end;margin-top:12px"><button type="button" class="file-mini-btn subtle" data-act="reset-telemetry">清空统计</button></div>
    `);
  }

  /* ---------- Collapsible 56px Icon Rail & Floating Corner HUD ---------- */
  function fontPresetButton() {
    const F = globalThis.FinDeskFonts;
    if (!F?.presets || !F?.getPreset) return "";
    const id = F.getPreset();
    const cur = F.getPresetInfo ? F.getPresetInfo(id) : F.presets.find(p => p.id === id) || F.presets[0];
    if (!cur) return "";
    const tip = `排版字体：${cur.name}（${cur.desc || cur.en || ""}）· 点击切换`;
    const short = FONT_SHORT[cur.id] || cur.name.slice(0, 2);
    return `<button type="button" class="rail-btn font-preset-btn" data-act="font-preset" data-font-btn data-tip="${esc("排版 · " + cur.name)}" title="${esc(tip)}" aria-label="${esc(tip)}">${ic("type", 16)}<span class="rail-label">${esc(short)}</span></button>`;
  }

  function modelButton() {
    const st = API.getStatus();
    const isOfflineFile = typeof location !== "undefined" && location.protocol === "file:" && !st.proxy;
    const label = st.enabled ? st.label : (isOfflineFile ? "离线计量模式" : "本地模式");
    const tip = isOfflineFile
      ? "纯离线单文件模式：内置 78 项确定性金融计量算子与教学数据集已就绪；配置浏览器端 API Key 即可推理，跨源实时财经网关可运行 npm start 开启"
      : "模型与 API 设置";
    return `<button type="button" class="hud-pill model-choice" data-act="settings" title="${esc(tip)}"><i class="state-lamp ${st.enabled ? "is-on" : ""}"></i><span>${esc(label)}</span>${ic("down", 12)}</button>`;
  }

  function filesToggleButton() {
    const n = sessionArtifacts(active).length;
    const open = showFilesPane();
    return `<button type="button" class="hud-pill files-toggle ${open ? "is-active" : ""}" data-act="toggle-files" aria-pressed="${open}" title="工作区文件与分屏预览">${ic("panelRight", 15)}<span>文件</span>${n ? `<b>${n}</b>` : ""}</button>`;
  }

  function recentListHtml() {
    return sessions.filter(s => s.messages?.length).slice(0, 9).map(s =>
      `<button type="button" class="recent-item ${s === active && view === "thread" ? "selected" : ""}" data-thread="${esc(s.id)}" title="${esc(s.title || "未命名对话")}">${ic("chat", 14)}<span>${esc(s.title || "未命名对话")}</span></button>`
    ).join("");
  }

  function railNavBtn(act, iconName, label, tip) {
    return `<button type="button" data-act="${act}" class="rail-btn side-link ${view === act ? "selected" : ""}" data-tip="${esc(tip || label)}" title="${esc(tip || label)}" aria-label="${esc(label)}">${ic(iconName, 17)}<span class="rail-label">${esc(label)}</span></button>`;
  }

  function hudTitle() {
    if (view === "thread") return active.title || "研究对话";
    if (view === "market") return "行情终端";
    if (view === "data") return "资料金库";
    if (view === "history") return "对话时间轴";
    return "";
  }

  function shell() {
    const dark = document.documentElement.dataset.theme === "dark";
    const threads = recentListHtml();
    const rightOpen = showFilesPane();
    const isPreview = rightOpen && filesTab === "preview" && Boolean(previewTarget);
    const titleTxt = hudTitle();
    const layoutCls = [
      "desk-layout",
      "desk-shell",
      railExpanded ? "rail-expanded" : "rail-collapsed",
      drawer ? "drawer-open" : "",
      rightOpen ? "has-files-pane" : "",
      isPreview ? "has-preview-pane" : "",
      focusMode ? "is-focus" : ""
    ].filter(Boolean).join(" ");

    return `<div class="${layoutCls}">
      <button class="nav-scrim" data-act="menu" tabindex="-1" aria-label="关闭侧栏"></button>
      ${rightOpen ? '<button class="files-scrim" data-act="close-files" tabindex="-1" aria-label="关闭文件栏"></button>' : ""}
      <aside class="desk-rail desk-side" aria-label="工作台导航">
        <div class="rail-top">
          <button type="button" class="brand-lock" data-act="home" data-tip="Findex 首页" title="Findex 首页" aria-label="Findex 首页">${A.bird(true)}<span class="rail-label">Findex</span></button>
        </div>
        <button type="button" class="rail-new new-thread" data-act="new" data-tip="开启新对话" title="开启新对话" aria-label="开启新对话">${ic("new", 17)}<span class="rail-label">新对话</span><kbd class="rail-label">＋</kbd></button>
        <nav class="rail-nav">
          ${railNavBtn("market", "market", "行情终端", "实时行情与 K 线研判")}
          ${railNavBtn("data", "library", "资料金库", "数据表结构与样本快览")}
          ${railNavBtn("history", "clock", "对话时间轴", "按时间线回顾研究记录")}
          ${railNavBtn("methods", "book", "工作方法", "AERS 计量与金融方法库")}
        </nav>
        <section class="recent-block">
          <div class="side-caption"><span>近期研究</span><button type="button" data-act="history" aria-label="全部时间轴" title="全部时间轴">${ic("chevronRight", 14)}</button></div>
          <div class="recent-scroll">${threads || '<p class="empty-recent">尚无对话记录</p>'}</div>
        </section>
        <div class="rail-foot side-foot">
          ${fontPresetButton()}
          <button type="button" class="rail-btn" data-act="theme" data-tip="${dark ? "切换浅色画纸" : "切换深邃黑檀"}" title="切换外观" aria-label="切换外观">${ic(dark ? "sun" : "moon", 17)}<span class="rail-label">${dark ? "浅色画纸" : "黑檀深色"}</span></button>
          ${railNavBtn("settings", "settings", "模型设置", "API 密钥与模型配置")}
        </div>
      </aside>
      <main class="desk-main">
        <header class="desk-hud desk-top">
          <div class="hud-left">
            <button type="button" class="hud-icon mobile-menu" data-act="menu" aria-label="打开导航" aria-expanded="${drawer}">${ic("menu", 17)}</button>
            <button type="button" class="hud-icon rail-toggle" data-act="toggle-rail" aria-pressed="${railExpanded}" title="${railExpanded ? "收起为极简图标栏 (Ctrl+B)" : "展开侧边栏与近期研究 (Ctrl+B)"}" aria-label="展开或收起侧边栏">${ic(railExpanded ? "railLeft" : "railRight", 16)}</button>
            ${titleTxt ? `<span class="hud-crumb crumb-now" title="${esc(titleTxt)}">${esc(titleTxt)}</span>` : ""}
          </div>
          <div class="hud-right desk-top-right">
            <button type="button" class="hud-pill hud-cmdk" data-act="cmdk" title="全局命令面板 (Ctrl+K)" aria-label="全局命令面板">${ic("search", 13)}<span>命令</span><kbd>⌘K</kbd></button>
            ${view === "thread" ? `<button type="button" class="hud-pill hud-focus ${focusMode ? "is-active" : ""}" data-act="toggle-focus" aria-pressed="${focusMode}" title="专注阅读模式 (Ctrl+Shift+F)">${ic("focus", 14)}<span>${focusMode ? "退出专注" : "专注"}</span></button>` : ""}
            <span data-files-toggle-slot>${(view === "thread" || (view === "home" && sessionArtifacts(active).length > 0)) ? filesToggleButton() : ""}</span>
            <div data-model>${modelButton()}</div>
          </div>
        </header>
        ${focusMode ? `<button type="button" class="focus-exit-pill" data-act="toggle-focus" title="按 Esc 退出专注阅读">${ic("collapse", 14)}<span>退出专注阅读</span><kbd>Esc</kbd></button>` : ""}
        <div id="desk-view"></div>
      </main>
      ${rightOpen ? filesPaneHtml() : ""}
    </div>`;
  }

  /* ---------- Right Workspace Files Pane + Side-by-Side Split Preview ---------- */
  function renderFileCard(item, isChild) {
    const roleLabel = item.role === "primary" ? "最终交付" : item.role === "raw" ? "原始" : item.role === "artifact" ? "交付物" : "过程表";
    const parentsTxt = item.parents?.length ? `来自 ${item.parents.join(" + ")}` : "";
    const actions = [];
    if (item.entryId) {
      actions.push(`<button type="button" class="file-mini-btn" data-preview-ref="${esc(item.entryId)}">${ic("split", 12)} 分屏预览</button>`);
      if (item.canTable) {
        actions.push(`<button type="button" class="file-mini-btn" data-csv="${esc(item.entryId)}">${ic("download", 12)} CSV</button>`);
        actions.push(`<button type="button" class="file-mini-btn" data-xlsx="${esc(item.entryId)}">${ic("download", 12)} Excel</button>`);
        actions.push(`<button type="button" class="file-mini-btn" data-dta="${esc(item.entryId)}">${ic("download", 12)} DTA</button>`);
      }
      actions.push(`<button type="button" class="file-mini-btn subtle" data-unref="${esc(item.id)}" title="从当前对话上下文移除">移除</button>`);
    } else if (item.kind === "file") {
      actions.push(`<button type="button" class="file-mini-btn is-accent" data-preview-file="${esc(item.id)}">${ic("split", 12)} 预览</button>`);
      const fmt = String(item.format || "md").toLowerCase();
      if (["md", "docx", "html", "txt"].includes(fmt)) {
        actions.push(`<button type="button" class="file-mini-btn" data-dl-file="${esc(item.id)}" data-dl-fmt="${esc(fmt)}">${ic("download", 12)} ${esc(fmt.toUpperCase())}</button>`);
        if (fmt !== "docx") actions.push(`<button type="button" class="file-mini-btn" data-dl-file="${esc(item.id)}" data-dl-fmt="docx">${ic("download", 12)} Word</button>`);
        if (fmt !== "md") actions.push(`<button type="button" class="file-mini-btn" data-dl-file="${esc(item.id)}" data-dl-fmt="md">${ic("download", 12)} MD</button>`);
        if (fmt !== "html") actions.push(`<button type="button" class="file-mini-btn" data-dl-file="${esc(item.id)}" data-dl-fmt="html">${ic("download", 12)} 打印版</button>`);
      } else if (["tex", "do", "r", "py"].includes(fmt)) {
        const extLabel = fmt === "r" ? ".R" : "." + fmt;
        actions.push(`<button type="button" class="file-mini-btn" data-dl-file="${esc(item.id)}" data-dl-fmt="${esc(fmt)}">${ic("download", 12)} 下载 ${esc(extLabel)}</button>`);
      } else {
        actions.push(`<button type="button" class="file-mini-btn" data-dl-file="${esc(item.id)}" data-dl-fmt="${esc(fmt)}">${ic("download", 12)} ${esc(fmt.toUpperCase())}</button>`);
        if (item.hasSheets && fmt !== "xlsx") actions.push(`<button type="button" class="file-mini-btn" data-dl-file="${esc(item.id)}" data-dl-fmt="xlsx">${ic("download", 12)} Excel</button>`);
        if (item.hasSheets && fmt !== "csv") actions.push(`<button type="button" class="file-mini-btn" data-dl-file="${esc(item.id)}" data-dl-fmt="csv">${ic("download", 12)} CSV</button>`);
      }
      actions.push(`<button type="button" class="file-mini-btn subtle" data-rm-file="${esc(item.id)}" title="从文件栏移除">移除</button>`);
    } else if (item.kind === "document") {
      actions.push(`<button type="button" class="file-mini-btn is-accent" data-preview-doc="${item.msgIndex}">${ic("split", 12)} 预览</button>`);
      actions.push(`<button type="button" class="file-mini-btn" data-doc="${item.msgIndex}">${ic("download", 12)} MD</button>`);
      actions.push(`<button type="button" class="file-mini-btn" data-doc-docx="${item.msgIndex}">${ic("download", 12)} Word</button>`);
    } else if (item.kind === "recipe") {
      actions.push(`<button type="button" class="file-mini-btn" data-recipe="${item.msgIndex}">${ic("download", 12)} 复核 JSON</button>`);
    }
    const activePrev = previewTarget && previewTarget.id === item.id;
    return `<div class="file-card ${isChild ? "is-child" : ""} ${activePrev ? "is-previewing" : ""}">
      <div class="file-card-top">
        <span class="handle-tag">${esc(item.id)}</span>
        <span class="file-card-name" title="${esc(item.name)}">${esc(item.name)}</span>
        <span class="role-tag ${esc(item.role)}">${esc(roleLabel)}</span>
      </div>
      ${item.dims ? `<div class="file-card-dims">${esc(item.dims)}</div>` : ""}
      <div class="file-card-lineage">${parentsTxt ? `<strong>↳ ${esc(parentsTxt)}</strong> · ` : ""}${esc(item.note || item.provenance || "")}</div>
      ${actions.length ? `<div class="file-card-actions">${actions.join("")}</div>` : ""}
    </div>`;
  }

  function renderSessionFileGroups(all, groups) {
    const q = filesQuery.trim().toLowerCase();
    const filterItem = it => {
      if (filesRole !== "all") {
        if (filesRole === "primary" && it.role !== "primary") return false;
        if (filesRole === "intermediate" && it.role !== "intermediate") return false;
        if (filesRole === "raw" && it.role !== "raw") return false;
        if (filesRole === "artifact" && !["artifact", "document", "recipe", "file"].includes(it.kind) && it.role !== "artifact") return false;
      }
      if (q && ![it.id, it.name, it.note, it.provenance].some(v => String(v || "").toLowerCase().includes(q))) return false;
      return true;
    };
    return groups.map(g => {
      const visible = g.items.filter(filterItem);
      if (!visible.length) return "";
      const groupIds = new Set(visible.map(v => v.id));
      const openAttr = (!g.collapsed || q || filesRole !== "all") ? "open" : "";
      return `<details class="file-stage" ${openAttr}>
        <summary><span class="stage-meta">${ic("folder", 14)}<span>${esc(g.title)}</span></span><span class="stage-count">${visible.length}</span></summary>
        ${g.description ? `<p class="stage-desc">${esc(g.description)}</p>` : ""}
        <div class="stage-list">${visible.map(it => renderFileCard(it, Boolean((it.parentHint && groupIds.has(it.parentHint)) || (it.parents?.some(p => groupIds.has(p)))))).join("")}</div>
      </details>`;
    }).filter(Boolean).join("") || '<p class="empty-files">没有匹配当前筛选条件的文件。</p>';
  }

  function renderSessionFilesBody() {
    if (filesTab === "preview" && previewTarget) {
      return `<div class="split-preview-wrap">
        <div class="split-preview-bar">
          <div class="split-preview-meta">
            <span class="handle-tag">${esc(previewTarget.id)}</span>
            <strong title="${esc(previewTarget.name)}">${esc(previewTarget.name)}</strong>
          </div>
          ${previewTarget.metaLine ? `<small>${esc(previewTarget.metaLine)}</small>` : ""}
          ${previewTarget.actionsHtml ? `<div class="split-preview-actions">${previewTarget.actionsHtml}</div>` : ""}
        </div>
        <div class="split-preview-body" data-split-preview-body>${previewTarget.bodyHtml}</div>
      </div>`;
    }
    const { all, groups } = buildFileGroups(active);
    if (!all.length) {
      return `<div class="empty-scene-wrap is-compact">${A.emptyScene ? A.emptyScene("files") : ""}<strong>工作区尚未关联文件</strong><p>可通过下方「添加资料」导入数据表或文本，或直接拖拽文件到窗口中，过程表与交付文稿都将自动分级归档于此。</p></div>`;
    }
    const rawN = all.filter(x => x.role === "raw").length;
    const derivedN = all.length - rawN;
    const aiOrganized = Boolean(active.workspace?.summary || active.workspace?.groups?.length);
    const summaryText = active.workspace?.summary || `当前对话共管理 ${all.length} 份文件（${rawN} 份原始输入，${derivedN} 份过程与交付产物）。点击任意文件「预览」即可在右侧分屏查阅。`;
    return `
      <div class="provenance-card">
        <div class="provenance-card-head"><span>文件来源与流转</span><span class="provenance-badge">${aiOrganized ? "AI 分级整理" : "自动血缘追踪"}</span></div>
        <div>${esc(summaryText)}</div>
      </div>
      ${all.length >= 4 ? `<div class="files-filter-bar">
        <input type="search" data-files-search value="${esc(filesQuery)}" placeholder="筛选文件名、句柄或来源…">
        <div class="files-filter-pills">${[["all", "全部"], ["primary", "最终交付"], ["intermediate", "过程表"], ["raw", "原始"], ["artifact", "文稿"]].map(([k, lb]) => `<button type="button" data-files-role="${k}" aria-pressed="${filesRole === k}">${lb}</button>`).join("")}</div>
      </div>` : ""}
      <div data-files-list style="display:flex;flex-direction:column;gap:10px">${renderSessionFileGroups(all, groups)}</div>
    `;
  }

  function filesPaneHtml() {
    const count = sessionArtifacts(active).length;
    const isPreview = filesTab === "preview" && Boolean(previewTarget);
    return `<aside class="desk-files-pane files-pane ${isPreview ? "is-preview" : ""}" data-files-pane aria-label="工作区文件">
      <div class="files-pane-head">
        ${previewTarget
          ? `<div class="files-pane-tabs" role="tablist">
              <button type="button" role="tab" aria-selected="${!isPreview}" data-files-tab="list">${ic("folder", 14)}<span>文件目录</span>${count ? `<b class="stage-count">${count}</b>` : ""}</button>
              <button type="button" role="tab" aria-selected="${isPreview}" data-files-tab="preview">${ic("split", 14)}<span>分屏预览</span></button>
            </div>`
          : `<h2>${ic("folder", 16)} 工作区文件${count ? ` <span class="stage-count" data-files-count>${count}</span>` : ""}</h2>`}
        <button type="button" class="desk-icon" data-act="close-files" aria-label="收起右侧工作区">${ic("close", 15)}</button>
      </div>
      <div class="files-pane-body" data-files-body>${renderSessionFilesBody()}</div>
    </aside>`;
  }

  function updateFilesPane() {
    const toggle = app.querySelector("[data-files-toggle-slot]");
    if (toggle) toggle.innerHTML = (view === "thread" || (view === "home" && sessionArtifacts(active).length > 0)) ? filesToggleButton() : "";
    const summarySlot = app.querySelector("[data-compose-files-slot]");
    if (summarySlot) summarySlot.innerHTML = composeFilesSummary();
    const pane = app.querySelector("[data-files-pane]");
    if (pane) {
      const shellEl = app.querySelector(".desk-shell");
      const isPrev = filesTab === "preview" && Boolean(previewTarget);
      pane.classList.toggle("is-preview", isPrev);
      if (shellEl) shellEl.classList.toggle("has-preview-pane", isPrev);
      const count = sessionArtifacts(active).length;
      const head = pane.querySelector(".files-pane-head");
      if (head) {
        head.innerHTML = `${previewTarget
          ? `<div class="files-pane-tabs" role="tablist">
              <button type="button" role="tab" aria-selected="${!isPrev}" data-files-tab="list">${ic("folder", 14)}<span>文件目录</span>${count ? `<b class="stage-count">${count}</b>` : ""}</button>
              <button type="button" role="tab" aria-selected="${isPrev}" data-files-tab="preview">${ic("split", 14)}<span>分屏预览</span></button>
            </div>`
          : `<h2>${ic("folder", 16)} 工作区文件${count ? ` <span class="stage-count" data-files-count>${count}</span>` : ""}</h2>`}
          <button type="button" class="desk-icon" data-act="close-files" aria-label="收起右侧工作区">${ic("close", 15)}</button>`;
      }
      const body = pane.querySelector("[data-files-body]");
      if (body) {
        body.innerHTML = renderSessionFilesBody();
        if (isPrev) {
          const prevEl = body.querySelector("[data-split-preview-body]");
          if (prevEl && ST()?.enhanceAnswerEl) ST().enhanceAnswerEl(prevEl, { notify });
        }
      }
    } else if (showFilesPane()) {
      render();
    }
  }

  /* ---------- Floating Composer + `/` Slash-Workflow Popover ---------- */
  function composeFilesSummary() {
    const all = sessionArtifacts(active);
    if (!all.length) return "";
    const rawN = all.filter(x => x.role === "raw").length;
    const outN = all.length - rawN;
    const label = all.length === 1 ? all[0].name : outN ? `${rawN} 原始 · ${outN} 产物` : `已选 ${all.length} 份资料`;
    const names = all.slice(0, 8).map(x => `${x.id} ${x.name}`).join("\n");
    return `<button type="button" class="compose-summary" data-act="open-files" title="${esc(names)}">${ic("folder", 13)}<span>${esc(label)}</span></button>`;
  }

  const FALLBACK_SLASH_CATS = [
    { id: "all", label: "全部" },
    { id: "research", label: "科研计量" },
    { id: "corpfin", label: "公司金融" },
    { id: "markets", label: "投研风控" },
  ];

  function getSlashCategories() {
    const c = ST()?.SLASH_CATEGORIES;
    return Array.isArray(c) && c.length ? c : FALLBACK_SLASH_CATS;
  }

  function filteredTemplates() {
    const all = getTemplates();
    const q = slashQuery.trim().toLowerCase();
    if (q) {
      return all.filter(t => [t.cmd, t.title, t.tag, t.id, t.desc, t.keywords].some(v => String(v || "").toLowerCase().includes(q)));
    }
    if (slashCat && slashCat !== "all") {
      return all.filter(t => t.cat === slashCat);
    }
    return all;
  }

  function slashPopoverHtml() {
    if (!slashOpen) return "";
    const all = getTemplates();
    const list = filteredTemplates();
    const cats = getSlashCategories();
    const hasQuery = Boolean(slashQuery.trim());
    const idx = Math.max(0, Math.min(slashIndex, list.length - 1));
    const catCount = id => id === "all" ? all.length : all.filter(t => t.cat === id).length;
    const catBarHtml = `<div class="slash-cat-pills" role="tablist" aria-label="模板分类筛选">${cats.map(c => `<button type="button" class="slash-cat-pill ${!hasQuery && slashCat === c.id ? "is-active" : ""}" data-slash-cat="${esc(c.id)}" aria-pressed="${!hasQuery && slashCat === c.id}">${esc(c.label)} <small>(${esc(catCount(c.id))})</small></button>`).join("")}</div>`;
    return `<div class="slash-menu" role="listbox" aria-label="机构研究模板" data-slash-menu>
      <div class="slash-menu-head">
        <div class="slash-menu-title-row">
          <span>${ic("slash", 13)} 机构研究模板</span>
          <small>↑↓ 选择 · Enter 插入 · Esc 收起</small>
        </div>
        ${catBarHtml}
      </div>
      <div class="slash-menu-list">
        ${list.length ? list.map((t, i) => `
          <button type="button" role="option" aria-selected="${i === idx}" class="slash-item ${i === idx ? "is-active" : ""}" data-apply-tpl="${esc(t.id)}">
            <span class="slash-ic">${ic(t.icon || "paper", 15)}</span>
            <span class="slash-copy"><strong>${esc(t.title)}</strong><small>${esc(t.cmd || "/" + t.id)}</small></span>
            <span class="slash-tag">${esc(t.tag || "模板")}</span>
          </button>`).join("")
          : '<p class="slash-empty">没有匹配的模板，可继续输入任意问题。</p>'}
      </div>
    </div>`;
  }

  function positionSlashPopover() {
    if (!slashOpen) return;
    const host = app.querySelector("[data-slash-host]");
    const menu = host?.querySelector("[data-slash-menu]");
    if (!host || !menu) return;
    const anchor = host.closest(".compose-wrap") || host.parentElement;
    if (!anchor?.getBoundingClientRect) return;
    const rect = anchor.getBoundingClientRect();
    const vh = window.innerHeight || document.documentElement.clientHeight || 900;
    const availAbove = Math.floor(rect.top - 72);
    const availBelow = Math.floor(vh - rect.bottom - 20);
    if (availAbove < 260 && availBelow > availAbove) {
      menu.classList.add("is-below");
      menu.style.maxHeight = Math.max(180, Math.min(360, availBelow)) + "px";
    } else {
      menu.classList.remove("is-below");
      menu.style.maxHeight = Math.max(180, Math.min(360, availAbove)) + "px";
    }
  }

  function syncSlashPopover() {
    const host = app.querySelector("[data-slash-host]");
    if (host) host.innerHTML = slashPopoverHtml();
    const btn = app.querySelector('[data-act="toggle-slash"]');
    if (btn) btn.setAttribute("aria-expanded", String(slashOpen));
    if (slashOpen) positionSlashPopover();
  }

  function applyTemplateById(id) {
    const t = getTemplates().find(x => x.id === id);
    if (!t) return;
    slashOpen = false; slashQuery = ""; slashIndex = 0;
    drafts.set(active.id, t.prompt);
    const ta = app.querySelector("[data-input]");
    if (ta) {
      ta.value = t.prompt;
      const send = app.querySelector('[type="submit"].send-key');
      if (send) send.disabled = !t.prompt.trim() || uploading;
      syncSlashPopover();
      ta.focus();
      ta.setSelectionRange(ta.value.length, ta.value.length);
      updateContextPill();
    } else {
      render();
      focusInput();
    }
  }

  function effortSwitcherHtml() {
    return `<div class="effort-seg" role="group" aria-label="推理深度挡位" title="${esc(EFFORT_TOOLTIP)}" data-effort-group>${EFFORT_TIERS.map(t => `<button type="button" class="effort-btn ${effortTier === t.id ? "is-active" : ""}" data-effort="${esc(t.id)}" aria-pressed="${effortTier === t.id}" title="${esc(EFFORT_TOOLTIP)}">${esc(t.label)}</button>`).join("")}</div>`;
  }

  function steeringStripHtml(s = active) {
    const job = jobs.get(s.id);
    const q = Array.isArray(job?.steeringQueue) ? job.steeringQueue : [];
    if (!q.length) return "";
    return `<div class="steering-strip" role="status" aria-label="已排队插话引导">
      <span class="steering-strip-label">${ic("bolt", 12)} 已排队引导 (${q.length})</span>
      <div class="steering-chips">${q.map((txt, idx) => `<span class="steer-chip" title="${esc(txt)}"><span class="steer-chip-txt">${esc(txt)}</span><button type="button" class="steer-chip-x" data-cancel-steer="${idx}" aria-label="取消该条引导">${ic("close", 11)}</button></span>`).join("")}</div>
    </div>`;
  }

  function syncSteeringStrip(s = active) {
    if (active !== s) return;
    const host = app.querySelector("[data-steering-strip]");
    if (host) host.innerHTML = steeringStripHtml(s);
  }

  function composer() {
    const job = pending();
    const draftVal = drafts.get(active.id) || "";
    const hasDraft = Boolean(draftVal.trim());
    const ph = job
      ? "任务执行中… 输入补充指引并按 Enter 插话引导（不中断当前进度），或点击右侧停止"
      : "把问题、数据表交给 Findex，或键入 / 唤起机构研报模板…";
    return `<div class="compose-wrap">
      <div data-slash-host>${slashPopoverHtml()}</div>
      <div data-steering-strip>${steeringStripHtml(active)}</div>
      <form class="desk-compose ${job ? "is-running" : ""}" data-compose>
        <label class="sr-only" for="desk-input">任务提示词</label>
        <textarea id="desk-input" data-input rows="2" maxlength="16000" placeholder="${esc(ph)}">${esc(draftVal)}</textarea>
        <div class="compose-controls">
          <div class="compose-left">
            <button class="attach-action" type="button" data-act="attach" ${uploading || job ? "disabled" : ""}>${ic("attach", 16)} <span>${uploading ? "读取中…" : "添加资料"}</span></button>
            <button class="attach-action slash-trigger" type="button" data-act="toggle-slash" aria-expanded="${slashOpen}" ${job ? "disabled" : ""} title="插入机构研报 / 估值 / 实证模板 (/)">${ic("slash", 15)} <span>模板</span></button>
            ${effortSwitcherHtml()}
            <span data-compose-files-slot>${composeFilesSummary()}</span>
          </div>
          <div class="compose-right">
            ${ctxPillHtml()}${tokPillHtml()}<span data-cache-slot>${cachePillHtml(currentUsageTelemetry())}</span>
            ${job
              ? `<button type="submit" class="steer-send-btn" data-steer-submit ${!hasDraft || uploading ? "disabled" : ""} title="不中断当前任务，将指引无缝注入下一轮">${ic("send", 14)}<span>插话引导</span></button><button type="button" class="stop-key" data-act="stop" aria-label="停止任务" title="硬中断停止当前任务">${ic("stop", 14)}<span>停止</span></button>`
              : `<button type="submit" class="send-key" ${!hasDraft || uploading ? "disabled" : ""} aria-label="发送任务">${ic("send", 19)}</button>`}
          </div>
        </div>
      </form>
    </div>`;
  }

  /* ---------- Market Formatting + Collapsible Bottom Studio Dock ---------- */
  const quoteClock = new Intl.DateTimeFormat("zh-CN", { timeZone: "Asia/Shanghai", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false });
  function quoteInfo(q) {
    if (!q) return marketBusy || !lastQuotes ? "更新中…" : "暂无报价";
    const time = q.quoteTime ? quoteClock.format(new Date(q.quoteTime)) + " 北京时间" : q.quoteDate;
    return [FinMarket.status(q), time, q.quoteSource || q.source].filter(Boolean).join(" · ");
  }

  function sparkCardHtml(a) {
    const q = quotes.get(a.id), chg = q?.dayChangePct;
    const pts = Array.isArray(q?.values) && q.values.length >= 2 ? q.values.slice(-24) : (Array.isArray(q?.spark) ? q.spark : []);
    const spark = pts.length >= 2
      ? (ST()?.sparklineSvg ? ST().sparklineSvg(pts, { width: 84, height: 26, up: (chg ?? 0) >= 0 }) : U.plotSparkline(pts, { w: 84, h: 26, positive: (chg ?? 0) >= 0 }))
      : '<span class="spark-placeholder" aria-hidden="true"></span>';
    return `<button type="button" data-quote="${esc(a.id)}" class="quote-cell quote-spark-card" title="${esc(quoteInfo(q))}">
      <div class="quote-card-top"><span>${esc(a.short || a.name)}</span><em class="${chg > 0 ? "rise" : chg < 0 ? "fall" : ""}">${chg != null ? (chg >= 0 ? "+" : "") + U.pct(chg) : "—"}</em></div>
      <div class="quote-card-mid"><strong>${q?.price != null ? esc((a.prefix || "") + U.num(q.price, a.digits)) : "—"}</strong><span class="quote-card-spark">${spark}</span></div>
      <small>${esc(q ? FinMarket.status(q) : quoteInfo(q))}</small>
    </button>`;
  }

  function homeDockHtml() {
    const open = homeDock !== "closed";
    let body = "";
    if (homeDock === "market") {
      body = `<div class="dock-panel" data-dock-panel="market">
        <div class="dock-panel-head">
          <span class="dock-panel-title"><i class="dock-live-dot"></i>实盘行情画廊</span>
          <button type="button" class="dock-link-btn" data-act="market">进入完整行情终端 ${ic("arrow", 13)}</button>
        </div>
        <div class="quote-strip dock-spark-grid" data-quotes>${FinMarket.homeAssets.filter(a => a.core).map(sparkCardHtml).join("")}</div>
      </div>`;
    } else if (homeDock === "calc") {
      const calcHtml = ST()?.renderQuickCalc
        ? ST().renderQuickCalc(calcTab, {})
        : '<p class="empty-files">快捷金融微计算台加载中…</p>';
      body = `<div class="dock-panel" data-dock-panel="calc">
        <div class="dock-panel-head">
          <span class="dock-panel-title">${ic("calc", 15)}<span>本地金融微计算台</span><small>由 Findex 确定性引擎即时核算</small></span>
          <button type="button" class="dock-link-btn" data-dock-tab="closed">${ic("collapse", 13)} 收起</button>
        </div>
        <div data-qcalc-host>${calcHtml}</div>
      </div>`;
    }
    return `<section class="home-dock ${open ? "is-open" : ""}" aria-label="工作台拓展坞">
      <div class="dock-bar">
        <button type="button" class="dock-tab ${homeDock === "market" ? "is-active" : ""}" data-dock-tab="market" aria-expanded="${homeDock === "market"}">${ic("market", 14)}<span>实盘行情画廊</span></button>
        <i class="dock-sep" aria-hidden="true"></i>
        <button type="button" class="dock-tab ${homeDock === "calc" ? "is-active" : ""}" data-dock-tab="calc" aria-expanded="${homeDock === "calc"}">${ic("calc", 14)}<span>快捷金融微计算台</span></button>
        ${open ? `<button type="button" class="dock-close" data-dock-tab="closed" aria-label="收起拓展坞" title="收起拓展坞">${ic("collapse", 14)}</button>` : `<span class="dock-hint">${ic("expand", 12)} 按需展开</span>`}
      </div>
      ${body}
    </section>`;
  }

  function home() {
    const heroArt = A.heroScene
      ? `<button type="button" class="hero-scene-wrap" data-act="boop-hero" data-hero-wrap aria-label="折纸小鸟动效，点击轻触互动" title="点击轻触折纸小鸟">${A.heroScene()}</button>`
      : `<div class="illustration" aria-hidden="true"><div class="sun-disc"></div>${A.flight()}${A.bird()}</div>`;
    return `<div class="desk-landing ${homeDock !== "closed" ? "has-open-dock" : ""}">
      <div class="landing-stage">
        <div class="welcome">${heroArt}<h1>今天，一起研究什么？</h1></div>
        ${composer()}
      </div>
      ${homeDockHtml()}
    </div>`;
  }

  /* ---------- Plan Progress, Working Stage & Thread Messages ---------- */
  function normalizePlan(plan) {
    if (!plan || typeof plan !== "object") return null;
    const rawList = Array.isArray(plan.items) ? plan.items : (Array.isArray(plan.steps) ? plan.steps : null);
    if (!rawList || !rawList.length) return null;
    const normStatus = s => {
      const v = String(s || "pending").toLowerCase().trim();
      if (v === "done" || v === "completed" || v === "complete" || v === "passed") return "done";
      if (v === "in_progress" || v === "in-progress" || v === "running" || v === "active") return "in_progress";
      if (v === "blocked" || v === "error" || v === "failed") return "blocked";
      if (v === "skipped" || v === "skip") return "skipped";
      return "pending";
    };
    const items = rawList
      .filter(it => it && (it.id || it.title || it.step))
      .map((it, idx) => ({
        id: String(it.id || `S${idx + 1}`).trim(),
        title: String(it.title || it.step || it.id || `步骤 ${idx + 1}`).trim(),
        status: normStatus(it.status),
        note: it.note ? String(it.note).trim() : ""
      }));
    if (!items.length) return null;
    return {
      title: plan.title ? String(plan.title).trim() : "研究执行清单",
      explanation: plan.explanation ? String(plan.explanation).trim() : "",
      items
    };
  }

  function workPlanHtml(plan, isOpen = true) {
    const p = normalizePlan(plan);
    if (!p) return "";
    const total = p.items.length;
    const done = p.items.filter(it => it.status === "done").length;
    const pct = Math.round((done / total) * 100);
    const glyph = st => st === "done" ? "✓" : st === "in_progress" ? "◉" : st === "blocked" ? "✕" : st === "skipped" ? "–" : "○";
    const rows = p.items.map(it => `<li class="work-plan-row is-${esc(it.status)}" title="${esc(it.id + " · " + it.title + (it.note ? "（" + it.note + "）" : ""))}"><span class="work-plan-glyph" aria-hidden="true">${glyph(it.status)}</span><span class="work-plan-id">${esc(it.id)}</span><span class="work-plan-text">${esc(it.title)}${it.note ? `<small> · ${esc(it.note)}</small>` : ""}</span></li>`).join("");
    return `<details class="work-plan work-plan-details" data-work-plan-details ${isOpen ? "open" : ""}>
      <summary class="work-plan-head">
        <span class="work-plan-title">${ic("checklist", 13)}<span>${esc(p.title)}</span></span>
        <span class="work-plan-count">已完成 ${done}/${total}</span>
      </summary>
      <div class="work-plan-body">
        <div class="work-plan-bar" aria-hidden="true"><i style="transform:scaleX(${(pct / 100).toFixed(4)})"></i></div>
        ${p.explanation ? `<p class="work-plan-exp">${esc(p.explanation)}</p>` : ""}
        <ol class="work-plan-list">${rows}</ol>
      </div>
    </details>`;
  }

  function parallelBadgeHtml(wave) {
    if (!wave || !(Number(wave.waveSize) > 1)) return "";
    const tools = Array.isArray(wave.tools) && wave.tools.length ? wave.tools.join(" · ") : `${wave.waveSize} 项工具并发执行`;
    return `<span class="parallel-pill" data-parallel-badge title="${esc("并行调用：" + tools)}">⚡ 并行调用 ×${esc(wave.waveSize)}</span>`;
  }

  function workSteeringHtml(steered = []) {
    if (!Array.isArray(steered) || !steered.length) return "";
    return `<div class="work-steering-chips" aria-label="已吸收的插话引导">${steered.slice(-4).map(txt => `<span class="work-steer-chip" title="${esc(txt)}">${ic("check", 11)}<span>已吸收引导：${esc(txt)}</span></span>`).join("")}</div>`;
  }

  function workFilesHtml(delivered = []) {
    if (!Array.isArray(delivered) || !delivered.length) return "";
    return `<div class="work-files">${delivered.map(f => {
      const fmt = String(f.format || "md").toLowerCase();
      const dims = f.sheetsCount
        ? `${f.sheetsCount} 表 · ${(f.rowsCount || 0).toLocaleString()} 行`
        : `${(f.chars || 0).toLocaleString()} 字`;
      const chunkTxt = f.chunks > 1 ? ` · 第 ${f.chunks} 段` : "";
      const ready = f.state === "ready";
      return `<div class="work-file-pill ${ready ? "is-ready" : "is-writing"}">
        <i class="work-file-dot" aria-hidden="true"></i>
        <span class="handle-tag">${esc(f.id)}</span>
        <span class="work-file-name" title="${esc(f.name)}">${esc(f.name)}</span>
        <span class="work-file-meta">${esc(dims + chunkTxt)} · ${ready ? "已就绪" : "写入中"}</span>
        <div class="work-file-btns">
          <button type="button" class="work-file-btn" data-preview-file="${esc(f.id)}">${ic("split", 12)} 预览</button>
          <button type="button" class="work-file-btn" data-dl-file="${esc(f.id)}" data-dl-fmt="${esc(fmt)}">${ic("download", 12)} 下载</button>
        </div>
      </div>`;
    }).join("")}</div>`;
  }

  function planAuditHtml(plan) {
    const p = normalizePlan(plan);
    if (!p) return "";
    const total = p.items.length;
    const done = p.items.filter(it => it.status === "done").length;
    const allDone = done === total;
    const glyph = st => st === "done" ? "✓" : st === "in_progress" ? "◉" : st === "blocked" ? "✕" : st === "skipped" ? "–" : "○";
    return `<details class="plan-audit">
      <summary>${ic("checklist", 14)}<span>任务核验清单</span><span class="plan-audit-stat ${allDone ? "is-complete" : ""}">${done}/${total} 已完成</span></summary>
      <ol class="plan-audit-list">${p.items.map(it => `<li class="is-${esc(it.status)}"><span class="plan-audit-glyph">${glyph(it.status)}</span><span class="plan-audit-id">${esc(it.id)}</span><div class="plan-audit-main"><strong>${esc(it.title)}</strong>${it.note ? `<small>${esc(it.note)}</small>` : ""}</div></li>`).join("")}</ol>
    </details>`;
  }

  function traceHtml(trace = []) { return trace.length ? `<details class="work-log"><summary>${ic("steps", 15)}执行记录 · ${trace.length} 步</summary>${trace.map(t => `<details><summary>${ic(t.state === "error" ? "close" : t.state === "running" ? "dots" : "check", 13)} ${esc(t.label)}</summary><pre>${esc(t.detail || "执行中…")}</pre></details>`).join("")}</details>` : ""; }

  const PERSONA_LABELS = {
    academic_referee: "审稿人#2",
    referee: "审稿人#2",
    referee2: "审稿人#2",
    ib_md: "投行MD",
    investment_banker: "投行MD",
    chief_compliance: "合规官",
    compliance_officer: "合规官",
    quant_risk: "量化风控",
    quant_cro: "量化风控",
    cro: "量化风控",
    composite: "联合专家",
    buy_side_pm: "买方PM",
    buyside_pm: "买方PM",
    buy_side_cro: "买方风控",
  };

  function normalizeSkills(raw) {
    const arr = Array.isArray(raw) ? raw : Array.isArray(raw?.skills) ? raw.skills : Array.isArray(raw?.active) ? raw.active : [];
    const seen = new Set();
    const out = [];
    for (const item of arr) {
      if (!item) continue;
      const label = String(typeof item === "string" ? item : (item.shortName || item.name || item.title || item.label || item.id || "")).trim();
      if (!label || seen.has(label)) continue;
      seen.add(label);
      out.push({
        id: String(typeof item === "string" ? label : (item.id || label)).trim(),
        label,
        domain: typeof item === "object" && item.domain ? String(item.domain).trim() : "",
      });
      if (out.length >= 3) break;
    }
    return out;
  }

  function renderSkillPills(skills, { live = false } = {}) {
    const list = normalizeSkills(skills);
    if (!list.length) return "";
    return `<div class="skill-pills${live ? " is-live" : ""}" aria-label="已激活领域技能">${list.map(s => `<span class="skill-pill" title="${esc(s.domain ? `${s.label} · ${s.domain}` : s.label)}">${esc(s.label)}</span>`).join("")}</div>`;
  }

  const PERSONA_DOSSIER_LABELS = {
    academic_referee: "审稿人 #2",
    referee: "审稿人 #2",
    referee2: "审稿人 #2",
    ib_md: "投行 MD",
    investment_banker: "投行 MD",
    chief_compliance: "首席合规官",
    compliance_officer: "首席合规官",
    quant_risk: "量化风控",
    quant_cro: "量化风控",
    cro: "量化风控",
    composite: "联合专家",
    buy_side_pm: "买方 PM",
    buyside_pm: "买方 PM",
    buy_side_cro: "买方风控",
  };

  const AUDIT_ENGINE_META = [
    ["table_crossfoot", "表格加总与量级核验"],
    ["weighted_return_check", "组合加权收益核验"],
    ["draft_bleed", "草稿与占位符痕迹检测"],
    ["internal_consistency", "目录与数值一致性核验"],
    ["compliance_redline", "适当性与资管合规红线"],
    ["fact_ledger_drift", "FactLedger 数值对齐"],
    ["scope_isolation", "封闭题边界与数据隔离"],
    ["section_coverage", "章节完整与覆盖度核验"],
    ["accounting_identity", "三表与复式会计恒等式"],
    ["corpfin_invariants", "公司金融估值与杠杆不变量"],
    ["evidence_grounding", "事实溯源与核验链接"],
    ["econometric_rigor", "计量显著性与因果规范"],
    ["advanced_model_invariants", "高阶模型与估值不变量"],
    ["fixed_income_portfolio_gmm_invariants", "组合/GMM/转债不变量"],
  ];

  function resolvePersonaLabel(audit, { dossier = false } = {}) {
    if (!audit || typeof audit !== "object") return "";
    const map = dossier ? PERSONA_DOSSIER_LABELS : PERSONA_LABELS;
    const raw = audit.persona ?? audit.personaLabel ?? audit.personaId;
    if (!raw) return "";
    if (typeof raw === "object") {
      const key = String(raw.id || raw.key || "").trim().toLowerCase();
      return map[key] || String(raw.label || raw.name || raw.title || raw.id || "").trim();
    }
    const str = String(raw).trim();
    return map[str.toLowerCase()] || str;
  }

  function normalizeEngineReport(audit) {
    const labelMap = Object.fromEntries(AUDIT_ENGINE_META);
    if (Array.isArray(audit?.engineReport) && audit.engineReport.length) {
      return audit.engineReport.map(row => {
        const rule = String(row?.rule || row?.id || "").trim() || "unknown";
        const errorCount = Math.max(0, Number(row?.errorCount) || 0);
        const warningCount = Math.max(0, Number(row?.warningCount) || 0);
        const rawStatus = String(row?.status || "").toLowerCase();
        const status = ["pass", "fail", "warn", "skipped"].includes(rawStatus)
          ? rawStatus
          : (errorCount > 0 ? "fail" : warningCount > 0 ? "warn" : "pass");
        return { rule, label: String(row?.label || labelMap[rule] || rule), status, errorCount, warningCount };
      });
    }
    const checksRun = Array.isArray(audit?.checksRun) ? audit.checksRun.map(x => String(x || "").trim()).filter(Boolean) : [];
    const runSet = new Set(checksRun);
    const errRules = new Set();
    if (Array.isArray(audit?.errorSamples)) {
      for (const s of audit.errorSamples) {
        if (s && typeof s === "object" && s.rule) errRules.add(String(s.rule));
      }
    }
    const orderedRules = [...AUDIT_ENGINE_META.map(([k]) => k), ...checksRun.filter(k => !labelMap[k])];
    return orderedRules.map(rule => {
      const ran = runSet.size ? runSet.has(rule) : true;
      const hasErr = errRules.has(rule);
      const status = !ran ? "skipped" : hasErr ? "fail" : "pass";
      return { rule, label: labelMap[rule] || rule, status, errorCount: hasErr ? 1 : 0, warningCount: 0 };
    });
  }

  function renderAuditBadge(audit, idx) {
    if (!audit || typeof audit !== "object") return "";
    const personaLabel = resolvePersonaLabel(audit);
    const checksCount = Array.isArray(audit.engineReport) && audit.engineReport.length
      ? audit.engineReport.length
      : (Array.isArray(audit.checksRun) ? audit.checksRun.length : 0);
    const criticText = audit.criticPassed
      ? (personaLabel ? `审计+${personaLabel}质检通过` : "审计+独立质检通过")
      : (personaLabel ? `${personaLabel} · ${checksCount}项审计通过` : `${checksCount}项审计通过`);
    const text = audit.passed
      ? (audit.autoRepairs > 0 ? `已自动修补 ${audit.autoRepairs} 轮 · ${criticText}` : criticText)
      : `${personaLabel ? `${personaLabel} · ` : ""}审计提示 ${audit.errors || 0} 处`;
    const tip = [personaLabel ? `质检角色：${personaLabel}` : "", audit.summary || "", `点击查看 ${checksCount || AUDIT_ENGINE_META.length} 引擎审校与证据链报告`].filter(Boolean).join(" · ");
    return `<button type="button" class="audit-badge ${audit.passed ? "is-pass" : "is-warn"}" data-audit-dossier="${esc(idx)}" aria-haspopup="dialog" title="${esc(tip)}">${ic(audit.passed ? "check" : "alert", 11)}<span>${esc(text)}</span></button>`;
  }

  function fnv1a64Hex(str) {
    let h1 = 0x811c9dc5;
    let h2 = 0x01000193;
    const s = String(str || "");
    for (let i = 0; i < s.length; i++) {
      const ch = s.charCodeAt(i);
      h1 ^= ch;
      h1 = Math.imul(h1, 0x01000193) >>> 0;
      h2 ^= (ch + i) & 0xff;
      h2 = Math.imul(h2, 0x85ebca6b) >>> 0;
    }
    return h1.toString(16).padStart(8, "0") + h2.toString(16).padStart(8, "0");
  }

  function buildAuditCertificate(m) {
    const audit = m?.audit;
    if (!audit || typeof audit !== "object") return null;
    if (audit.certificate && typeof audit.certificate === "object") {
      return audit.certificate;
    }
    const engines = normalizeEngineReport(audit);
    const cert = {
      version: "4.0",
      timestamp: new Date().toISOString(),
      title: (active?.title || "Findex Institutional Research").trim(),
      model: m.model || m.answer?.model || "",
      persona: resolvePersonaLabel(audit, { dossier: true }) || "独立买方风控",
      passed: Boolean(audit.passed),
      autoRepairs: Math.max(0, Number(audit.autoRepairs) || 0),
      engineCount: engines.length,
      engineReport: engines,
      ledgerStats: audit.ledgerStats || null,
      skills: normalizeSkills(m.skills).map(s => s.id),
      summary: audit.summary || "",
    };
    cert.fingerprint = fnv1a64Hex(JSON.stringify({
      version: cert.version,
      passed: cert.passed,
      engineCount: cert.engineCount,
      engineReport: cert.engineReport.map(e => [e.rule, e.status, e.errorCount]),
      ledgerStats: cert.ledgerStats,
    }));
    return cert;
  }

  function exportReplicationForMessage(msgIdx, rawLang = "stata") {
    const m = active?.messages?.[msgIdx];
    const langKey = String(rawLang || "stata").toLowerCase();
    const normLang = langKey === "py" || langKey === "python" ? "python" : langKey === "r" ? "r" : "stata";
    const ext = normLang === "python" ? "py" : normLang === "r" ? "R" : "do";
    const langLabel = normLang === "python" ? "Python (.py)" : normLang === "r" ? "R (.R)" : "Stata (.do)";
    const title = (active?.title || "Findex_Replication").trim();
    const datasetRef = (active?.refs || []).find(r => r.role === "raw" || r.role === "intermediate") || (active?.refs || [])[0];
    const datasetName = datasetRef?.name || "analysis_panel.dta";
    const allRecipes = Array.isArray(m?.recipes) ? m.recipes : [];
    const dataSteps = allRecipes.filter(r => r && ["join", "transform", "run_script"].includes(r.type));
    const recipeModels = allRecipes.filter(r => r && !["join", "transform", "run_script"].includes(r.type));
    const models = Array.isArray(m?.audit?.certificate?.empiricalModels) && m.audit.certificate.empiricalModels.length
      ? m.audit.certificate.empiricalModels
      : recipeModels;

    let code = "";
    if (typeof FinFiles?.exportReplicationCode === "function") {
      const res = FinFiles.exportReplicationCode({ lang: normLang, title, datasetName, models, dataSteps, ledger: m?.audit?.certificate || null });
      code = typeof res === "string"
        ? res
        : (res?.[normLang] || res?.code || res?.content || res?.stata || res?.r || res?.python || "");
    }
    if (!code) {
      const header = normLang === "stata"
        ? `* Findex Verified Academic Replication Script (${title})\n* Dataset: ${datasetName}\nversion 17\nclear all\nset more off\nuse "${datasetName}", clear\n`
        : normLang === "r"
          ? `# Findex Verified Academic Replication Script (${title})\n# Dataset: ${datasetName}\nlibrary(fixest)\nlibrary(haven)\ndf <- read_dta("${datasetName}")\n`
          : `# Findex Verified Academic Replication Script (${title})\n# Dataset: ${datasetName}\nimport pandas as pd\nimport pyfixest as pf\ndf = pd.read_stata("${datasetName}")\n`;
      code = header + (models.length ? `\n// Executed models: ${models.length}\n` : "");
    }
    const base = title.replace(/[\\/:*?"<>|\s]+/g, "_").slice(0, 48) || "Findex_Replication";
    U.download(`${base}_replication.${ext}`, new Blob([code], { type: "text/plain;charset=utf-8" }), "text/plain;charset=utf-8");
    notify(`已导出 ${langLabel} 复现代码`);
  }

  const BLUEPRINT_DEFAULT_PHASES = [
    { id: "data", num: 1, label: "1. 数据核验", shortLabel: "数据核验" },
    { id: "model", num: 2, label: "2. 确定性建模", shortLabel: "确定性建模" },
    { id: "deliver", num: 3, label: "3. 成果交付", shortLabel: "成果交付" },
    { id: "verify", num: 4, label: "4. 14项审计", shortLabel: "14项审计" },
  ];

  const BLUEPRINT_DOMAIN_LABELS = {
    empirical_academic: "实证研究",
    academic: "学术计量",
    research: "实证研究",
    corporate_finance: "公司金融",
    corpfin: "公司金融",
    investment_banking: "投行估值",
    markets_quant: "量化风控",
    quant: "量化风控",
    wealth_compliance: "财富合规",
    macro_research: "宏观投研",
    general: "综合金融",
  };

  function normalizeBlueprint(raw, { markAllDone = false } = {}) {
    if (!raw || typeof raw !== "object") return null;
    const rawPhases = Array.isArray(raw.phases) ? raw.phases : [];
    const byId = new Map(rawPhases.filter(Boolean).map(p => [String(p.id || "").toLowerCase(), p]));
    const auditEngines = Number(raw.auditEngines) || AUDIT_ENGINE_META.length;
    const phases = BLUEPRINT_DEFAULT_PHASES.map((def, idx) => {
      const src = byId.get(def.id) || rawPhases[idx] || {};
      const stRaw = String(src.status || "pending").toLowerCase();
      const status = markAllDone
        ? "done"
        : (stRaw === "done" || stRaw === "completed" ? "done" : (stRaw === "active" || stRaw === "in_progress" || stRaw === "running" ? "active" : "pending"));
      const fallbackLabel = def.id === "verify" ? `4. ${auditEngines}项审计` : def.label;
      const cleanShort = String(src.shortLabel || "").trim().replace(/^\d+\.\s*/, "");
      const cleanRaw = String(src.label || "").trim().replace(/^\d+\.\s*/, "");
      return {
        id: def.id,
        num: def.num,
        label: cleanShort ? `${def.num}. ${cleanShort}` : (cleanRaw ? `${def.num}. ${cleanRaw}` : fallbackLabel),
        shortLabel: cleanShort || def.shortLabel,
        status,
      };
    });
    return {
      domain: String(raw.domain || "").trim(),
      persona: raw.persona ?? null,
      auditEngines,
      expectedDeliverables: Array.isArray(raw.expectedDeliverables) ? raw.expectedDeliverables.map(x => String(x || "").trim()).filter(Boolean) : [],
      phases,
    };
  }

  function updateBlueprintPhase(bp, phaseId, status = "active") {
    if (!bp || !Array.isArray(bp.phases)) return;
    const targetIdx = bp.phases.findIndex(p => p.id === phaseId);
    if (targetIdx < 0) return;
    bp.phases.forEach((p, idx) => {
      if (idx < targetIdx) p.status = "done";
      else if (idx === targetIdx) p.status = status === "done" ? "done" : (status === "pending" ? "pending" : "active");
      else if (status !== "done" && p.status === "active") p.status = "pending";
    });
  }

  function renderBlueprintStrip(rawBp, { inDossier = false } = {}) {
    const bp = normalizeBlueprint(rawBp);
    if (!bp) return "";
    const personaName = resolvePersonaLabel({ persona: bp.persona }, { dossier: true }) || BLUEPRINT_DOMAIN_LABELS[bp.domain.toLowerCase()] || "专业审校";
    const metaRight = `${personaName} · ${bp.auditEngines}项审计契约`;
    const stepsHtml = bp.phases.map((p, idx) => {
      const glyph = p.status === "done"
        ? `<i class="bp-glyph is-done">${ic("check", 10)}</i>`
        : p.status === "active"
          ? `<i class="bp-glyph is-active" aria-hidden="true"></i>`
          : `<i class="bp-glyph is-pending" aria-hidden="true"></i>`;
      const sep = idx < bp.phases.length - 1 ? `<span class="bp-sep" aria-hidden="true">›</span>` : "";
      return `<span class="bp-step is-${esc(p.status)}" data-bp-phase="${esc(p.id)}">${glyph}<span>${esc(p.label)}</span></span>${sep}`;
    }).join("");
    return `<div class="blueprint-strip ${inDossier ? "is-dossier" : ""}" data-blueprint-strip>
      <div class="blueprint-head">
        <span class="blueprint-title">${ic("steps", 12)}<span>${inDossier ? "执行契约蓝图" : "执行蓝图"}</span></span>
        <span class="blueprint-meta">${esc(metaRight)}</span>
      </div>
      <div class="blueprint-steps" role="list" aria-label="4阶段执行契约">${stepsHtml}</div>
    </div>`;
  }

  const WORKBOOK_KINDS = ["threeStatement", "dcf", "capitalBudgeting", "lbo", "ma", "footballField", "comps", "sotp"];

  function parseMarkdownTablesForXlsx(md) {
    const lines = String(md || "").split(/\r?\n/);
    const sheets = [];
    for (let i = 0; i < lines.length; i++) {
      if (!lines[i].includes("|") || !lines[i + 1] || !/^\s*\|?[\s:-]+\|[\s|:-]*$/.test(lines[i + 1])) continue;
      const splitRow = l => l.trim().replace(/^\||\|$/g, "").split("|").map(c => c.trim());
      const cols = splitRow(lines[i]);
      if (cols.length < 2) continue;
      const rows = [];
      let j = i + 2;
      while (j < lines.length && lines[j].includes("|") && lines[j].trim()) {
        const vals = splitRow(lines[j]);
        rows.push(cols.map((_, ci) => {
          const raw = vals[ci] ?? "";
          const cleanNum = raw.replace(/[,¥$€£]/g, "").trim();
          if (/^[+-]?\d+(?:\.\d+)?$/.test(cleanNum)) return Number(cleanNum);
          return raw;
        }));
        j++;
      }
      if (rows.length) {
        sheets.push({ name: `Table_${sheets.length + 1}`, columns: cols, rows });
      }
      i = j;
    }
    return sheets;
  }

  function findDossierXlsxSource(m) {
    const msgFiles = Array.isArray(m?.files) ? m.files : [];
    const sessFiles = Array.isArray(active?.files) ? active.files : [];
    const xlsxFile = [...msgFiles, ...sessFiles].find(f => f && (String(f.format || "").toLowerCase() === "xlsx" || /\.xlsx$/i.test(f.name || "") || Number(f.sheetsCount) > 0));
    if (xlsxFile) return { type: "artifact", fileId: xlsxFile.id, name: xlsxFile.name };
    const wb = m?.audit?.modelWorkbook || m?.modelWorkbook;
    if (wb && wb.kind && wb.data && typeof FinFiles?.buildModelSheets === "function") {
      return { type: "model", kind: wb.kind, data: wb.data };
    }
    const compsSum = m?.audit?.certificate?.computationsSummary;
    if (Array.isArray(compsSum) && typeof FinFiles?.buildModelSheets === "function") {
      const hit = [...compsSum].reverse().find(c => c && WORKBOOK_KINDS.includes(c.kind) && c.data && typeof c.data === "object");
      if (hit) return { type: "model", kind: hit.kind, data: hit.data };
    }
    if (typeof FinFiles?.exportXlsx === "function") {
      const hasIbContext = Number(m?.audit?.ledgerStats?.computations || 0) > 0
        || ["ib_md", "composite"].includes(String(m?.audit?.persona || "").toLowerCase());
      if (hasIbContext) {
        const tbls = parseMarkdownTablesForXlsx(messageText(m));
        if (tbls.length) return { type: "tables", sheets: tbls };
      }
    }
    return null;
  }

  async function exportDossierModelXlsx(msgIdx) {
    const m = active?.messages?.[msgIdx];
    const src = findDossierXlsxSource(m);
    if (!src) { notify("当前回答未包含可导出的 Excel 模型工作表"); return; }
    if (src.type === "artifact") {
      await downloadArtifact(src.fileId, "xlsx");
      notify("已导出公式 Excel 工作簿 (.xlsx)");
      return;
    }
    const base = (active?.title || "Findex_Model").trim().replace(/[\\/:*?"<>|\s]+/g, "_").slice(0, 48) || "Findex_Model";
    let sheets = null;
    if (src.type === "model" && typeof FinFiles?.buildModelSheets === "function") {
      sheets = FinFiles.buildModelSheets(src.kind, src.data);
    } else if (src.type === "tables") {
      sheets = src.sheets;
    }
    if (!Array.isArray(sheets) || !sheets.length) {
      notify("当前模型数据暂不支持自动生成 Excel 工作表");
      return;
    }
    const bytes = FinFiles.exportXlsx(sheets);
    const fname = src.type === "model" ? `${base}_${src.kind}.xlsx` : `${base}_tables.xlsx`;
    U.download(fname, new Blob([bytes], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    notify("已导出公式 Excel 工作簿 (.xlsx)");
  }

  function openAuditDossier(idx) {
    const m = active?.messages?.[idx];
    const audit = m?.audit;
    if (!audit || typeof audit !== "object") return;
    const engines = normalizeEngineReport(audit);
    const passCount = engines.filter(e => e.status === "pass").length;
    const activeCount = engines.filter(e => e.status !== "skipped").length || engines.length;
    const persona = resolvePersonaLabel(audit, { dossier: true }) || "独立买方风控";
    const repairs = Math.max(0, Number(audit.autoRepairs) || 0);
    const totalErrors = Math.max(0, Number(audit.errors) || 0);
    const totalWarnings = Math.max(0, Number(audit.warnings) || 0);
    const criticLabel = audit.criticPassed
      ? `${persona} · 独立质检通过`
      : audit.criticRan
        ? `${persona} · 质检提出修订建议`
        : `${persona} · 程序化审校模式`;
    const headline = audit.passed
      ? (repairs > 0 ? `经 ${repairs} 轮自动修补后通过全部审校` : `${activeCount} 项确定性引擎全部核验通过`)
      : `程序化审计发现 ${totalErrors} 处风险提示`;

    const statusMeta = st => st === "pass"
      ? { cls: "is-pass", icon: "check", text: "通过" }
      : st === "fail"
        ? { cls: "is-fail", icon: "close", text: "异常" }
        : st === "warn"
          ? { cls: "is-warn", icon: "alert", text: "提示" }
          : { cls: "is-skipped", icon: "dots", text: "未触发" };

    const engineCardsHtml = engines.map(e => {
      const sm = statusMeta(e.status);
      const countText = e.errorCount > 0
        ? `${e.errorCount} 处错误${e.warningCount > 0 ? ` · ${e.warningCount} 警告` : ""}`
        : e.warningCount > 0
          ? `${e.warningCount} 处提示`
          : sm.text;
      return `<div class="dossier-engine-card ${sm.cls}">
        <span class="dossier-eng-ic">${ic(sm.icon, 12)}</span>
        <div class="dossier-eng-copy">
          <strong>${esc(e.label)}</strong>
          <code>${esc(e.rule)}</code>
        </div>
        <span class="dossier-eng-stat">${esc(countText)}</span>
      </div>`;
    }).join("");

    const ls = audit.ledgerStats && typeof audit.ledgerStats === "object" ? audit.ledgerStats : null;
    const marketDataCount = ls ? (Number(ls.quotes || 0) + Number(ls.intel || 0) + Number(ls.financials || 0) + Number(ls.macro || 0)) : 0;
    const verifiedLinksCount = ls ? (Number(ls.verifiedUrls || 0) + Number(ls.verifiedDois || 0)) : 0;
    const ledgerHtml = ls
      ? `<div class="dossier-ledger-grid">
          <div class="dossier-kpi"><small>确定性算力核算</small><strong>${esc(Number(ls.computations || 0))}</strong><span>finance / calculate</span></div>
          <div class="dossier-kpi"><small>实证计量模型</small><strong>${esc(Number(ls.empiricalModels || 0))}</strong><span>回归 / 因果 / 资产定价</span></div>
          <div class="dossier-kpi"><small>实时行情 / 财报</small><strong>${esc(marketDataCount)}</strong><span>行情 ${esc(Number(ls.quotes || 0) + Number(ls.intel || 0))} · 财报宏观 ${esc(Number(ls.financials || 0) + Number(ls.macro || 0))}</span></div>
          <div class="dossier-kpi"><small>核验原链接 / DOI</small><strong>${esc(verifiedLinksCount)}</strong><span>${esc(Number(ls.verifiedUrls || 0))} 链接 · ${esc(Number(ls.verifiedDois || 0))} DOI</span></div>
        </div>`
      : `<p class="dossier-empty-note">当前历史记录仅包含程序化审计摘要，不含细粒度 FactLedger 计数。</p>`;

    const samples = Array.isArray(audit.errorSamples) ? audit.errorSamples.filter(Boolean).slice(0, 8) : [];
    const samplesHtml = samples.length
      ? `<section class="dossier-section">
          <div class="dossier-sec-head"><h4>待复核明细样本</h4><span class="dossier-sec-stat">${esc(samples.length)} 条</span></div>
          <ul class="dossier-samples">${samples.map(item => {
            if (typeof item === "string") return `<li><span>${esc(item)}</span></li>`;
            const rule = item.rule ? `<code>${esc(item.rule)}</code>` : "";
            const line = item.line != null ? `<small>L${esc(item.line)}</small>` : "";
            const msg = String(item.message || item.detail || item.text || JSON.stringify(item));
            return `<li>${rule}${line}<span>${esc(msg)}</span></li>`;
          }).join("")}</ul>
        </section>`
      : "";

    const skillsHtml = renderSkillPills(m.skills);
    const blueprintHtml = renderBlueprintStrip(m.blueprint || audit.blueprint, { inDossier: true });
    const canXlsxExport = Boolean(findDossierXlsxSource(m));
    const canRepExport = typeof FinFiles?.exportReplicationCode === "function" || Number(ls?.empiricalModels || 0) > 0 || Boolean(audit.certificate?.empiricalModels?.length);
    const certFingerprint = audit.certificate?.fingerprint ? `<code class="dossier-fp" title="审计证据链确定性指纹">#${esc(String(audit.certificate.fingerprint).slice(0, 12))}</code>` : "";
    const msgUsage = normalizeUsageTelemetry(m?.usage);
    const dossierCacheHtml = msgUsage && (msgUsage.promptTokens > 0 || msgUsage.cachedTokens > 0)
      ? `<span class="dossier-cache-pill" data-dossier-cache title="${esc(`KV 缓存命中 ${API.formatTokens(msgUsage.cachedTokens)} / 总输入 ${API.formatTokens(msgUsage.promptTokens)} tok${msgUsage.compactions ? ` · 纪元压缩 ${msgUsage.compactions} 次` : ""}`)}">${ic("sparkle", 11)}<span>KV 缓存 ${Math.round(msgUsage.hitRate * 100)}%</span></span>`
      : "";
    const bodyHtml = `<div class="dossier-root">
      <div class="dossier-hero ${audit.passed ? "is-pass" : "is-warn"}">
        <div class="dossier-hero-top">
          <span class="dossier-verdict-pill">${ic(audit.passed ? "check" : "alert", 13)}<span>${audit.passed ? "审计通过" : "审计提示"}</span></span>
          <h3>${esc(headline)}</h3>
          ${dossierCacheHtml}
          ${certFingerprint}
        </div>
        ${audit.summary ? `<p class="dossier-summary">${esc(audit.summary)}</p>` : ""}
        <div class="dossier-meta-row">
          <span class="dossier-meta-chip">${ic("shield", 12)}<b>质检角色</b><em>${esc(criticLabel)}</em></span>
          <span class="dossier-meta-chip">${ic("steps", 12)}<b>自动修补</b><em>${repairs > 0 ? `已修补 ${repairs} 轮` : "一次通过 (0 轮)"}</em></span>
          <span class="dossier-meta-chip">${ic("checklist", 12)}<b>核验结论</b><em>${esc(totalErrors)} 错 · ${esc(totalWarnings)} 提示</em></span>
        </div>
        ${skillsHtml ? `<div class="dossier-skills-row"><small>已激活领域技能</small>${skillsHtml}</div>` : ""}
      </div>
      ${blueprintHtml}
      <section class="dossier-section">
        <div class="dossier-sec-head"><h4>${esc(engines.length)} 引擎确定性审计矩阵</h4><span class="dossier-sec-stat ${passCount === activeCount ? "is-pass" : ""}">${esc(passCount)}/${esc(activeCount)} 通过</span></div>
        <div class="dossier-engine-grid">${engineCardsHtml}</div>
      </section>
      <section class="dossier-section">
        <div class="dossier-sec-head"><h4>FactLedger 证据链溯源</h4><span class="dossier-sec-stat">零黑盒可核验</span></div>
        ${ledgerHtml}
      </section>
      ${samplesHtml}
      <div class="dossier-foot">
        <div class="dossier-foot-primary">
          <button type="button" class="dossier-cert-btn" data-export-cert="${esc(idx)}">${ic("download", 13)}<span>导出审计证书 (.json)</span></button>
          ${canXlsxExport ? `<button type="button" class="dossier-xlsx-btn" data-export-model-xlsx="${esc(idx)}">${ic("table", 13)}<span>导出公式 Excel (.xlsx)</span></button>` : ""}
        </div>
        ${canRepExport ? `<div class="dossier-rep-group" aria-label="导出复现代码">
          <small>导出复现代码</small>
          <button type="button" class="dossier-rep-pill" data-export-rep="stata" data-msg-idx="${esc(idx)}">Stata .do</button>
          <button type="button" class="dossier-rep-pill" data-export-rep="r" data-msg-idx="${esc(idx)}">R .R</button>
          <button type="button" class="dossier-rep-pill" data-export-rep="py" data-msg-idx="${esc(idx)}">Python .py</button>
        </div>` : ""}
      </div>
    </div>`;

    modalKind = "audit";
    dialog("Harness 审校与证据链报告", "shield", bodyHtml);
  }

  function answerBriefHtml(m) { return U.renderBrief(m.brief, m); }

  function workingCardHtml(job) {
    const pm = PHASE_META[job.phase] || PHASE_META.think;
    const stepDots = job.trace.slice(-10).map(t => `<i class="step-dot is-${esc(t.state)}" title="${esc(t.label)}"></i>`).join("");
    const skillsHtml = renderSkillPills(job.skills, { live: true });
    const bpHtml = renderBlueprintStrip(job.blueprint);
    const filesHtml = workFilesHtml(job.delivered);
    const planHtml = workPlanHtml(job.plan, true);
    const steerHtml = workSteeringHtml(job.steered);
    const wide = Boolean(planHtml || filesHtml || bpHtml || steerHtml);
    return `<div class="working-card ${wide ? "has-plan" : ""}" role="status" data-working-card data-phase="${esc(job.phase || "think")}">
      <div class="working-main-row">
        ${animEnabled
          ? `<button type="button" class="work-stage-btn" data-act="boop-stage" title="点击逗一下折纸小鸟" data-stage-slot>${A.workStage(job.phase || "think")}</button>`
          : `<div class="working-mini-bird">${A.bird(true)}</div>`}
        <div class="working-body">
          <div class="working-top">
            <span class="phase-pill is-${esc(job.phase || "think")}" data-phase-badge>${esc(pm.badge)}</span>
            <span data-parallel-slot>${parallelBadgeHtml(job.parallelWave)}</span>
            <span class="working-step" data-live-step>${esc(job.label)}</span>
            <button type="button" class="work-anim-toggle" data-act="toggle-anim" title="${animEnabled ? "收起二维动画" : "播放二维动画"}">${ic("sparkle", 13)}<span>${animEnabled ? "动画开" : "动画关"}</span></button>
          </div>
          <div class="working-sub">
            <span data-live-meta>${esc(job.meta || pm.hint)}</span>
            <span class="step-dots" data-step-dots>${stepDots}</span>
          </div>
          <div data-work-skills>${skillsHtml}</div>
        </div>
      </div>
      <div data-work-blueprint>${bpHtml}</div>
      <div data-work-plan>${planHtml}</div>
      <div data-work-files>${filesHtml}</div>
      <div data-work-steering>${steerHtml}</div>
    </div>`;
  }

  function answer(m, i) {
    try {
      const src = (m.sources || []).map(s => { const href = s.url && safeHref(s.url); return href ? `<a target="_blank" rel="noreferrer" href="${href}">${esc(s.label)} ${ic("diagonal", 12)}</a>` : `<span>${esc(s.label)}</span>`; }).join("");
      const outs = m.outputs || [];
      const files = m.files || [];
      const totalProduced = outs.length + files.length;
      const primaryOut = outs.find(o => o.role === "primary") || outs.at(-1);
      const primaryFile = files.find(f => f.role === "primary") || files.at(-1);
      const fileButtonsHtml = files.length
        ? files.slice(0, 4).map(f => `<button type="button" data-dl-file="${esc(f.id)}" data-dl-fmt="${esc(f.format || "md")}" class="artifact-link">${ic("paper", 15)} ${esc(f.name)} ${ic("download", 14)}</button>${f === primaryFile && ["md", "txt", "html"].includes(f.format) ? `<button type="button" data-dl-file="${esc(f.id)}" data-dl-fmt="docx" class="artifact-link">${ic("download", 14)} Word 版</button><button type="button" data-dl-file="${esc(f.id)}" data-dl-fmt="html" class="artifact-link">${ic("printer", 14)} 研报打印版</button>` : ""}${f === primaryFile ? `<button type="button" data-preview-file="${esc(f.id)}" class="artifact-link is-split-cta">${ic("split", 14)} 分屏预览</button>` : ""}`).join("")
        : (m.document ? `<button data-preview-doc="${i}" class="artifact-link is-split-cta">${ic("split", 14)} 分屏预览</button><button data-doc="${i}" class="artifact-link">${ic("paper", 15)} ${esc(m.document.name)} ${ic("download", 14)}</button><button data-doc-docx="${i}" class="artifact-link">${ic("download", 14)} Word 版</button>` : "");
      const ctxBadge = m.contextStats ? ` · ${m.contextStats.label}(${Math.round(m.contextStats.pct)}%)` : "";
      const debateHtml = U.renderDebate(m.debate);
      const chartsHtml = Array.isArray(m.charts) && m.charts.length ? m.charts.map(c => U.renderChart(c)).filter(Boolean).join("") : "";
      const planHtml = planAuditHtml(m.plan);
      const auditBadge = renderAuditBadge(m.audit, i);
      const skillsHtml = renderSkillPills(m.skills);
      const hasRepBtn = Number(m.audit?.ledgerStats?.empiricalModels || 0) > 0 || Boolean(m.audit?.certificate?.empiricalModels?.length) || typeof FinFiles?.exportReplicationCode === "function";
      return `<article class="desk-answer" data-answer-idx="${i}"><div class="answer-by">${A.bird(true)}<b>Findex</b><small>${esc((m.model || m.answer?.model || "") + ctxBadge)}</small>${auditBadge}${skillsHtml}</div>${answerBriefHtml(m)}${debateHtml}${chartsHtml}<div class="desk-prose">${U.renderProse(messageText(m))}</div>
        ${src ? '<div class="desk-sources">' + src + '</div>' : ""}${planHtml}${traceHtml(m.trace)}
        <div class="answer-actions">${fileButtonsHtml}
        ${primaryOut ? `<button data-csv="${esc(primaryOut.entryId)}" class="artifact-link">${ic("table", 15)} ${esc(primaryOut.name)}.csv ${ic("download", 14)}</button>` : ""}
        ${totalProduced > 1 ? `<button type="button" data-act="open-files" class="artifact-link">${ic("folder", 14)} 管理全部 ${totalProduced} 份产物 ${ic("arrow", 12)}</button>` : ""}
        ${m.recipes?.length ? `<button data-recipe="${i}" class="artifact-link">${ic("steps", 15)} 模型复核文件 ${ic("download", 14)}</button>` : ""}
        <button class="desk-icon" data-copy="${i}" title="复制回答" aria-label="复制回答">${ic("copy", 15)}</button><button class="desk-icon" data-note="${i}" title="导出答复 (.md)" aria-label="导出答复">${ic("download", 15)}</button><button class="desk-icon desk-icon-tex" data-latex="${i}" title="导出 Overleaf LaTeX 手稿 (.tex)" aria-label="导出 Overleaf LaTeX 手稿">${ic("paper", 13)}<span>.tex</span></button>${hasRepBtn ? `<button class="desk-icon desk-icon-tex" data-replication="stata" data-msg-idx="${i}" title="导出 Stata 复现代码 (.do)（审计报告内可选 Stata / R / Python）" aria-label="导出复现代码">${ic("steps", 13)}<span>复现代码</span></button>` : ""}<button class="desk-icon" data-tearsheet="${i}" title="导出机构研报打印版 (.html)" aria-label="导出机构研报打印版">${ic("printer", 15)}</button>${m.retry && i === active.messages.length - 1 ? '<button class="retry" data-act="retry">重试</button>' : ""}</div></article>`;
    } catch (err) {
      console.error("[Findex] answer render error:", err);
      return `<article class="desk-answer"><div class="answer-by">${A.bird(true)}<b>Findex</b><small>安全回退视图</small></div><div class="error-boundary-card"><p>该条历史消息渲染时遇到异常（${esc(err?.message || "格式异常")}），已切换为纯文本保留正文与附件。</p><pre>${esc(messageText(m))}</pre></div></article>`;
    }
  }

  function thread() {
    const job = pending();
    return `<div class="thread-shell">
      <div class="toc-host" data-toc-host></div>
      <section class="turns">${active.messages.map((m, i) => m.role === "user" ? `<div class="user-turn">${esc(m.text)}${m.attachments?.length ? `<div class="user-files">${m.attachments.length <= 3 ? m.attachments.map(esc).join(" · ") : esc(m.attachments.slice(0, 2).join(" · ")) + ` 等 ${m.attachments.length} 份文件`}</div>` : ""}</div>` : answer(m, i)).join("")}
        ${job ? workingCardHtml(job) : ""}
      </section>
      <div class="thread-compose">${composer()}</div>
    </div>`;
  }

  /* ---------- Sub-Pages: #market, #data Visual Vault, #history Editorial Timeline ---------- */
  function listFiles(selectable = false) {
    return [...catalog.values()].map(e => {
      const ref = active.refs.find(r => r.entryId === e.id);
      return `<div class="library-line"><span class="file-sign">${ic(e.meta?.deskText ? "paper" : "table", 18)}</span><div><b>${esc(e.name)}</b><small>${esc(e.format)} · ${e.rowCount.toLocaleString()} ${e.meta?.deskText ? "段" : "行 · " + e.columns.length + " 列"}</small></div>
        <button type="button" data-pick-file="${esc(e.id)}" aria-label="${ref ? "移除" : "附加"} ${esc(e.name)}" aria-pressed="${!!ref}">${ic(ref ? "check" : "plus", 15)}${ref ? "已附加" : selectable ? "附加" : "用于对话"}</button></div>`;
    }).join("") || `<div class="empty-scene-wrap ${selectable ? "is-compact" : ""}">${A.emptyScene ? A.emptyScene("data") : ""}<strong>资料库为空</strong><p>可添加表格、Stata 数据或 Word / Markdown 文本材料。</p></div>`;
  }

  function renderVaultSampleHtml(e) {
    const rows = vaultSamples.get(e.id);
    if (!rows) return '<p class="vault-sample-loading">正在读取前 5 行样本…</p>';
    if (!rows.length) return '<p class="vault-sample-loading">暂无可预览数据行。</p>';
    const cols = (e.columns || []).slice(0, 7);
    return `<div class="table-scroll"><table class="results dense"><thead><tr>${cols.map(c => `<th>${esc(c)}</th>`).join("")}${e.columns.length > 7 ? "<th>…</th>" : ""}</tr></thead><tbody>${rows.map(r => `<tr>${cols.map((c, ci) => `<td>${esc(Array.isArray(r) ? r[ci] : r?.[c])}</td>`).join("")}${e.columns.length > 7 ? "<td>…</td>" : ""}</tr>`).join("")}</tbody></table></div>`;
  }

  function dataPage() {
    const entries = [...catalog.values()];
    const selCount = [...vaultSelected].filter(id => catalog.has(id)).length;
    const cards = entries.length
      ? `<div class="vault-grid">${entries.map(e => {
          const ref = active.refs.find(r => r.entryId === e.id);
          const checked = vaultSelected.has(e.id);
          const expanded = vaultExpanded.has(e.id);
          const isText = Boolean(e.meta?.deskText);
          const cols = Array.isArray(e.columns) ? e.columns : [];
          return `<article class="vault-card ${checked ? "is-selected" : ""}">
            <div class="vault-card-top">
              <label class="vault-check"><input type="checkbox" data-vault-check="${esc(e.id)}" ${checked ? "checked" : ""}><span></span></label>
              <span class="file-sign">${ic(isText ? "paper" : "table", 17)}</span>
              <div class="vault-card-title"><strong title="${esc(e.name)}">${esc(e.name)}</strong><small>${esc(e.format || "CSV")} · ${e.rowCount.toLocaleString()} ${isText ? "段" : "行 × " + cols.length + " 列"}</small></div>
              <span class="vault-fmt-badge">${esc(String(e.format || "DATA").toUpperCase())}</span>
            </div>
            ${cols.length ? `<div class="vault-cols">${cols.slice(0, 6).map(c => `<span class="vault-col-pill">${esc(c)}</span>`).join("")}${cols.length > 6 ? `<span class="vault-col-more">+${cols.length - 6}</span>` : ""}</div>` : ""}
            <div class="vault-card-foot">
              <button type="button" class="file-mini-btn" data-vault-sample="${esc(e.id)}" aria-expanded="${expanded}">${ic(expanded ? "collapse" : "eye", 12)} ${expanded ? "收起样本" : "前 5 行样本"}</button>
              <div class="vault-card-right">
                ${!isText ? `<button type="button" class="file-mini-btn" data-csv="${esc(e.id)}">${ic("download", 12)} CSV</button>` : ""}
                <button type="button" class="file-mini-btn ${ref ? "is-accent" : ""}" data-pick-file="${esc(e.id)}">${ic(ref ? "check" : "plus", 12)} ${ref ? "已附加" : "用于对话"}</button>
              </div>
            </div>
            ${expanded ? `<div class="vault-sample-box" data-vault-box="${esc(e.id)}">${renderVaultSampleHtml(e)}</div>` : ""}
          </article>`;
        }).join("")}</div>`
      : `<div class="empty-scene-wrap">${A.emptyScene ? A.emptyScene("data") : ""}<strong>资料金库为空</strong><p>导入 CSV、Excel、Stata .dta 或 Word / Markdown 文档（也可直接拖入任意页面），全部在本机安全解析与分块存储。</p></div>`;

    return `<div class="desk-page desk-page-wide">
      <div class="page-title">
        <div class="page-title-stack"><h1>资料金库</h1><small>${entries.length ? `已在本机安全索引 ${entries.length} 份数据集与研究资料` : "本机解析 · 零上传原表 · 可一键载入内置《金融计量学》教学数据集"}</small></div>
        <div class="page-title-actions">
          ${selCount ? `<button type="button" class="new-small is-primary" data-act="vault-start">${ic("sparkle", 14)} 携所选 ${selCount} 份表开启研究 ↗</button>` : ""}
          <button type="button" class="new-small" data-sample-pack="did_panel" title="载入 A 股企业准自然实验面板 (320 行)">${ic("table", 14)} 教学面板 (DID)</button>
          <button type="button" class="new-small" data-sample-pack="ff3_pricing" title="载入 Fama-French 三因子与投资组合月度序列 (120 期)">${ic("table", 14)} 因子定价 (FF3)</button>
          <button type="button" class="new-small" data-sample-pack="vol_coint" title="载入厚尾日收益率与期现协整序列 (360 期)">${ic("table", 14)} 波动率与协整</button>
          <button type="button" class="new-small" data-act="upload">${ic("plus", 15)} 导入文件</button>
        </div>
      </div>
      <div data-file-list>${cards}</div>
    </div>`;
  }

  function markets() {
    if (ST()?.renderMarketTerminal) {
      return `<div class="desk-page desk-page-wide">
        <div class="page-title">
          <div class="page-title-stack"><h1>行情终端</h1><small>全球指数 · A/港/美股即时检索与多周期走势图</small></div>
          <div class="page-title-actions"><button type="button" class="new-small" data-act="refresh">${ic("refresh", 14)} 刷新报价</button></div>
        </div>
        <div data-mterm-host>${ST().renderMarketTerminal({ ...marketState, quotes })}</div>
      </div>`;
    }
    return `<div class="desk-page"><div class="page-title"><h1>市场行情</h1><button class="new-small" data-act="refresh">${ic("refresh", 15)} 刷新</button></div><nav class="market-tabs">${[["core", "概览"], ["cn", "沪港深"], ["global", "全球指数"], ["comm", "商品与汇率"], ["crypto", "数字资产"]].map(([k, v]) => `<button data-filter="${k}" aria-pressed="${k === filter}">${v}</button>`).join("")}</nav><div class="market-table" data-market-table>${marketTable()}</div></div>`;
  }
  function marketAssets() { return FinMarket.homeAssets.filter(a => filter === "core" ? a.core : a.cat === filter); }
  function marketTable() { return marketAssets().map(a => { const d = quotes.get(a.id); return `<button class="market-list-row" data-quote="${a.id}"><div><b>${esc(a.name)}</b><small>${esc(a.code)}</small></div><div>${d?.price != null ? esc((a.prefix || "") + U.num(d.price, a.digits)) : "—"}</div><div class="${d?.dayChangePct >= 0 ? "rise" : "fall"}">${d?.dayChangePct != null ? U.pct(d.dayChangePct) : "—"}</div><small>${esc(quoteInfo(d))}</small>${ic("diagonal", 15)}</button>`; }).join(""); }

  function renderTimelineBody() {
    const q = historyQuery.trim().toLowerCase();
    const convs = sessions.filter(s => s.messages?.length && (!q || (s.title || "").toLowerCase().includes(q) || s.messages.some(m => messageText(m).toLowerCase().includes(q))));
    const past = U.read("history", []).filter(r => r.type !== "chat" && (!q || (r.title || "").toLowerCase().includes(q)));
    if (!convs.length && !past.length) {
      return q
        ? '<p class="empty-files">没有匹配该关键词的历史对话。</p>'
        : `<div class="empty-scene-wrap">${A.emptyScene ? A.emptyScene("history") : ""}<strong>尚无研究记录</strong><p>发起对话后，所有机构研报、数据血缘与核验清单都将按时间线自动归档于此。</p></div>`;
    }
    const now = new Date();
    const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const startYesterday = startToday - 86400000;
    const startWeek = startToday - 7 * 86400000;
    const groups = [
      { key: "today", label: "今天", items: [] },
      { key: "yesterday", label: "昨天", items: [] },
      { key: "week", label: "近 7 天", items: [] },
      { key: "older", label: "更早", items: [] }
    ];
    for (const s of convs) {
      const ts = Number(s.time) || 0;
      if (ts >= startToday) groups[0].items.push(s);
      else if (ts >= startYesterday) groups[1].items.push(s);
      else if (ts >= startWeek) groups[2].items.push(s);
      else groups[3].items.push(s);
    }
    const fmtClock = ts => {
      if (!ts) return "";
      const d = new Date(ts);
      const pad = n => String(n).padStart(2, "0");
      return ts >= startToday ? `${pad(d.getHours())}:${pad(d.getMinutes())}` : `${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    };
    const sections = groups.filter(g => g.items.length).map(g => `
      <section class="timeline-group">
        <div class="timeline-group-head"><span>${g.label}</span><small>${g.items.length} 条</small></div>
        <div class="timeline-list">
          ${g.items.map(s => {
            const turns = Math.ceil((s.messages?.length || 0) / 2);
            const fCount = (s.files?.length || 0) + (s.refs?.length || 0);
            return `<div class="timeline-row">
              <button type="button" class="timeline-main" data-thread="${esc(s.id)}">
                <span class="timeline-time">${esc(fmtClock(s.time))}</span>
                <span class="timeline-title">${esc(s.title || "未命名对话")}</span>
                <span class="timeline-badges">
                  <span>${turns} 轮</span>
                  ${fCount ? `<span>${fCount} 份资料</span>` : ""}
                </span>
                ${ic("arrow", 14)}
              </button>
              <button type="button" class="timeline-del" data-del-thread="${esc(s.id)}" title="删除对话" aria-label="删除对话">${ic("trash", 14)}</button>
            </div>`;
          }).join("")}
        </div>
      </section>`).join("");

    const archivedHtml = past.length
      ? `<section class="timeline-group"><div class="timeline-group-head"><span>归档笔记</span><small>${past.length} 条</small></div>${past.map(r => `<details class="archive-record"><summary>${esc(r.title || "已保存的任务")}</summary><div class="desk-prose">${U.renderProse(clipText(r.snapshot?.draft || r.summary || r.detail || "", 24000))}</div></details>`).join("")}</section>`
      : "";
    return sections + archivedHtml;
  }

  function historyPage() {
    return `<div class="desk-page">
      <div class="page-title">
        <div class="page-title-stack"><h1>对话时间轴</h1><small>按研究日期自动归档 · 支持即时检索与管理</small></div>
        <div class="timeline-search-wrap">${ic("search", 14)}<input type="search" data-history-search value="${esc(historyQuery)}" placeholder="搜索标题或正文…" aria-label="搜索历史对话"></div>
      </div>
      <div data-history-body>${renderTimelineBody()}</div>
    </div>`;
  }

  function clipText(t, n) { return String(t || "").slice(0, n); }

  /* ---------- Post-Render Widget Mounts (QuickCalc, MarketTerminal, Answer Enhancers, TOC) ---------- */
  function mountPostRender() {
    mtermHandle?.cleanup?.(); mtermHandle = null;
    calcHandle?.cleanup?.(); calcHandle = null;
    const tools = ST();
    if (view === "home" && homeDock === "calc" && tools?.bindQuickCalc) {
      const host = app.querySelector("[data-qcalc-host]");
      if (host) {
        calcHandle = tools.bindQuickCalc(host, {
          notify,
          onTabChange: tab => { calcTab = tab; U.write("calcTab", tab); },
          onSendToChat: prompt => {
            drafts.set(active.id, prompt);
            const ta = app.querySelector("[data-input]");
            if (ta) {
              ta.value = prompt;
              const send = app.querySelector('[type="submit"].send-key');
              if (send) send.disabled = !prompt.trim() || uploading;
              updateContextPill();
              ta.focus();
              ta.scrollIntoView({ behavior: "smooth", block: "center" });
            }
            notify("已带入测算参数，按 Enter 即可深度分析");
          }
        });
      }
    }
    if (view === "market" && tools?.bindMarketTerminal) {
      const host = app.querySelector("[data-mterm-host]");
      if (host) {
        mtermHandle = tools.bindMarketTerminal(host, {
          quotes,
          notify,
          onFilterChange: f => { marketState.filter = f; filter = f; },
          onRefresh: () => void refreshQuotes(true),
          onAnalyzeSymbol: (asset, quote, suggestedPrompt) => {
            if (typeof suggestedPrompt === "string" && suggestedPrompt.trim()) {
              preset(suggestedPrompt.trim());
              return;
            }
            if (typeof asset === "string") {
              preset(typeof quote === "string" && quote.length > 10 ? quote : `请为 ${asset} 撰写一份机构级深度研报，包含最新行情与估值分位、多空辩论、趋势图表与风控触发条件。`);
              return;
            }
            const name = asset?.name || asset?.short || asset?.code || asset?.id || "目标资产";
            const code = asset?.code && asset.code !== name ? `（${asset.code}）` : "";
            const px = quote?.price != null ? `，当前最新报价 ${quote.price}${quote.quoteDate ? `（${quote.quoteDate}）` : ""}` : "";
            preset(`请为 ${name}${code} 撰写一份机构级投委会研报${px}：包含行情趋势与估值分位评估、多空核心论点辩论、财务/基本面关键图表及风控触发条件。`);
          }
        });
      }
    }
    if (view === "thread") {
      if (tools?.enhanceAnswerEl) {
        app.querySelectorAll(".desk-answer").forEach(el => tools.enhanceAnswerEl(el, { notify }));
      }
      const prevEl = app.querySelector("[data-split-preview-body]");
      if (prevEl && tools?.enhanceAnswerEl) tools.enhanceAnswerEl(prevEl, { notify });
      mountTocRail();
    }
  }

  function mountTocRail() {
    const host = app.querySelector("[data-toc-host]");
    if (!host) return;
    const answers = [...app.querySelectorAll(".desk-answer")];
    if (!answers.length) { host.innerHTML = ""; return; }
    const tools = ST();
    let items = [];
    for (let i = answers.length - 1; i >= 0; i--) {
      const extracted = tools?.extractToc ? tools.extractToc(answers[i]) : extractTocFallback(answers[i]);
      if (extracted.length >= 3) { items = extracted; break; }
    }
    if (items.length < 3) { host.innerHTML = ""; return; }
    host.innerHTML = `<nav class="toc-rail ${tocOpen ? "is-open" : ""}" aria-label="报告章节目录">
      <button type="button" class="toc-toggle" data-act="toggle-toc" aria-expanded="${tocOpen}">${ic("checklist", 13)}<span>目录 · ${items.length} 节</span>${ic(tocOpen ? "collapse" : "expand", 12)}</button>
      ${tocOpen ? `<ol class="toc-list">${items.map(it => `<li class="toc-lvl-${it.level}"><button type="button" data-toc-jump="${esc(it.id)}">${esc(it.text)}</button></li>`).join("")}</ol>` : ""}
    </nav>`;
  }

  function extractTocFallback(articleEl) {
    const hs = [...articleEl.querySelectorAll(".desk-prose h2, .desk-prose h3, .desk-prose h4.prose-h")];
    return hs.map((h, idx) => {
      if (!h.id) h.id = "sec-" + idx + "-" + Math.random().toString(36).slice(2, 6);
      return { id: h.id, level: h.tagName === "H2" ? 2 : 3, text: (h.textContent || "").trim() };
    }).filter(x => x.text);
  }

  function render() {
    const focused = document.activeElement?.matches("[data-input]");
    app.innerHTML = shell();
    const root = app.querySelector("#desk-view");
    try {
      root.innerHTML = view === "home" ? home() : view === "thread" ? thread() : view === "data" ? dataPage() : view === "market" ? markets() : historyPage();
    } catch (err) {
      console.error("[Findex] view render error:", err);
      root.innerHTML = `<div class="thread-shell"><div class="error-boundary-card"><strong>页面渲染遇到异常，已自动恢复输入区</strong><p>${esc(err?.message || "未知错误")}。右侧交付文件仍可正常预览与下载。</p><button type="button" class="new-small" data-act="new">${ic("new", 15)} 开启新对话</button></div><div class="thread-compose">${composer()}</div></div>`;
    }
    mountPostRender();
    if (slashOpen) positionSlashPopover();
    if (focused) focusInput();
    if ((view === "home" && homeDock === "market") || view === "market") void refreshQuotes(false);
    document.title = (view === "thread" ? active.title + " · " : "") + "Findex";
  }

  function updateQuotes() {
    const strip = app.querySelector("[data-quotes]");
    if (strip) strip.innerHTML = FinMarket.homeAssets.filter(a => a.core).map(sparkCardHtml).join("");
    const table = app.querySelector("[data-market-table]");
    if (table) table.innerHTML = marketTable();
    if (view === "market" && mtermHandle?.updateQuotes) {
      mtermHandle.updateQuotes(quotes);
    }
  }

  async function refreshQuotes(force) {
    if (document.hidden || marketBusy) return;
    const assets = view === "home" ? FinMarket.homeAssets.filter(a => a.core) : view === "market" ? FinMarket.homeAssets : [];
    if (!assets.length || (!force && Date.now() - lastQuotes < 18000 && assets.every(a => quotes.has(a.id)))) return;
    marketBusy = true; lastQuotes = Date.now();
    try {
      await Promise.allSettled(assets.map(async a => {
        const d = await FinMarket.get(a.id, 1, force, a.cat === "comm");
        if (d) quotes.set(a.id, d);
        else if (quotes.has(a.id)) quotes.set(a.id, { ...quotes.get(a.id), stale: true });
        updateQuotes();
      }));
    } finally {
      marketBusy = false; updateQuotes();
    }
  }

  async function library() {
    catalog.clear();
    for (const e of await FinStore.catalog()) catalog.set(e.id, e);
    if (view === "data") render();
    else updateFilesPane();
  }

  function addRef(s, e, meta = {}) {
    const old = s.refs.find(r => r.entryId === e.id); if (old) return old;
    const r = {
      entryId: e.id, handle: "T" + (++s.seq), name: e.name, rows: e.rowCount, cols: e.columns.length,
      kind: meta.kind || "raw", stage: meta.stage || "00 原始输入", role: meta.role || "raw",
      parents: meta.parents || [], provenance: meta.provenance || "用户导入的原始资料"
    };
    s.refs.push(r); return r;
  }

  function buildSamplePackCsv(packId) {
    let s = 20261218 >>> 0;
    const rnd = () => { s = (Math.imul(1664525, s) + 1013904223) >>> 0; return s / 4294967296; };
    const rnorm = () => Math.sqrt(-2 * Math.log(Math.max(1e-9, rnd()))) * Math.cos(2 * Math.PI * rnd());
    if (packId === "ff3_pricing") {
      const lines = ["month,mkt_rf,smb,hml,rf,port_small_val,port_small_gro,port_big_val,port_big_gro"];
      for (let t = 0; t < 120; t++) {
        const yr = 2016 + Math.floor(t / 12), mo = String((t % 12) + 1).padStart(2, "0");
        const mkt = Number((0.65 + 4.8 * rnorm()).toFixed(4));
        const smb = Number((0.32 + 3.1 * rnorm()).toFixed(4));
        const hml = Number((0.38 + 2.9 * rnorm()).toFixed(4));
        const rf = 0.20;
        const pSV = Number((rf + 0.18 + 1.08 * mkt + 0.85 * smb + 0.65 * hml + 1.6 * rnorm()).toFixed(4));
        const pSG = Number((rf - 0.12 + 1.15 * mkt + 0.82 * smb - 0.55 * hml + 1.8 * rnorm()).toFixed(4));
        const pBV = Number((rf + 0.06 + 0.95 * mkt - 0.35 * smb + 0.58 * hml + 1.3 * rnorm()).toFixed(4));
        const pBG = Number((rf + 0.02 + 1.02 * mkt - 0.40 * smb - 0.48 * hml + 1.2 * rnorm()).toFixed(4));
        lines.push(`${yr}-${mo},${mkt},${smb},${hml},${rf},${pSV},${pSG},${pBV},${pBG}`);
      }
      return {
        name: "china_ff3_portfolios.csv",
        csv: lines.join("\n"),
        prompt: "请对已附加的 china_ff3_portfolios.csv（120 个月度观测）执行资产定价实证检验：1) 报告四组规模-账面市值比组合的描述性统计；2) 估计 Fama-French 三因子时间序列回归（含 Newey-West HAC 标准误）并输出 GRS 联合定价检验；3) 生成规范三线回归表与 Stata .do 复现代码。"
      };
    }
    if (packId === "vol_coint") {
      const lines = ["day,ret_pct,mkt_ret_pct,spot_log,futures_log,volume_yi"];
      let h = 1.4, prevE = 0, rw = 8.20, uEq = 0;
      for (let t = 1; t <= 360; t++) {
        h = 0.08 + (0.07 + (prevE < 0 ? 0.18 : 0)) * prevE * prevE + 0.82 * h;
        const z = (rnorm() + 0.35 * (rnd() < 0.06 ? rnorm() * 2.4 : 0));
        const e = Math.sqrt(h) * z;
        prevE = e;
        const mkt = Number((0.03 + 1.1 * rnorm()).toFixed(4));
        const ret = Number((0.04 + 0.45 * mkt + e).toFixed(4));
        rw += 0.0005 + 0.012 * rnorm();
        uEq = 0.72 * uEq + 0.006 * rnorm();
        const spot = Number(rw.toFixed(5));
        const fut = Number((0.015 + 1.0 * rw + uEq).toFixed(5));
        const vol = Number((12 + 6 * Math.abs(e) + 3 * rnd()).toFixed(3));
        lines.push(`${t},${ret},${mkt},${spot},${fut},${vol}`);
      }
      return {
        name: "index_vol_coint_daily.csv",
        csv: lines.join("\n"),
        prompt: "请基于已附加的 index_vol_coint_daily.csv（T=360 日频数据）完成波动率与多变量协整实证：1) 调用 timeseries 估计 GJR-GARCH(1,1)（对比正态与 Student-t 厚尾分布及 QML 稳健标准误）与 EGARCH(1,1)，验证相反杠杆效应符号约定与 1% VaR；2) 对 spot_log 与 futures_log 执行 Johansen 多变量协整秩检验与 Engle-Granger ECM 误差修正模型；3) 输出三线表与复现脚本。"
      };
    }
    const lines = ["firm_id,year,city_id,roa,did,first_treat,size,lev,cashflow,rd_ratio"];
    for (let i = 1; i <= 40; i++) {
      const firm = `F${String(i).padStart(3, "0")}`;
      const city = `C${String(((i - 1) % 10) + 1).padStart(2, "0")}`;
      const g = i <= 14 ? 2020 : (i <= 26 ? 2022 : 0);
      const alphaI = (i % 7 - 3) * 0.65;
      for (let yr = 2017; yr <= 2024; yr++) {
        const tauT = (yr - 2017) * 0.18;
        const size = Number((21.2 + 0.25 * (i % 5) + 0.08 * (yr - 2017) + 0.35 * rnorm()).toFixed(4));
        const lev = Number(Math.min(0.88, Math.max(0.12, 0.44 + 0.03 * (i % 4) + 0.06 * rnorm())).toFixed(4));
        const cf = Number((0.06 + 0.025 * rnorm()).toFixed(4));
        const rd = Number(Math.max(0, 2.4 + (g > 0 ? 0.4 : 0) + 0.8 * rnorm()).toFixed(4));
        const did = g > 0 && yr >= g ? 1 : 0;
        const te = did ? (1.35 + 0.25 * (yr - g)) : 0;
        const roa = Number((3.2 + alphaI + tauT + te + 0.42 * (size - 21) - 2.8 * lev + 4.5 * cf + 0.75 * rnorm()).toFixed(4));
        lines.push(`${firm},${yr},${city},${roa},${did},${g},${size},${lev},${cf},${rd}`);
      }
    }
    return {
      name: "corp_fin_did_panel.csv",
      csv: lines.join("\n"),
      prompt: "请对已附加的 corp_fin_did_panel.csv（40 家企业 × 2017–2024 年平衡面板，N=320）开展准自然实验因果识别研究：1) 汇报双向固定效应基准回归（reghdfe 嵌套聚类标准误）；2) 执行动态事件研究平行趋势检验（含 Rambachan-Roth HonestDiD 敏感性边界）；3) 鉴于存在 2020 与 2022 两个交错政策批次，补做 Goodman-Bacon 权重分解与 Callaway-Sant'Anna 异质性稳健估计，并输出顶刊三线表与 Stata 17 .do 复现代码。"
    };
  }

  async function loadBuiltinSamplePack(packId) {
    if (pending() || uploading) return;
    const pack = buildSamplePackCsv(packId);
    const file = new File([pack.csv], pack.name, { type: "text/csv" });
    await importFiles([file]);
    const loaded = [...catalog.values()].find(e => e.name === pack.name);
    if (loaded && !active.refs.some(r => r.entryId === loaded.id)) {
      addRef(active, loaded);
      save(active);
    }
    if (!active.messages.length && !(drafts.get(active.id) || "").trim()) {
      drafts.set(active.id, pack.prompt);
    }
    if (view === "data") {
      view = "home";
      location.hash = "#home";
    }
    render();
    focusInput();
    notify(`已载入离线教学数据集 ${pack.name} 并填入实证提示词`);
  }

  function attachmentDialog() {
    if (pending() || uploading) return;
    modalKind = "files";
    const sampleStrip = `<div class="sample-pack-strip" style="display:flex;flex-wrap:wrap;gap:6px;margin:8px 0 4px">
      <button type="button" class="file-mini-btn" data-sample-pack="did_panel">${ic("sparkle", 12)} 载入教学面板 (交错DID/reghdfe)</button>
      <button type="button" class="file-mini-btn" data-sample-pack="ff3_pricing">${ic("sparkle", 12)} 载入因子定价样本 (FF3/GRS)</button>
      <button type="button" class="file-mini-btn" data-sample-pack="vol_coint">${ic("sparkle", 12)} 载入波动率与协整样本 (GJR/Johansen)</button>
    </div>`;
    dialog("添加资料", "attach", `<button class="import-zone" data-act="upload">${ic("attach", 22)}<strong>选择文件导入</strong><small>CSV、Excel、Stata、JSON、Word、TXT、Markdown 等（也可直接拖放至任意页面）</small></button>${sampleStrip}<p class="share-note">文件在当前浏览器内本地解析与分块存储，仅字段结构、计算摘要和选取的文本节选用于模型分析。</p><div data-file-list>${listFiles(true)}</div>`);
  }

  function showMethods() {
    const cards = Object.values(FinDeskTools.methods).map(m => '<details class="archive-record"><summary>' + esc(m.name) + '</summary><p>' + esc(m.guide) + '</p>' + (m.source ? '<a target="_blank" rel="noreferrer" href="' + safeHref(m.source) + '">查看方法来源 ↗</a>' : '') + '</details>').join("");
    dialog("工作方法", "book", cards + '<p class="share-note">AERS 方法说明经中文适配。来源与许可见 <a href="https://github.com/brycewang-stanford/Auto-Empirical-Research-Skills" target="_blank" rel="noreferrer">AERS</a> · <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noreferrer">CC BY-SA 4.0</a>。</p>');
  }

  function pickFile(id) {
    const e = catalog.get(id); if (!e || pending()) return;
    const r = active.refs.find(x => x.entryId === id);
    if (r && (modal.open || view === "data")) active.refs = active.refs.filter(x => x !== r);
    else addRef(active, e);
    save(active);
    if (!modal.open && view === "data") { render(); notify(r ? "已从当前对话移除" : "已附加至当前对话：" + e.name); }
    else render();
    const list = modal.querySelector("[data-file-list]"); if (list) list.innerHTML = listFiles(true);
  }

  async function importFiles(files) {
    if (!files.length || uploading) return;
    const target = active, attach = view !== "data" || modal.open; uploading = true; closeDialog(); render();
    const errors = []; let count = 0;
    try {
      for (const f of files) {
        try {
          let e;
          if (/\.(txt|md|markdown|docx)$/i.test(f.name)) {
            const raw = /\.docx$/i.test(f.name) ? await FinData.readWordText(f) : await f.text(), rows = [];
            for (const para of raw.split(/\r?\n/).filter(s => s.trim())) for (let i = 0; i < para.length; i += 3000) rows.push({ 段落: String(rows.length + 1), 内容: para.slice(i, i + 3000) });
            if (!rows.length) throw Error("文件没有正文。");
            e = await FinStore.fromDataset(f.name, { columns: ["段落", "内容"], numericColumns: ["段落"], rows, format: "文本", meta: { deskText: true } });
          } else e = await FinStore.importFile(f);
          catalog.set(e.id, e); if (attach) addRef(target, e); count++;
        } catch (err) { errors.push(f.name + "：" + err.message); }
      }
      if (attach) save(target);
    } finally { uploading = false; render(); notify(errors.length ? errors.join("；") : "已" + (attach ? "附加" : "导入") + " " + count + " 份资料"); }
  }

  async function exportCsv(id) {
    const e = await FinStore.meta(id); if (!e) throw Error("本机找不到结果表。");
    const enc = v => '"' + String(v ?? "").replaceAll('"', '""') + '"', chunk = ["\uFEFF" + e.columns.map(enc).join(",") + "\r\n"];
    for await (const batch of FinStore.blocks(e)) chunk.push(batch.map(r => r.map(enc).join(",")).join("\r\n") + "\r\n");
    U.download(e.name.replace(/[\\/:*?"<>|]/g, "_") + ".csv", new Blob(chunk), "text/csv;charset=utf-8");
  }
  async function exportDta(id) {
    const e = await FinStore.meta(id); if (!e) throw Error("本机找不到结果表。");
    const ds = await FinStore.read(e);
    const buf = FinData.exportStataDTA(ds);
    U.download(e.name.replace(/[\\/:*?"<>|]/g, "_") + ".dta", new Blob([buf]), "application/octet-stream");
  }
  async function exportTableXlsx(id) {
    const e = await FinStore.meta(id); if (!e) throw Error("本机找不到结果表。");
    const ds = await FinStore.read(e);
    const bytes = FinFiles.exportXlsx({ name: e.name.replace(/\.(csv|dta|xlsx|json|tsv)$/i, "") || "Sheet1", columns: ds.columns, rows: ds.rows });
    U.download(FinFiles.ensureExtension(e.name, "xlsx"), new Blob([bytes]), "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  }
  async function loadArtifactPayload(meta) {
    if (!meta) return null;
    if (artifactCache.has(meta.storageId)) return artifactCache.get(meta.storageId);
    const loaded = meta.storageId ? await FinStore.getArtifact(meta.storageId) : null;
    if (loaded) artifactCache.set(meta.storageId, loaded);
    return loaded;
  }
  function fallbackExportLatex(md, title = "Findex Manuscript") {
    const raw = String(md || "").trim();
    if (/^\\documentclass\b/m.test(raw)) return raw;
    const escTex = s => String(s || "").replace(/[\\{}&%$#_~^]/g, c => ({ "\\": "\\textbackslash{}", "{": "\\{", "}": "\\}", "&": "\\&", "%": "\\%", "$": "\\$", "#": "\\#", "_": "\\_", "~": "\\textasciitilde{}", "^": "\\textasciicircum{}" })[c]);
    const body = raw.split(/\r?\n/).map(line => {
      if (/^#\s+/.test(line)) return `\\section{${escTex(line.replace(/^#\s+/, ""))}}`;
      if (/^##\s+/.test(line)) return `\\subsection{${escTex(line.replace(/^##\s+/, ""))}}`;
      if (/^###\s+/.test(line)) return `\\subsubsection{${escTex(line.replace(/^###\s+/, ""))}}`;
      return escTex(line);
    }).join("\n");
    return `\\documentclass[11pt]{article}\n\\usepackage{ctex}\n\\usepackage{booktabs,amsmath,amssymb,geometry,hyperref}\n\\geometry{margin=2.5cm}\n\\title{${escTex(title)}}\n\\date{\\today}\n\\begin{document}\n\\maketitle\n\n${body}\n\\end{document}\n`;
  }

  function buildLatexExport(md, title) {
    const cleanTitle = (title || "Findex 学术研究手稿").trim();
    if (typeof FinFiles?.exportLatex === "function") {
      return FinFiles.exportLatex(md, { title: cleanTitle, lang: "zh" });
    }
    return fallbackExportLatex(md, cleanTitle);
  }

  async function downloadArtifact(handle, targetFormat) {
    const meta = (active.files || []).find(f => f.id === handle);
    if (!meta) throw Error("找不到文件 " + handle);
    const payload = await loadArtifactPayload(meta);
    if (!payload) throw Error("浏览器存储中未找到该文件内容，请重新生成。");
    const fmt = String(targetFormat || meta.format || "md").toLowerCase();
    const hostMsg = [...(active.messages || [])].reverse().find(m => m.role === "assistant" && Array.isArray(m.files) && m.files.some(f => f.id === handle));
    const reportMeta = hostMsg ? { brief: hostMsg.brief, debate: hostMsg.debate, charts: hostMsg.charts, sources: hostMsg.sources, plan: hostMsg.plan, model: hostMsg.model } : undefined;
    if (fmt === "tex") {
      try {
        const built = FinFiles.buildDownload({ ...meta, ...payload }, "tex", reportMeta);
        U.download(built.filename, new Blob([built.data], { type: built.mime }), built.mime);
        return;
      } catch {
        const tex = buildLatexExport(payload.content || "", meta.name.replace(/\.[^.]+$/, ""));
        const fname = (meta.name || "findex-manuscript").replace(/\.[^.]+$/, "") + ".tex";
        U.download(fname, new Blob([tex], { type: "application/x-tex;charset=utf-8" }), "application/x-tex;charset=utf-8");
        return;
      }
    }
    if (["do", "r", "py"].includes(fmt)) {
      try {
        const built = FinFiles.buildDownload({ ...meta, ...payload }, fmt, reportMeta);
        U.download(built.filename, new Blob([built.data], { type: built.mime }), built.mime);
        return;
      } catch {
        const ext = fmt === "r" ? "R" : fmt;
        const fname = (meta.name || "findex_replication").replace(/\.[^.]+$/, "") + "." + ext;
        U.download(fname, new Blob([String(payload.content || "")], { type: "text/plain;charset=utf-8" }), "text/plain;charset=utf-8");
        return;
      }
    }
    const built = FinFiles.buildDownload({ ...meta, ...payload }, fmt, reportMeta);
    U.download(built.filename, new Blob([built.data], { type: built.mime }), built.mime);
  }

  /* ---------- Split-Pane Live Preview (Replaces Screen-Blocking Preview Modal!) ---------- */
  async function previewArtifact(handle) {
    const meta = (active.files || []).find(f => f.id === handle);
    if (!meta) throw Error("找不到文件 " + handle);
    const payload = await loadArtifactPayload(meta);
    if (!payload) throw Error("浏览器存储中未找到该文件内容。");
    const fmt = String(meta.format || "md").toLowerCase();
    const isTex = fmt === "tex" || /\.tex$/i.test(meta.name || "");
    const isDo = fmt === "do" || /\.do$/i.test(meta.name || "");
    const isR = fmt === "r" || /\.r$/i.test(meta.name || "");
    const isPy = fmt === "py" || /\.py$/i.test(meta.name || "");
    const isCodeScript = isTex || isDo || isR || isPy;
    const codeSpec = isTex
      ? { badge: "Overleaf / LaTeX 手稿", fmt: "tex", extLabel: ".tex", prov: "Overleaf LaTeX 手稿" }
      : isDo
        ? { badge: "Stata .do 复现脚本", fmt: "do", extLabel: ".do", prov: "Stata 复现脚本" }
        : isR
          ? { badge: "R .R 复现脚本", fmt: "r", extLabel: ".R", prov: "R 复现脚本" }
          : isPy
            ? { badge: "Python .py 复现脚本", fmt: "py", extLabel: ".py", prov: "Python 复现脚本" }
            : null;
    const formatCell = cell => {
      if (cell && typeof cell === "object") {
        if (cell.v !== undefined && cell.v !== null && cell.v !== "") return cell.v;
        if (cell.f) return "=" + String(cell.f).replace(/^=/, "");
        return "";
      }
      return cell;
    };
    let bodyHtml = "";
    if (payload.sheets?.length) {
      bodyHtml = payload.sheets.map(sh => {
        const head = sh.columns.map(c => `<th>${esc(c)}</th>`).join("");
        const rows = (sh.rows || []).slice(0, 40).map(r => `<tr>${sh.columns.map((c, ci) => `<td>${esc(formatCell(Array.isArray(r) ? r[ci] : r?.[c]))}</td>`).join("")}</tr>`).join("");
        return `<h4 class="prose-h">${esc(sh.name)}（共 ${(sh.rows || []).length.toLocaleString()} 行${(sh.rows || []).length > 40 ? "，预览前 40 行" : ""}）</h4><div class="table-scroll"><table class="results dense"><thead><tr>${head}</tr></thead><tbody>${rows}</tbody></table></div>`;
      }).join("");
    } else if (isCodeScript) {
      const codeText = String(payload.content || "").slice(0, 60000);
      const lineCount = codeText ? codeText.split(/\r?\n/).length : 0;
      const preCls = isTex ? "code-block tex-preview tex-preview-code code-preview-code" : "code-block code-preview-code";
      bodyHtml = `<div class="tex-preview-wrap">
        <div class="tex-preview-bar">
          <div class="tex-preview-bar-left"><span class="code-lang-badge">${esc(codeSpec.badge)}</span><small>${esc(lineCount)} 行</small></div>
          <button type="button" class="code-wrap-toggle" data-toggle-code-wrap aria-pressed="true" title="切换自动换行 / 原始行">换行</button>
        </div>
        <pre class="${preCls}" data-code-preview><code>${esc(codeText)}</code></pre>
      </div>`;
    } else if (["md", "docx", "html"].includes(fmt)) {
      bodyHtml = `<div class="desk-prose">${U.renderProse(payload.content || "")}</div>`;
    } else {
      bodyHtml = `<pre class="code-block code-preview-code" data-code-preview><code>${esc((payload.content || "").slice(0, 60000))}</code></pre>`;
    }
    const actionsHtml = isCodeScript
      ? `<button type="button" class="file-mini-btn" data-dl-file="${esc(meta.id)}" data-dl-fmt="${esc(codeSpec.fmt)}">${ic("download", 12)} 下载 ${esc(codeSpec.extLabel)}</button><button type="button" class="file-mini-btn" data-copy-file="${esc(meta.id)}">${ic("copy", 12)} 复制代码</button>`
      : `<button type="button" class="file-mini-btn" data-dl-file="${esc(meta.id)}" data-dl-fmt="${esc(fmt)}">${ic("download", 12)} ${esc(fmt.toUpperCase())}</button>${["md", "docx", "html", "txt"].includes(fmt) ? `<button type="button" class="file-mini-btn" data-dl-file="${esc(meta.id)}" data-dl-fmt="docx">${ic("download", 12)} Word</button><button type="button" class="file-mini-btn" data-dl-file="${esc(meta.id)}" data-dl-fmt="html">${ic("printer", 12)} 打印版</button><button type="button" class="file-mini-btn" data-dl-file="${esc(meta.id)}" data-dl-fmt="tex">${ic("paper", 12)} .tex</button>` : ""}`;
    previewTarget = {
      kind: "file",
      id: meta.id,
      name: meta.name,
      metaLine: `${meta.provenance || codeSpec?.prov || "交付文件"} · ${meta.sheetsCount ? `${meta.sheetsCount} 工作表` : `${(meta.chars || 0).toLocaleString()} 字`}`,
      actionsHtml,
      bodyHtml
    };
    focusMode = false;
    filesPane = true;
    filesTab = "preview";
    updateFilesPane();
  }

  function previewMessageDoc(msgIdx) {
    const m = active.messages[msgIdx];
    const d = m?.document;
    if (!d?.body) return;
    previewTarget = {
      kind: "doc",
      id: "DOC",
      name: d.name || "交付文稿.md",
      metaLine: `${d.body.length.toLocaleString()} 字 · Markdown 交付文稿`,
      actionsHtml: `<button type="button" class="file-mini-btn" data-doc="${msgIdx}">${ic("download", 12)} MD</button><button type="button" class="file-mini-btn" data-doc-docx="${msgIdx}">${ic("download", 12)} Word</button>`,
      bodyHtml: `<div class="desk-prose">${U.renderProse(d.body)}</div>`
    };
    focusMode = false;
    filesPane = true;
    filesTab = "preview";
    updateFilesPane();
  }

  async function previewDatasetRef(entryId) {
    const e = catalog.get(entryId) || await FinStore.meta(entryId);
    if (!e) throw Error("本机找不到该数据表。");
    const rows = [];
    for await (const batch of FinStore.blocks(e)) {
      for (const r of batch) {
        rows.push(r);
        if (rows.length >= 30) break;
      }
      if (rows.length >= 30) break;
    }
    const cols = e.columns || [];
    const head = cols.map(c => `<th>${esc(c)}</th>`).join("");
    const bodyRows = rows.map(r => `<tr>${cols.map((c, ci) => `<td>${esc(Array.isArray(r) ? r[ci] : r?.[c])}</td>`).join("")}</tr>`).join("");
    const isText = Boolean(e.meta?.deskText);
    const ref = active.refs.find(r => r.entryId === entryId);
    previewTarget = {
      kind: "ref",
      id: ref?.handle || "DATA",
      name: e.name,
      metaLine: `${e.format || "数据表"} · ${e.rowCount.toLocaleString()} ${isText ? "段" : "行 × " + cols.length + " 列"}（展示前 ${rows.length} 行）`,
      actionsHtml: !isText ? `<button type="button" class="file-mini-btn" data-csv="${esc(e.id)}">${ic("download", 12)} CSV</button><button type="button" class="file-mini-btn" data-xlsx="${esc(e.id)}">${ic("download", 12)} Excel</button><button type="button" class="file-mini-btn" data-dta="${esc(e.id)}">${ic("download", 12)} DTA</button>` : "",
      bodyHtml: `<div class="table-scroll"><table class="results dense"><thead><tr>${head}</tr></thead><tbody>${bodyRows}</tbody></table></div>`
    };
    focusMode = false;
    filesPane = true;
    filesTab = "preview";
    updateFilesPane();
  }

  /* ---------- Global Command Palette (`Ctrl+K` / `⌘K`) ---------- */
  function openCmdK() {
    const tools = ST();
    if (!tools?.openCommandPalette) { search(); return; }
    const dark = document.documentElement.dataset.theme === "dark";
    const fontPreset = globalThis.FinDeskFonts?.getPreset?.() || "editorial";
    tools.openCommandPalette({
      sessions: sessions.filter(s => s.messages?.length).slice(0, 20),
      activeId: active.id,
      view,
      dark,
      focusMode,
      railExpanded,
      fontPreset,
      contextWindow: API.getStatus().contextWindow,
      onAction: act => {
        if (!act || !act.type) return;
        switch (act.type) {
          case "new": fresh(); break;
          case "nav":
            if (act.payload === "home") fresh();
            else if (act.payload === "methods") showMethods();
            else if (["market", "data", "history"].includes(act.payload)) openPage(act.payload);
            break;
          case "thread": {
            const s = sessions.find(v => v.id === act.payload);
            if (s) select(s);
            break;
          }
          case "template": {
            const tpl = typeof act.payload === "string" ? getTemplates().find(x => x.id === act.payload) : act.payload;
            if (tpl?.prompt) preset(tpl.prompt);
            break;
          }
          case "toggleFocus":
            if (view === "thread") { focusMode = !focusMode; render(); }
            else notify("进入研究对话后可开启专注阅读模式");
            break;
          case "toggleRail":
            railExpanded = !railExpanded; U.write("railExpanded", railExpanded); render();
            break;
          case "toggleTheme": toggleTheme(); break;
          case "cycleFont": cycleFontPreset(); break;
          case "openSettings": settings(); break;
          case "openContext": openContextModal(); break;
          case "openCalc":
            homeDock = "calc"; U.write("homeDock", "calc");
            if (view !== "home") fresh(); else render();
            break;
        }
      }
    });
  }

  function toggleTheme() {
    const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = next === "dark" ? "#111613" : "#FAF8F2";
    U.write("theme", next);
    render();
  }

  function cycleFontPreset() {
    const F = globalThis.FinDeskFonts;
    if (!F?.cyclePreset) return;
    const next = F.cyclePreset();
    const btn = app.querySelector("[data-font-btn]");
    if (btn) {
      const tip = `排版字体：${next.name}（${next.desc || next.en || ""}）· 点击切换`;
      btn.title = tip; btn.setAttribute("aria-label", tip); btn.dataset.tip = "排版 · " + next.name;
      const sp = btn.querySelector("span"); if (sp) sp.textContent = FONT_SHORT[next.id] || next.name.slice(0, 2);
    }
    notify(`排版风格：${next.name}`);
  }

  /* ---------- Task Submission & Live Agent Streaming ---------- */
  async function submit(retry = false) {
    const s = active;
    if (uploading) return;
    const runningJob = pending(s);
    if (runningJob) {
      if (retry) return;
      const taEl = app.querySelector("[data-input]");
      const steerTxt = String(drafts.get(s.id) ?? taEl?.value ?? "").trim();
      if (!steerTxt) return;
      if (runningJob.steeringQueue.length >= 10) { notify("插话引导队列已满，请等待当前轮次吸收"); return; }
      runningJob.steeringQueue.push(steerTxt.slice(0, 1200));
      drafts.delete(s.id);
      if (taEl) { taEl.value = ""; taEl.focus(); }
      const sBtn = app.querySelector("[data-steer-submit]");
      if (sBtn) sBtn.disabled = true;
      syncSteeringStrip(s);
      notify("已排队插话引导，将在下一轮无缝注入");
      return;
    }
    const q = String(retry ? s.messages.at(-2)?.text : drafts.get(s.id) || "").trim(); if (!q) return;
    slashOpen = false; slashQuery = ""; slashIndex = 0;

    // Brief 2D swoop on homepage hero when submitting (skipped under reduced-motion)
    const heroWrap = view === "home" ? app.querySelector("[data-hero-wrap]") : null;
    if (heroWrap && !window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches) {
      heroWrap.classList.remove("is-typing");
      heroWrap.classList.add("is-sending");
      await new Promise(r => setTimeout(r, 240));
    }

    if (retry && s.messages.at(-1)?.retry) s.messages.pop();
    else s.messages.push({ role: "user", text: q, attachments: s.refs.filter(r => r.role === "raw" || !r.parents?.length).map(r => r.name) });
    drafts.delete(s.id); s.title = s.title || q.slice(0, 38); save(s); view = "thread"; address("#thread/" + encodeURIComponent(s.id));
    const job = {
      abort: new AbortController(),
      label: "正在理解任务…",
      phase: "think",
      meta: "拆解问题并规划分析路径",
      trace: [],
      plan: null,
      skills: [],
      blueprint: null,
      delivered: [],
      ctxStats: null,
      steeringQueue: [],
      steered: [],
      parallelWave: null,
      usage: null,
      compactions: 0
    };
    jobs.set(s.id, job); render(); scrollLatest();

    const syncWorkingDom = () => {
      if (active !== s) return;
      const card = app.querySelector("[data-working-card]");
      if (!card) return;
      const pm = PHASE_META[job.phase] || PHASE_META.think;
      if (card.dataset.phase !== job.phase) {
        card.dataset.phase = job.phase;
        const slot = card.querySelector("[data-stage-slot]");
        if (slot) slot.innerHTML = A.workStage(job.phase);
        const badge = card.querySelector("[data-phase-badge]");
        if (badge) { badge.textContent = pm.badge; badge.className = `phase-pill is-${job.phase}`; }
      }
      const parallelSlot = card.querySelector("[data-parallel-slot]");
      if (parallelSlot) parallelSlot.innerHTML = parallelBadgeHtml(job.parallelWave);
      const line = card.querySelector("[data-live-step]");
      if (line) line.textContent = job.label;
      const meta = card.querySelector("[data-live-meta]");
      if (meta) meta.textContent = job.meta || pm.hint;
      const dots = card.querySelector("[data-step-dots]");
      if (dots) dots.innerHTML = job.trace.slice(-10).map(t => `<i class="step-dot is-${esc(t.state)}" title="${esc(t.label)}"></i>`).join("");
      const skillsSlot = card.querySelector("[data-work-skills]");
      if (skillsSlot) skillsSlot.innerHTML = renderSkillPills(job.skills, { live: true });
      const bpSlot = card.querySelector("[data-work-blueprint]");
      const bpHtml = renderBlueprintStrip(job.blueprint);
      if (bpSlot) bpSlot.innerHTML = bpHtml;
      const planSlot = card.querySelector("[data-work-plan]");
      const prevPlanDetails = planSlot?.querySelector("[data-work-plan-details]");
      const keepPlanOpen = prevPlanDetails ? prevPlanDetails.open : true;
      const planHtml = workPlanHtml(job.plan, keepPlanOpen);
      if (planSlot) planSlot.innerHTML = planHtml;
      const filesSlot = card.querySelector("[data-work-files]");
      const filesHtml = workFilesHtml(job.delivered);
      if (filesSlot) filesSlot.innerHTML = filesHtml;
      const steerSlot = card.querySelector("[data-work-steering]");
      const steerHtml = workSteeringHtml(job.steered);
      if (steerSlot) steerSlot.innerHTML = steerHtml;
      card.classList.toggle("has-plan", Boolean(planHtml || filesHtml || bpHtml || steerHtml));
    };

    const handleSteerApplied = payload => {
      const rawArr = Array.isArray(payload) ? payload : (payload ? [payload] : []);
      let changed = false;
      for (const item of rawArr) {
        const txt = String(typeof item === "string" ? item : (item?.text || item?.message || "")).trim();
        if (!txt) continue;
        if (job.steered.at(-1) === txt) continue;
        job.steered.push(txt);
        changed = true;
      }
      if (changed) {
        syncSteeringStrip(s);
        syncWorkingDom();
      }
    };

    const handleUsage = rawUsage => {
      const norm = normalizeUsageTelemetry(rawUsage, job.compactions);
      if (!norm) return;
      job.usage = norm;
      lastRunUsage = norm;
      if (active === s) updateCacheMeter(norm);
    };

    const turnFileStart = (s.files || []).length;
    try {
      const tables = new Map(); for (const ref of s.refs) { const e = catalog.get(ref.entryId) || await FinStore.meta(ref.entryId); if (!e) throw Error("资料已从本机移除：" + ref.name); tables.set(ref.handle, e); }
      const filesMap = new Map();
      for (const fm of s.files || []) { const payload = await loadArtifactPayload(fm); if (payload) filesMap.set(fm.id, { meta: fm, payload }); }
      const output = await FinDeskAgent.run({
        messages: s.messages, tables, files: filesMap, nextHandle: s.seq, nextFileHandle: s.fileSeq, contextWindow: API.getStatus().contextWindow, effort: effortTier, signal: job.abort.signal,
        pollSteering: () => {
          if (!job.steeringQueue.length) return [];
          const batch = job.steeringQueue.splice(0);
          syncSteeringStrip(s);
          return batch;
        },
        onSteering: handleSteerApplied,
        onSteerApplied: handleSteerApplied,
        onUsage: handleUsage,
        onCacheStats: handleUsage,
        onCompaction: info => {
          const nextCount = Math.max(job.compactions + 1, Number(info?.epoch ?? info?.count ?? 0) || (job.compactions + 1));
          job.compactions = nextCount;
          if (job.usage) job.usage = { ...job.usage, compactions: nextCount };
          if (active === s) {
            updateCacheMeter(job.usage);
            notify(`上下文已完成第 ${nextCount} 次纪元压缩`);
          }
        },
        onToolBatch: info => {
          const sz = Number(info?.waveSize ?? info?.count ?? info?.size ?? (Array.isArray(info?.tools) ? info.tools.length : 0)) || 0;
          const tools = Array.isArray(info?.tools) ? info.tools.map(t => typeof t === "string" ? t : (t?.name || "")).filter(Boolean) : [];
          job.parallelWave = (sz > 1 && info?.parallel !== false) ? { waveSize: sz, tools } : null;
          syncWorkingDom();
        },
        onBlueprint: bp => { job.blueprint = normalizeBlueprint(bp); syncWorkingDom(); },
        onPhase: (phaseOrEvt, label, phaseMeta) => {
          const metaObj = (phaseOrEvt && typeof phaseOrEvt === "object") ? phaseOrEvt : (phaseMeta && typeof phaseMeta === "object" ? phaseMeta : null);
          if (metaObj?.blueprint) {
            job.blueprint = normalizeBlueprint(metaObj.blueprint);
          } else if (metaObj?.phaseId && job.blueprint) {
            updateBlueprintPhase(job.blueprint, metaObj.phaseId, metaObj.status || "active");
          }
          const pMap = { data: "data", model: "quant", deliver: "deliver", verify: "verify" };
          const phase = typeof phaseOrEvt === "string" ? phaseOrEvt : (pMap[metaObj?.phaseId] || metaObj?.phase || job.phase || "think");
          const stepLabel = typeof label === "string" ? label : (typeof metaObj?.label === "string" ? metaObj.label : "");
          job.phase = phase || "think";
          if (phase === "write" || phase === "verify") job.parallelWave = null;
          if (!metaObj && job.blueprint) {
            if (phase === "data" || phase === "market") updateBlueprintPhase(job.blueprint, "data", "active");
            else if (phase === "quant") updateBlueprintPhase(job.blueprint, "model", "active");
            else if (phase === "deliver" || phase === "write") updateBlueprintPhase(job.blueprint, "deliver", "active");
            else if (phase === "verify") updateBlueprintPhase(job.blueprint, "verify", "active");
          }
          if (phase === "deliver") {
            job.label = stepLabel || "正在分段写入交付文件…"; job.meta = PHASE_META.deliver.hint;
          } else if (phase === "verify") {
            job.label = stepLabel || "正在执行程序化财务审计与独立质检…"; job.meta = PHASE_META.verify.hint;
          } else if (phase === "write") {
            const hasDelivered = job.delivered.length > 0;
            if (hasDelivered) job.delivered.forEach(f => { f.state = "ready"; });
            job.label = stepLabel || (hasDelivered ? "交付文件已就绪 · 正在生成简明导读…" : "正在撰写结构化结果…");
            job.meta = hasDelivered ? "交付文件可直接分屏预览或下载 · 正在汇总导读" : PHASE_META.write.hint;
          } else if (stepLabel) {
            job.label = stepLabel;
          }
          syncWorkingDom();
        },
        onPlan: plan => { job.plan = normalizePlan(plan); syncWorkingDom(); },
        onSkills: skills => { job.skills = normalizeSkills(skills); syncWorkingDom(); },
        onContext: stats => { job.ctxStats = stats; if (active === s) updateContextPill(stats); },
        onStep: trace => {
          job.trace = trace;
          const running = trace.filter(x => x.state === "running");
          const t = running.at(-1) || trace.at(-1);
          if (running.length === 0 && job.parallelWave) job.parallelWave = null;
          if (t?.name === "write_file" && t.state === "running") job.phase = "deliver";
          else if (t?.phase) job.phase = t.phase;
          const hasDelivered = job.delivered.length > 0;
          if (running.length) {
            job.label = `第 ${trace.length} 步 · ${t.label}…`; job.meta = PHASE_META[job.phase]?.hint || "";
          } else if (hasDelivered) {
            job.delivered.forEach(f => { f.state = "ready"; });
            job.phase = "write";
            job.label = "交付文件已就绪 · 正在生成简明导读…";
            job.meta = "已落盘 " + job.delivered.map(f => `${f.id} (${f.chars ? f.chars.toLocaleString() + "字" : (f.sheetsCount || 1) + "表"})`).join("、");
          } else {
            job.label = `已完成 ${trace.length} 步 · 正在整理结果…`; job.meta = `已核验 ${trace.length} 项工具结果`;
          }
          syncWorkingDom();
        },
        onTable: o => {
          s.refs.push({ handle: o.id, entryId: o.entryId, name: o.name, rows: o.rows, cols: o.cols, kind: o.kind, stage: o.stage, role: o.role, parents: o.parents || [], provenance: o.provenance || "" });
          s.seq = Math.max(s.seq, Number(o.id.slice(1)));
          const e = tables.get(o.id); if (e) catalog.set(e.id, e);
          if (active === s) { updateFilesPane(); updateContextPill(); }
        },
        onArtifact: (item, payload) => {
          artifactCache.set(item.storageId, payload);
          if (!Array.isArray(s.files)) s.files = [];
          const idx = s.files.findIndex(x => x.id === item.id);
          const isNew = idx < 0;
          if (idx >= 0) s.files[idx] = item; else s.files.push(item);
          s.fileSeq = Math.max(s.fileSeq || 0, Number(String(item.id).slice(1)) || 0);
          const dIdx = job.delivered.findIndex(d => d.id === item.id);
          const prevChunks = dIdx >= 0 ? (job.delivered[dIdx].chunks || 1) : 0;
          const rec = { id: item.id, name: item.name, format: item.format || "md", chars: item.chars || 0, sheetsCount: item.sheetsCount || 0, rowsCount: item.rowsCount || 0, chunks: prevChunks + 1, state: "writing" };
          if (dIdx >= 0) job.delivered[dIdx] = rec; else job.delivered.push(rec);
          job.phase = "deliver";
          job.label = `正在写入交付文件 ${item.id}（${item.chars ? item.chars.toLocaleString() + " 字" : (item.sheetsCount || 1) + " 表"}）…`;
          job.meta = "已实时落盘 · 可在右侧分屏预览或下载";
          save(s);
          if (active === s) { syncWorkingDom(); updateFilesPane(); updateContextPill(); if (isNew) notify("已生成可下载文件：" + item.name); }
        },
        onWorkspace: manifest => { s.workspace = manifest; if (active === s) updateFilesPane(); }
      });
      if (output.workspace) s.workspace = output.workspace;
      const finalPlan = normalizePlan(output.plan) || job.plan;
      const finalSkills = normalizeSkills(output.skills?.length ? output.skills : job.skills);
      const finalBlueprint = normalizeBlueprint(output.blueprint || job.blueprint, { markAllDone: true });
      const finalUsage = normalizeUsageTelemetry(output.usage || job.usage, job.compactions);
      if (finalUsage) lastRunUsage = finalUsage;
      s.messages.push({ role: "assistant", ...output, effort: effortTier, ...(finalPlan ? { plan: finalPlan } : {}), ...(finalSkills.length ? { skills: finalSkills } : {}), ...(finalBlueprint ? { blueprint: finalBlueprint } : {}), ...(finalUsage ? { usage: finalUsage } : {}) });
    } catch (err) {
      const partialFiles = (s.files || []).slice(turnFileStart);
      const partialSkills = normalizeSkills(job.skills);
      const partialUsage = normalizeUsageTelemetry(job.usage, job.compactions);
      s.messages.push({ role: "assistant", text: (job.abort.signal.aborted ? "任务已停止。" : "本轮未完成。" + err.message) + (partialFiles.length ? "（本轮已写入的文件仍可在右侧栏直接预览与下载）" : ""), trace: job.trace, effort: effortTier, ...(job.plan ? { plan: job.plan } : {}), ...(job.blueprint ? { blueprint: job.blueprint } : {}), ...(partialSkills.length ? { skills: partialSkills } : {}), ...(partialFiles.length ? { files: partialFiles } : {}), ...(partialUsage ? { usage: partialUsage } : {}), retry: true });
    } finally {
      jobs.delete(s.id); save(s); if (active === s) { render(); scrollLatest(); }
    }
  }

  function scrollLatest() { requestAnimationFrame(() => app.querySelector(".turns")?.lastElementChild?.scrollIntoView({ block: "nearest" })); }
  function search() {
    modalKind = "search"; dialog("搜索对话", "search", '<input type="search" data-search placeholder="输入标题或对话内容" aria-label="搜索对话" autofocus><div data-hits></div>', m => {
      const input = m.querySelector("[data-search]"), hits = m.querySelector("[data-hits]");
      function fill() {
        const q = input.value.toLowerCase(); const list = sessions.filter(s => (s.title || "").toLowerCase().includes(q) || s.messages.some(x => messageText(x).toLowerCase().includes(q))).slice(0, 30);
        hits.innerHTML = list.map(s => `<button class="history-line" data-thread="${esc(s.id)}">${ic("chat", 16)}<span>${esc(s.title || "未命名对话")}</span></button>`).join("") || '<p class="empty-files">没有匹配的对话。</p>';
      } input.oninput = fill; fill();
    });
  }
  function preset(text) { if (view !== "home" && view !== "thread") fresh(); drafts.set(active.id, text); render(); focusInput(); }
  function toggleDrawer() { drawer = !drawer; const box = app.querySelector(".desk-layout"); box?.classList.toggle("drawer-open", drawer); app.querySelector(".mobile-menu")?.setAttribute("aria-expanded", String(drawer)); if (drawer) app.querySelector(".brand-lock")?.focus(); else app.querySelector(".mobile-menu")?.focus(); }

  /* ---------- Global 2D Origami Drag-and-Drop Overlay ---------- */
  function ensureDropOverlay() {
    let el = document.getElementById("desk-drop-overlay");
    if (!el) {
      el = document.createElement("div");
      el.id = "desk-drop-overlay";
      el.className = "drop-overlay";
      el.setAttribute("aria-hidden", "true");
      el.innerHTML = `<div class="drop-overlay-card">${A.dropScene ? A.dropScene() : A.bird(false)}<strong>松手即可导入工作台</strong><p>支持 CSV、Excel、Stata .dta、Word .docx、Markdown 与 JSON，本机离线解析</p></div>`;
      document.body.appendChild(el);
    }
    return el;
  }
  window.addEventListener("dragenter", e => {
    if (!e.dataTransfer?.types?.includes("Files")) return;
    e.preventDefault();
    dragDepth++;
    ensureDropOverlay().classList.add("is-active");
  });
  window.addEventListener("dragover", e => {
    if (!e.dataTransfer?.types?.includes("Files")) return;
    e.preventDefault();
  });
  window.addEventListener("dragleave", e => {
    if (!e.dataTransfer?.types?.includes("Files")) return;
    dragDepth = Math.max(0, dragDepth - 1);
    if (dragDepth === 0) ensureDropOverlay().classList.remove("is-active");
  });
  window.addEventListener("drop", e => {
    if (!e.dataTransfer?.files?.length) return;
    e.preventDefault();
    dragDepth = 0;
    ensureDropOverlay().classList.remove("is-active");
    void importFiles([...e.dataTransfer.files]);
  });

  /* ---------- Unified Click, Input & Keyboard Delegation ---------- */
  async function click(e) {
    const chk = e.target.closest("input[data-vault-check]");
    if (chk) {
      const id = chk.dataset.vaultCheck;
      if (chk.checked) vaultSelected.add(id); else vaultSelected.delete(id);
      render();
      return;
    }
    const b = e.target.closest("button"); if (!b) {
      if (slashOpen && !e.target.closest("[data-slash-menu]") && !e.target.closest("[data-compose]")) {
        slashOpen = false; syncSlashPopover();
      }
      return;
    }
    try {
      if (b.dataset.thread) { closeDialog(); const s = sessions.find(v => v.id === b.dataset.thread); if (s) select(s); return; }
      if (b.dataset.delThread) {
        const idx = sessions.findIndex(v => v.id === b.dataset.delThread);
        if (idx >= 0) {
          const [removed] = sessions.splice(idx, 1);
          if (active.id === removed.id) { active = empty(); sid = active.id; }
          persistSessions();
          render();
          notify("已删除对话记录");
        }
        return;
      }
      if (b.dataset.dockTab) {
        const targetTab = b.dataset.dockTab;
        homeDock = (homeDock === targetTab || targetTab === "closed") ? "closed" : targetTab;
        U.write("homeDock", homeDock);
        render();
        return;
      }
      if (b.dataset.slashCat) { slashCat = b.dataset.slashCat; slashIndex = 0; syncSlashPopover(); focusInput(); return; }
      if (b.dataset.effort) {
        writeEffortTier(b.dataset.effort);
        app.querySelectorAll("[data-effort]").forEach(el => {
          const on = el.dataset.effort === effortTier;
          el.classList.toggle("is-active", on);
          el.setAttribute("aria-pressed", String(on));
        });
        notify("推理深度已切换为：" + (EFFORT_TIERS.find(t => t.id === effortTier)?.label || effortTier));
        return;
      }
      if (b.dataset.cancelSteer !== undefined) {
        const j = pending();
        const idx = Number(b.dataset.cancelSteer);
        if (j && Array.isArray(j.steeringQueue) && idx >= 0 && idx < j.steeringQueue.length) {
          j.steeringQueue.splice(idx, 1);
          syncSteeringStrip();
        }
        return;
      }
      if (b.dataset.applyTpl) { applyTemplateById(b.dataset.applyTpl); return; }
      if (b.dataset.filesTab) {
        filesTab = b.dataset.filesTab === "preview" && previewTarget ? "preview" : "list";
        updateFilesPane();
        return;
      }
      if (b.dataset.tocJump) {
        const el = document.getElementById(b.dataset.tocJump);
        if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
        if (window.innerWidth <= 960) { tocOpen = false; mountTocRail(); }
        return;
      }
      if (b.dataset.vaultSample) {
        const id = b.dataset.vaultSample;
        if (vaultExpanded.has(id)) { vaultExpanded.delete(id); render(); return; }
        vaultExpanded.add(id); render();
        if (!vaultSamples.has(id)) {
          const ent = catalog.get(id) || await FinStore.meta(id);
          const rows = [];
          if (ent) {
            for await (const batch of FinStore.blocks(ent)) {
              for (const r of batch) { rows.push(r); if (rows.length >= 5) break; }
              if (rows.length >= 5) break;
            }
          }
          vaultSamples.set(id, rows);
          const box = app.querySelector(`[data-vault-box="${CSS.escape(id)}"]`);
          if (box && ent) box.innerHTML = renderVaultSampleHtml(ent);
        }
        return;
      }
      if (b.dataset.filter) { filter = b.dataset.filter; render(); void refreshQuotes(true); return; }
      if (b.dataset.quote) { const a = FinMarket.homeAsset(b.dataset.quote); preset("帮我查看" + a.name + "最近的行情，说明数据时间和来源，并给出趋势图与多空风险观察。"); return; }
      if (b.dataset.pickFile) { pickFile(b.dataset.pickFile); return; }
      if (b.dataset.unref) { active.refs = active.refs.filter(r => r.handle !== b.dataset.unref); save(active); render(); return; }
      if (b.dataset.rmFile) { active.files = (active.files || []).filter(f => f.id !== b.dataset.rmFile); if (previewTarget?.id === b.dataset.rmFile) { previewTarget = null; filesTab = "list"; } save(active); render(); return; }
      if (b.dataset.auditDossier !== undefined) { openAuditDossier(+b.dataset.auditDossier); return; }
      if (b.dataset.exportCert !== undefined) {
        const m = active.messages[+b.dataset.exportCert];
        const cert = buildAuditCertificate(m);
        if (cert) {
          U.download("Findex_Verification_Certificate.json", new Blob([JSON.stringify(cert, null, 2)], { type: "application/json;charset=utf-8" }), "application/json;charset=utf-8");
          notify("已导出 Harness 审计证书 (.json)");
        }
        return;
      }
      if (b.dataset.exportModelXlsx !== undefined) {
        await exportDossierModelXlsx(+b.dataset.exportModelXlsx);
        return;
      }
      if (b.dataset.exportRep) {
        exportReplicationForMessage(Number(b.dataset.msgIdx || 0), b.dataset.exportRep);
        return;
      }
      if (b.dataset.replication) {
        exportReplicationForMessage(Number(b.dataset.msgIdx || 0), b.dataset.replication);
        return;
      }
      if (b.dataset.toggleCodeWrap !== undefined) {
        const wrap = b.closest(".tex-preview-wrap");
        const pre = wrap?.querySelector("[data-code-preview]");
        if (pre) {
          const isNowrap = pre.classList.toggle("is-nowrap");
          b.setAttribute("aria-pressed", String(!isNowrap));
          b.textContent = isNowrap ? "原始行" : "换行";
        }
        return;
      }
      if (b.dataset.copy) { await U.copyText(messageText(active.messages[+b.dataset.copy])); notify("已复制回答"); return; }
      if (b.dataset.doc) { const d = active.messages[+b.dataset.doc].document; U.download(d.name, d.body, "text/markdown;charset=utf-8"); return; }
      if (b.dataset.docDocx) { const d = active.messages[+b.dataset.docDocx].document; const bytes = FinFiles.exportDocx(d.body, { title: d.name.replace(/\.md$/i, "") }); U.download(FinFiles.ensureExtension(d.name, "docx"), new Blob([bytes]), "application/vnd.openxmlformats-officedocument.wordprocessingml.document"); return; }
      if (b.dataset.dlFile) { await downloadArtifact(b.dataset.dlFile, b.dataset.dlFmt); return; }
      if (b.dataset.copyFile) {
        const meta = (active.files || []).find(f => f.id === b.dataset.copyFile);
        const payload = meta ? await loadArtifactPayload(meta) : null;
        if (payload?.content) { await U.copyText(payload.content); notify("已复制文件源码"); }
        return;
      }
      if (b.dataset.previewFile) { await previewArtifact(b.dataset.previewFile); return; }
      if (b.dataset.previewDoc !== undefined) { previewMessageDoc(+b.dataset.previewDoc); return; }
      if (b.dataset.previewRef) { await previewDatasetRef(b.dataset.previewRef); return; }
      if (b.dataset.note) { U.download((active.title || "工作笔记").replace(/[\\/:*?"<>|]/g, "_") + ".md", messageText(active.messages[+b.dataset.note]), "text/markdown;charset=utf-8"); return; }
      if (b.dataset.latex !== undefined) {
        const m = active.messages[+b.dataset.latex];
        if (m) {
          const title = (active.title || "Findex 学术研究手稿").trim();
          const tex = buildLatexExport(messageText(m), title);
          const fname = (typeof FinFiles?.ensureExtension === "function" ? FinFiles.ensureExtension(title, "tex") : title.replace(/[\\/:*?"<>|]/g, "_") + ".tex");
          U.download(fname, new Blob([tex], { type: "application/x-tex;charset=utf-8" }), "application/x-tex;charset=utf-8");
          notify("已导出 Overleaf LaTeX 手稿 (.tex)");
        }
        return;
      }
      if (b.dataset.tearsheet) {
        const m = active.messages[+b.dataset.tearsheet];
        if (m) {
          const title = (active.title || "Findex 机构研究报告").trim();
          const html = FinFiles.exportHtml(messageText(m), { title, brief: m.brief, debate: m.debate, charts: m.charts, sources: m.sources, plan: m.plan, model: m.model });
          U.download(FinFiles.ensureExtension(title, "html"), html, "text/html;charset=utf-8");
          notify("已导出机构研报打印版 (.html)");
        }
        return;
      }
      if (b.dataset.samplePack) { await loadBuiltinSamplePack(b.dataset.samplePack); return; }
      if (b.dataset.csv) { await exportCsv(b.dataset.csv); return; }
      if (b.dataset.xlsx) { await exportTableXlsx(b.dataset.xlsx); return; }
      if (b.dataset.dta) { await exportDta(b.dataset.dta); return; }
      if (b.dataset.filesRole) { filesRole = b.dataset.filesRole; updateFilesPane(); return; }
      if (b.dataset.recipe) { U.download("Findex-模型复核.json", JSON.stringify({ version: 1, recipes: active.messages[+b.dataset.recipe].recipes }, null, 2), "application/json"); return; }
      switch (b.dataset.act) {
        case "new": case "home": fresh(); break;
        case "data": case "market": case "history": openPage(b.dataset.act); break;
        case "cmdk": openCmdK(); break;
        case "search": openCmdK(); break;
        case "menu": toggleDrawer(); break;
        case "toggle-rail": railExpanded = !railExpanded; U.write("railExpanded", railExpanded); render(); break;
        case "toggle-focus": focusMode = !focusMode; render(); break;
        case "toggle-toc": tocOpen = !tocOpen; mountTocRail(); break;
        case "toggle-slash": slashOpen = !slashOpen; slashQuery = ""; slashIndex = 0; syncSlashPopover(); if (slashOpen) focusInput(); break;
        case "vault-start": {
          const chosen = [...vaultSelected].map(id => catalog.get(id)).filter(Boolean);
          if (!chosen.length) break;
          fresh();
          for (const ent of chosen) addRef(active, ent);
          save(active);
          vaultSelected.clear();
          drafts.set(active.id, `请先检阅已附加的 ${chosen.length} 份数据表结构与核心字段，梳理数据清洗与分析思路。`);
          render(); focusInput();
          notify(`已携 ${chosen.length} 份资料开启研究`);
          break;
        }
        case "settings": settings(); break;
        case "methods": showMethods(); break;
        case "refresh": await refreshQuotes(true); break;
        case "attach": attachmentDialog(); break;
        case "upload": document.getElementById("desk-files").click(); break;
        case "stop": pending()?.abort.abort(); break;
        case "retry": await submit(true); break;
        case "toggle-files": { filesPane = !showFilesPane(); render(); break; }
        case "open-files": { focusMode = false; filesPane = true; filesTab = "list"; render(); break; }
        case "close-files": { filesPane = false; render(); break; }
        case "context": openContextModal(); break;
        case "telemetry": openTelemetryModal(); break;
        case "reset-telemetry": { API.resetUsage(); openTelemetryModal(); break; }
        case "toggle-anim": { animEnabled = !animEnabled; U.write("workAnim", animEnabled); render(); break; }
        case "boop-hero": {
          b.classList.remove("is-boop"); void b.offsetWidth; b.classList.add("is-boop");
          clearTimeout(b._boopTimer);
          b._boopTimer = setTimeout(() => b.classList.remove("is-boop"), 620);
          break;
        }
        case "boop-stage": {
          b.classList.remove("is-boop"); void b.offsetWidth; b.classList.add("is-boop");
          clearTimeout(b._boopTimer);
          b._boopTimer = setTimeout(() => b.classList.remove("is-boop"), 520);
          break;
        }
        case "font-preset": cycleFontPreset(); break;
        case "theme": toggleTheme(); break;
      }
    } catch (err) { notify(err.message); }
  }

  document.addEventListener("click", click);
  window.addEventListener("resize", () => { if (slashOpen) positionSlashPopover(); });
  app.addEventListener("submit", e => { if (e.target.matches("[data-compose]")) { e.preventDefault(); void submit(); } });
  app.addEventListener("input", e => {
    if (e.target.matches("[data-input]")) {
      const val = e.target.value;
      drafts.set(active.id, val);
      const send = app.querySelector('[type="submit"].send-key');
      if (send) send.disabled = !val.trim() || uploading;
      const steerBtn = app.querySelector("[data-steer-submit]");
      if (steerBtn) steerBtn.disabled = !val.trim() || uploading;
      updateContextPill();

      // Typing-reactive 2D Hero state
      const heroWrap = app.querySelector("[data-hero-wrap]");
      if (heroWrap) {
        if (val.trim()) {
          heroWrap.classList.add("is-typing");
          clearTimeout(typingTimer);
          typingTimer = setTimeout(() => heroWrap.classList.remove("is-typing"), 1300);
        } else {
          heroWrap.classList.remove("is-typing");
        }
      }

      // Live `/` Slash-Workflow trigger (idle composer only)
      if (!pending(active) && val.startsWith("/") && !val.includes("\n") && val.length <= 24) {
        slashOpen = true; slashQuery = val.slice(1); slashIndex = 0; syncSlashPopover();
      } else if (slashOpen) {
        slashOpen = false; slashQuery = ""; syncSlashPopover();
      }
    }
    if (e.target.matches("[data-files-search]")) {
      filesQuery = e.target.value;
      const list = app.querySelector("[data-files-list]");
      if (list) { const { all, groups } = buildFileGroups(active); list.innerHTML = renderSessionFileGroups(all, groups); }
    }
    if (e.target.matches("[data-history-search]")) {
      historyQuery = e.target.value;
      const body = app.querySelector("[data-history-body]");
      if (body) body.innerHTML = renderTimelineBody();
    }
  });

  document.addEventListener("keydown", e => {
    if (!modal.open && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); openCmdK(); return; }
    if (!modal.open && (e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === "b") { e.preventDefault(); railExpanded = !railExpanded; U.write("railExpanded", railExpanded); render(); return; }
    if (!modal.open && (e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === "f" && view === "thread") { e.preventDefault(); focusMode = !focusMode; render(); return; }

    if (slashOpen && e.target.matches("[data-input]")) {
      const list = filteredTemplates();
      if (e.key === "ArrowDown" && list.length) { e.preventDefault(); slashIndex = (slashIndex + 1) % list.length; syncSlashPopover(); return; }
      if (e.key === "ArrowUp" && list.length) { e.preventDefault(); slashIndex = (slashIndex - 1 + list.length) % list.length; syncSlashPopover(); return; }
      if (e.key === "Enter" && !e.shiftKey && !e.isComposing && e.keyCode !== 229 && list.length) { e.preventDefault(); applyTemplateById(list[Math.min(slashIndex, list.length - 1)].id); return; }
      if (e.key === "Escape") { e.preventDefault(); slashOpen = false; syncSlashPopover(); return; }
    }

    if (e.key === "Escape" && !modal.open) {
      if (drawer) { toggleDrawer(); return; }
      if (focusMode) { focusMode = false; render(); return; }
      if (filesTab === "preview") { filesTab = "list"; updateFilesPane(); return; }
    }

    if (e.target.matches("[data-input]") && e.key === "Enter" && !e.shiftKey && !e.isComposing && e.keyCode !== 229) { e.preventDefault(); void submit(); }
  });

  document.getElementById("desk-files").onchange = e => { const files = [...e.target.files]; e.target.value = ""; void importFiles(files); };
  modal.addEventListener("click", e => { if (e.target === modal) { const r = modal.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) closeDialog(); } });
  API.subscribe(() => { const slot = app.querySelector("[data-model]"); if (slot) slot.innerHTML = modelButton(); updateTelemetry(API.getUsageStats()); updateContextPill(); });
  API.subscribeTelemetry(updateTelemetry);

  const initTheme = U.read("theme", "light") === "dark" ? "dark" : "light";
  document.documentElement.dataset.theme = initTheme;
  const themeMeta = document.querySelector('meta[name="theme-color"]');
  if (themeMeta) themeMeta.content = initTheme === "dark" ? "#111613" : "#FAF8F2";

  window.addEventListener("findex:font-preset", e => {
    const p = e?.detail?.preset || globalThis.FinDeskFonts?.getPresetInfo?.(e?.detail?.id);
    const btn = app.querySelector("[data-font-btn]");
    if (p && btn) {
      const tip = `排版字体：${p.name}（${p.desc || p.en || ""}）· 点击切换`;
      btn.title = tip; btn.setAttribute("aria-label", tip); btn.dataset.tip = "排版 · " + p.name;
      const sp = btn.querySelector("span"); if (sp) sp.textContent = FONT_SHORT[p.id] || p.name.slice(0, 2);
    }
  });
  window.addEventListener("hashchange", route);
  setInterval(() => { if ((view === "home" && homeDock === "market") || view === "market") void refreshQuotes(true); }, 20000);
  applySearchKeys(readSearchKeys());
  route();
  library().catch(e => notify("本机资料库：" + e.message));
})();
