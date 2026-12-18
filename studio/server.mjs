import "./dist/stocks-catalog.js";
import "./dist/stocks.js";
import "./dist/technicals.js";
import "./dist/market.js";
import {fetchDirectory} from "./stock-directory.mjs";
import { createServer } from "node:http";
import { lookup as dnsLookup } from "node:dns/promises";
import { readFile, realpath, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const port = Number(process.env.PORT || 4173);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error("PORT 必须是有效的 TCP 端口。");
}

const root = await realpath(fileURLToPath(new URL("./dist/", import.meta.url)));
const customBase = process.env.FINDEX_MODEL_BASE_URL?.trim();
const deepseekKey = process.env.DEEPSEEK_API_KEY?.trim() || (!customBase &&
  await readFile(new URL("./.deepseek.local", import.meta.url), "utf8").then(s => s.trim(), e => {
    if (e.code !== "ENOENT") throw e;
    return "";
  }));
const envBase = customBase || (deepseekKey ? "https://api.deepseek.com/v1" : "");
const envModel = process.env.FINDEX_MODEL_NAME?.trim() || (!customBase && deepseekKey ? "deepseek-flash" : "");
const envApiKey = process.env.FINDEX_MODEL_API_KEY?.trim() || (!customBase && deepseekKey) || "";
const hostnames = new Set(["localhost:" + port, "127.0.0.1:" + port]);

const DEFAULT_SYSTEM_PROMPT =
  "你是 Findex 金融专用研究智能体，面向机构分析师、量化研究员与金融学者，使用简洁精准的中文作答。" +
  "回答时区分事实、模型假设、口径与公式，所有数学和金融公式一律使用标准 LaTeX（行内 $...$、独立块 $$...$$）；严禁编造实时行情、虚构引文或虚假统计显著性。" +
  "当问题适合数值对比、敏感性分析或曲线演示时，请在正文末尾附带一个 ```findex-chart 代码块（合法 JSON），" +
  "格式为 {\"type\":\"bar\"|\"line\"|\"waterfall\",\"title\":\"图表标题\",\"unit\":\"%\",\"labels\":[\"A\",\"B\"],\"series\":[{\"name\":\"系列\",\"values\":[1,2]}],\"formula\":\"可选标准LaTeX源码\",\"kpis\":[{\"label\":\"指标\",\"value\":\"数值\"}]}。";

const mime = new Map([
  [".html", "text/html; charset=utf-8"],
  [".css", "text/css; charset=utf-8"],
  [".js", "text/javascript; charset=utf-8"],
  [".mjs", "text/javascript; charset=utf-8"],
  [".json", "application/json; charset=utf-8"],
  [".gz", "application/gzip"],
  [".py", "text/plain; charset=utf-8"],
  [".svg", "image/svg+xml"],
  [".png", "image/png"],
  [".webp", "image/webp"],
  [".ico", "image/x-icon"],
  [".jpg", "image/jpeg"],
  [".jpeg", "image/jpeg"],
  [".woff2", "font/woff2"],
]);

function parseBaseUrl(raw) {
  if (!raw || typeof raw !== "string") return null;
  try {
    const cleaned = raw.trim().replace(/\/+$/, "");
    const url = new URL(cleaned);
    const localHttp =
      url.protocol === "http:" &&
      ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
    if (
      url.username ||
      url.password ||
      url.search ||
      url.hash ||
      (url.protocol !== "https:" && !localHttp)
    ) {
      return null;
    }
    return url.toString().replace(/\/+$/, "");
  } catch {
    return null;
  }
}

const envBaseValid = envBase ? parseBaseUrl(envBase) : null;
if (envBase && !envBaseValid) {
  throw new Error(
    "FINDEX_MODEL_BASE_URL 需要 HTTPS 或本机 HTTP 服务根地址，例如 http://127.0.0.1:11434/v1。"
  );
}

function buildEndpoint(baseUrl, suffix) {
  const clean = baseUrl.replace(/\/+$/, "");
  if (suffix === "/chat/completions" && /\/chat\/completions$/i.test(clean)) {
    return clean;
  }
  return clean + suffix;
}

function json(res, status, body) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
  });
  res.end(JSON.stringify(body));
}

function problem(code, message) {
  return Object.assign(new Error(message), { httpCode: code });
}

function verifyLocalRequest(req) {
  const origin = req.headers.origin;
  if (
    (origin && origin !== "http://" + req.headers.host) ||
    req.headers["sec-fetch-site"] === "cross-site"
  ) {
    throw problem(403, "请从本机 Findex 工作台发起请求。");
  }
  const ct = req.headers["content-type"]?.split(";")[0]?.trim().toLowerCase();
  if (ct !== "application/json") {
    throw problem(415, "请使用 JSON 提交请求。");
  }
}

async function bodyJSON(req, limit = 128000) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > limit) throw problem(413, "请求体过长，请精简上下文后重试。");
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    throw problem(400, "请求体应为合法 JSON。");
  }
}

async function readUpstreamJSON(response, limit = 8 * 1024 * 1024) {
  const chunks = [];
  let size = 0;
  if (!response.body) return {};
  for await (const chunk of response.body) {
    size += chunk.length;
    if (size > limit) throw problem(502, "模型响应超过长度限制。");
    chunks.push(chunk);
  }
  const text = Buffer.concat(chunks).toString("utf8");
  try {
    return JSON.parse(text);
  } catch {
    return { raw: text };
  }
}

function resolveConfig(cfg) {
  if (cfg && cfg.useEnv) {
    if (!envBaseValid || !envModel) {
      throw problem(400, "服务器未配置环境变量模型，请在 API 面板填写接口信息。");
    }
    return { baseUrl: envBaseValid, model: envModel, apiKey: envApiKey };
  }
  const baseUrl = parseBaseUrl(cfg?.baseUrl || envBaseValid || "");
  const model = String(cfg?.model || envModel || "").trim();
  const apiKey =
    cfg && Object.hasOwn(cfg, "apiKey")
      ? String(cfg.apiKey || "").trim()
      : "";
  if (!baseUrl) {
    throw problem(400, "接口地址需为 HTTPS，或本机 http://127.0.0.1 / localhost 地址。");
  }
  return { baseUrl, model, apiKey };
}

function proxyErrorStatus(upstreamStatus) {
  return [400, 401, 402, 403, 404, 422, 429].includes(upstreamStatus) ? upstreamStatus : 502;
}

function upstreamErrorMessage(status, payload) {
  const apiMsg = String(payload?.error?.message || payload?.message || "");
  if (status === 402 || /insufficient\s*balance|quota.*exceed|billing|余额不足/i.test(apiMsg)) {
    return "API 账户余额不足 (HTTP 402)，请检查模型服务商账单或切换模型后重试。" + (apiMsg ? " " + apiMsg.slice(0, 180) : "");
  }
  if (status === 401 || status === 403) {
    return "API Key 鉴权失败（" + status + "），请检查密钥及权限。" + (apiMsg ? " " + apiMsg : "");
  }
  if (status === 404) {
    return "接口路径或模型不存在（404），请核对 Base URL 与模型名称。";
  }
  if (status === 429) {
    return "模型服务触发频率或额度限制（429），请稍后重试。";
  }
  return "上游模型返回错误（HTTP " + status + "）。" + (apiMsg ? " " + apiMsg.slice(0, 180) : "");
}

let requests = [];
let active = 0;

function checkRateLimit() {
  const now = Date.now();
  requests = requests.filter((t) => t > now - 60000);
  if (active >= 8 || requests.length >= 180) {
    throw problem(429, "当前请求过于频繁，请稍后再试。");
  }
  requests.push(now);
}

async function handleModels(req, res) {
  if (req.method !== "POST") return json(res, 405, { error: "此接口仅接受 POST 请求。" });
  verifyLocalRequest(req);
  const data = await bodyJSON(req, 16000);
  const { baseUrl, apiKey } = resolveConfig(data?.config);
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), 15000);
  try {
    const headers = { Accept: "application/json" };
    if (apiKey) headers.Authorization = "Bearer " + apiKey;
    const response = await fetch(buildEndpoint(baseUrl, "/models"), {
      method: "GET",
      headers,
      signal: abort.signal,
    });
    const payload = await readUpstreamJSON(response);
    if (!response.ok) {
      const code = proxyErrorStatus(response.status);
      return json(res, code, {
        error: upstreamErrorMessage(response.status, payload),
        upstreamStatus: response.status,
        retryable: ![400, 401, 402, 403, 404, 422].includes(response.status),
      });
    }
    const list = Array.isArray(payload?.data)
      ? payload.data.map((m) => m?.id).filter((id) => typeof id === "string" && id.trim())
      : Array.isArray(payload?.models)
        ? payload.models.map((m) => m?.name || m?.id).filter(Boolean)
        : [];
    json(res, 200, { models: Array.from(new Set(list)).sort() });
  } catch (err) {
    if (!res.destroyed) {
      json(res, abort.signal.aborted ? 504 : 502, {
        error: abort.signal.aborted ? "获取模型列表超时。" : "无法连接至接口服务，请检查网络或地址。",
      });
    }
  } finally {
    clearTimeout(timer);
  }
}

async function handleTest(req, res) {
  if (req.method !== "POST") return json(res, 405, { error: "此接口仅接受 POST 请求。" });
  verifyLocalRequest(req);
  const data = await bodyJSON(req, 16000);
  const { baseUrl, model, apiKey } = resolveConfig(data?.config);
  if (!model) return json(res, 400, { error: "请先填写或选择一个模型名称。" });
  const started = Date.now();
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), 20000);
  try {
    const headers = { "Content-Type": "application/json" };
    if (apiKey) headers.Authorization = "Bearer " + apiKey;
    const response = await fetch(buildEndpoint(baseUrl, "/chat/completions"), {
      method: "POST",
      headers,
      signal: abort.signal,
      body: JSON.stringify({
        model,
        messages: [{ role: "user", content: "Reply with OK only." }],
        max_tokens: 8,
        temperature: 0,
        stream: false,
      }),
    });
    const payload = await readUpstreamJSON(response);
    const latencyMs = Date.now() - started;
    if (!response.ok) {
      const code = proxyErrorStatus(response.status);
      return json(res, code, {
        ok: false,
        latencyMs,
        error: upstreamErrorMessage(response.status, payload),
        upstreamStatus: response.status,
        retryable: ![400, 401, 402, 403, 404, 422].includes(response.status),
      });
    }
    const reply = payload?.choices?.[0]?.message?.content ?? "";
    json(res, 200, {
      ok: true,
      latencyMs,
      model: payload?.model || model,
      sample: String(reply).trim().slice(0, 40),
    });
  } catch {
    if (!res.destroyed) {
      json(res, abort.signal.aborted ? 504 : 502, {
        ok: false,
        error: abort.signal.aborted
          ? "连接测试超时（20s），请检查服务可达性。"
          : "无法建立连接，请核对接口地址与本地网络。",
      });
    }
  } finally {
    clearTimeout(timer);
  }
}

async function handleChat(req, res) {
  if (req.method !== "POST") return json(res, 405, { error: "此接口仅接受 POST 请求。" });
  verifyLocalRequest(req);
  checkRateLimit();

  const data = await bodyJSON(req, 8 * 1024 * 1024);
  const { baseUrl, model, apiKey } = resolveConfig(data?.config);
  if (!model) return json(res, 400, { error: "尚未指定模型名称，请先完成 API 配置。" });

  const messages = data?.messages;
  const valid =
    Array.isArray(messages) &&
    messages.length >= 1 &&
    messages.length <= 200 &&
    messages.every(
      (m) =>
        m &&
        ["user", "assistant"].includes(m.role) &&
        typeof m.content === "string" &&
        m.content.trim().length > 0 &&
        m.content.length <= 220000
    ) &&
    messages.at(-1).role === "user";
  if (!valid) {
    return json(res, 400, { error: "请提交 1 至 200 条有效对话消息，并以用户提问结尾。" });
  }

  const rawSystem = typeof data?.system === "string" ? data.system.trim() : "";
  if (rawSystem.length > 48000) {
    return json(res, 400, { error: `系统提示词长度超过 48,000 字符上限（当前 ${rawSystem.length} 字符）。` });
  }
  const systemContent = rawSystem || DEFAULT_SYSTEM_PROMPT;
  const wantStream = Boolean(data?.stream);
  const temperature =
    Number.isFinite(Number(data?.temperature))
      ? Math.max(0, Math.min(2, Number(data.temperature)))
      : 0.3;
  const maxTokens =
    Number.isInteger(Number(data?.max_tokens))
      ? Math.max(64, Math.min(32768, Number(data.max_tokens)))
      : 4096;
  const rawReasoningEffort = typeof data?.reasoning_effort === "string" ? data.reasoning_effort.trim().toLowerCase() : "";
  const reasoningEffort = ["minimal", "low", "medium", "high", "xhigh"].includes(rawReasoningEffort) ? rawReasoningEffort : "";
  const promptCacheKey = typeof data?.prompt_cache_key === "string" ? data.prompt_cache_key.trim().slice(0, 128) : "";

  active++;
  const abort = new AbortController();
  const timeout = setTimeout(() => abort.abort(), 240000);
  const disconnect = () => {
    if (!res.writableEnded) abort.abort();
  };
  res.once("close", disconnect);

  try {
    const headers = { "Content-Type": "application/json" };
    if (apiKey) headers.Authorization = "Bearer " + apiKey;

    const bodyPayload = {
      model,
      messages: [
        { role: "system", content: systemContent },
        ...messages.map(({ role, content }) => ({ role, content })),
      ],
      stream: wantStream,
      max_tokens: maxTokens,
    };
    if (data.json === true && new URL(baseUrl).hostname === "api.deepseek.com") {
      bodyPayload.response_format = {type:"json_object"};
      if (/^deepseek-(flash|v4)/i.test(model) && !["high", "xhigh"].includes(reasoningEffort)) {
        bodyPayload.thinking = {type:"disabled"};
      }
    }
    if (wantStream) {
      bodyPayload.stream_options = { include_usage: true };
    }
    if (reasoningEffort) {
      bodyPayload.reasoning_effort = reasoningEffort;
    }
    if (promptCacheKey) {
      bodyPayload.prompt_cache_key = promptCacheKey;
    }
    if (!/^o[134]/i.test(model)) {
      bodyPayload.temperature = temperature;
    }

    const endpointUrl = buildEndpoint(baseUrl, "/chat/completions");
    let activePayload = { ...bodyPayload };
    let response = await fetch(endpointUrl, {
      method: "POST",
      headers,
      signal: abort.signal,
      body: JSON.stringify(activePayload),
    });

    // Gracefully handle legacy providers rejecting optional v5/Codex params or large max_tokens with 400/422.
    let errPayload = null;
    for (let attempt = 0; attempt < 3 && !response.ok && (response.status === 400 || response.status === 422); attempt++) {
      errPayload = await readUpstreamJSON(response);
      const errMsg = String(errPayload?.error?.message || errPayload?.message || errPayload?.raw || "");
      const nextPayload = { ...activePayload };
      let changed = false;
      if (nextPayload.max_tokens > 8192 && /max_tokens|output_tokens|token|range|exceed|limit/i.test(errMsg)) {
        const capM = /(?:<=|max(?:imum)?|up to|range\s*\[\s*\d+\s*,\s*|between\s+\d+\s+and\s+)(\d{4,5})/i.exec(errMsg);
        const parsedCap = capM ? Number(capM[1]) : 0;
        const stepped = parsedCap >= 2048 && parsedCap < nextPayload.max_tokens
          ? parsedCap
          : nextPayload.max_tokens > 16384 ? 16384 : 8192;
        nextPayload.max_tokens = stepped;
        changed = true;
      }
      if (nextPayload.reasoning_effort && (!changed || /reasoning_effort|reasoning|unknown|extra|unrecognized|unsupported/i.test(errMsg))) {
        delete nextPayload.reasoning_effort;
        changed = true;
      }
      if (nextPayload.prompt_cache_key && (!changed || /prompt_cache_key|cache_key|unknown|extra|unrecognized|unsupported/i.test(errMsg))) {
        delete nextPayload.prompt_cache_key;
        changed = true;
      }
      if (nextPayload.stream_options && (!changed || /stream_options|unknown|extra|unrecognized/i.test(errMsg))) {
        delete nextPayload.stream_options;
        changed = true;
      }
      if (!changed) break;
      activePayload = nextPayload;
      errPayload = null;
      response = await fetch(endpointUrl, {
        method: "POST",
        headers,
        signal: abort.signal,
        body: JSON.stringify(activePayload),
      });
    }

    if (!response.ok) {
      if (!errPayload) errPayload = await readUpstreamJSON(response);
      const code = proxyErrorStatus(response.status);
      return json(res, code, {
        error: upstreamErrorMessage(response.status, errPayload),
        upstreamStatus: response.status,
        retryable: ![400, 401, 402, 403, 404, 422].includes(response.status),
      });
    }

    if (wantStream && response.body) {
      res.writeHead(200, {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-store",
        Connection: "keep-alive",
      });
      for await (const chunk of response.body) {
        if (res.destroyed) break;
        res.write(chunk);
      }
      if (!res.writableEnded) res.end();
      return;
    }

    const result = await readUpstreamJSON(response);
    const choice = result?.choices?.[0]?.message;
    const text = choice?.content;
    const reasoning = choice?.reasoning_content || "";
    if (typeof text !== "string" || !text.trim()) {
      return json(res, 502, { error: "模型未返回有效文本内容，请重试。" });
    }
    const rawUsage = result?.usage;
    const usage =
      rawUsage && typeof rawUsage === "object"
        ? (() => {
            const prompt_tokens = Number(rawUsage.prompt_tokens ?? rawUsage.input_tokens) || 0;
            const completion_tokens = Number(rawUsage.completion_tokens ?? rawUsage.output_tokens) || 0;
            const total_tokens = Number(rawUsage.total_tokens) || (prompt_tokens + completion_tokens);
            const cached_tokens = Math.min(
              prompt_tokens || Number.MAX_SAFE_INTEGER,
              Number(
                rawUsage.prompt_cache_hit_tokens ??
                  rawUsage.prompt_tokens_details?.cached_tokens ??
                  rawUsage.cache_read_input_tokens ??
                  0
              ) || 0
            );
            const reasoning_tokens = Number(rawUsage.completion_tokens_details?.reasoning_tokens ?? rawUsage.reasoning_tokens ?? 0) || 0;
            return {
              prompt_tokens,
              completion_tokens,
              total_tokens,
              ...(rawUsage.prompt_cache_hit_tokens != null ? { prompt_cache_hit_tokens: Number(rawUsage.prompt_cache_hit_tokens) || 0 } : {}),
              ...(rawUsage.prompt_cache_miss_tokens != null ? { prompt_cache_miss_tokens: Number(rawUsage.prompt_cache_miss_tokens) || 0 } : {}),
              ...(rawUsage.prompt_tokens_details && typeof rawUsage.prompt_tokens_details === "object" ? { prompt_tokens_details: rawUsage.prompt_tokens_details } : {}),
              ...(rawUsage.cache_read_input_tokens != null ? { cache_read_input_tokens: Number(rawUsage.cache_read_input_tokens) || 0 } : {}),
              ...(rawUsage.cache_creation_input_tokens != null ? { cache_creation_input_tokens: Number(rawUsage.cache_creation_input_tokens) || 0 } : {}),
              ...(rawUsage.completion_tokens_details && typeof rawUsage.completion_tokens_details === "object" ? { completion_tokens_details: rawUsage.completion_tokens_details } : {}),
              cached_tokens,
              reasoning_tokens,
            };
          })()
        : null;
    json(res, 200, {
      text: text.trim(),
      reasoning: typeof reasoning === "string" ? reasoning.trim() : "",
      model: result?.model || model,
      finish_reason: result?.choices?.[0]?.finish_reason || null,
      usage,
    });
  } catch {
    if (!res.destroyed && !res.headersSent) {
      json(res, abort.signal.aborted ? 504 : 502, {
        error: abort.signal.aborted
          ? "模型响应超时，请稍后重试。"
          : "无法连接模型服务，请检查接口地址与网络。",
      });
    } else if (!res.writableEnded) {
      res.end();
    }
  } finally {
    clearTimeout(timeout);
    res.off("close", disconnect);
    active--;
  }
}

/* ==================== REAL-TIME MULTI-ASSET MARKET ENGINE ==================== */

const MARKET_CATALOG = globalThis.FinMarket.assets;
const MARKET_BY_ID = new Map(MARKET_CATALOG.map(a => [a.id, a]));
const fetchAssetMarket = globalThis.FinMarket.load;
let updatingStocks, lastDirectoryAttempt=0;
async function currentDirectory() {
  const today=new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Shanghai"}).format(Date.now());
  if (FinStocks.catalog.date<today && !updatingStocks && Date.now()-lastDirectoryAttempt>300000) {
    lastDirectoryAttempt=Date.now();
    updatingStocks=fetchDirectory().then(FinStocks.install).catch(()=>{}).finally(()=>{updatingStocks=null;});
  }
  if(updatingStocks) await updatingStocks;
  return FinStocks.catalog;
}

async function handleMarket(req, res, urlObj) {
  if (req.method !== "GET") return json(res, 405, { error: "仅支持 GET 请求。" });
  const rawId = String(urlObj.searchParams.get("id") || urlObj.searchParams.get("q") || "csi300").trim();
  const emParam = String(urlObj.searchParams.get("em") || "").trim();
  const nameParam = String(urlObj.searchParams.get("name") || "").trim();
  let asset = FinMarket.resolve(rawId);
  if (!asset && /\d{6}/.test(rawId)) {await currentDirectory(); asset=FinMarket.resolve(rawId);}
  if (!asset && emParam && /^(0|1|105|106|107|116)\.[A-Za-z0-9._-]+$/.test(emParam)) {
    const resolved = await FinMarket.resolveAny(emParam);
    if (resolved) asset = nameParam ? { ...resolved, name: nameParam } : resolved;
  }
  if (!asset) asset = await FinMarket.resolveAny(rawId);
  if (!asset) return json(res, 404, { error: "未知资产标的。" });
  const rawRange = Number(urlObj.searchParams.get("range") || 3);
  const months = [1, 3, 6, 12, 36, 60, 120, 240].includes(rawRange) ? rawRange : 3;
  const fresh = urlObj.searchParams.get("fresh") === "1";
  const quoteOnly = urlObj.searchParams.get("quote") === "1";
  const data = await fetchAssetMarket(asset, months, fresh, quoteOnly);
  if (!data) return json(res, 502, { error: "暂时无法获取实时行情，请稍后重试。" });
  json(res, 200, data);
}

async function handleMarketSearch(req, res, urlObj) {
  if (req.method !== "GET") return json(res, 405, { error: "仅支持 GET 请求。" });
  const q = String(urlObj.searchParams.get("q") || "").trim();
  if (!q || q.length > 60) return json(res, 400, { error: "请输入 1–60 字证券名称或代码。" });
  const limit = Math.max(1, Math.min(12, Math.trunc(Number(urlObj.searchParams.get("limit")) || 6)));
  const items = await FinMarket.searchSecurities(q, limit);
  json(res, 200, { query: q, items });
}

async function handleFinancials(req, res, urlObj) {
  if (req.method !== "GET") return json(res, 405, { error: "仅支持 GET 请求。" });
  const q = String(urlObj.searchParams.get("q") || urlObj.searchParams.get("id") || "").trim();
  if (!q || q.length > 60) return json(res, 400, { error: "请提供有效的上市公司名称或代码。" });
  if (/\d{6}/.test(q)) await currentDirectory();
  const periods = Math.max(1, Math.min(12, Math.trunc(Number(urlObj.searchParams.get("periods")) || 6)));
  const includeAnnouncements = urlObj.searchParams.get("ann") !== "0";
  const data = await FinMarket.loadFinancials(q, periods, includeAnnouncements);
  if (!data) return json(res, 404, { error: "未获取到该标的的公开财报数据。" });
  json(res, 200, data);
}

function isPrivateIp(addr, opts = null) {
  return FinMarket.isPrivateIpAddress(addr, opts);
}

function extractByokSearchKeys(req) {
  const keys = {};
  const map = [
    ["tavily", "x-search-tavily"],
    ["brave", "x-search-brave"],
    ["serper", "x-search-serper"],
    ["bocha", "x-search-bocha"],
    ["jina", "x-search-jina"],
    ["s2", "x-search-s2"],
  ];
  for (const [k, hdr] of map) {
    const val = req.headers[hdr];
    if (typeof val === "string" && val.trim() && val.trim().length <= 256) {
      keys[k] = val.trim();
    }
  }
  return keys;
}

async function handleWebSearch(req, res, urlObj) {
  if (req.method !== "GET") return json(res, 405, { error: "仅支持 GET 请求。" });
  const q = String(urlObj.searchParams.get("q") || "").trim();
  if (!q || q.length > 200) return json(res, 400, { error: "请提供 1–200 字搜索词。" });
  const count = Math.max(1, Math.min(12, Math.trunc(Number(urlObj.searchParams.get("count")) || 6)));
  const site = String(urlObj.searchParams.get("site") || "").trim().slice(0, 80);
  const scope = String(urlObj.searchParams.get("scope") || "web").trim().slice(0, 24);
  const fresh = urlObj.searchParams.get("fresh") === "1";
  const keys = extractByokSearchKeys(req);
  const data = await FinMarket.loadWebSearch(q, count, site, { scope, fresh, keys });
  json(res, 200, data);
}

async function handleNewsWire(req, res, urlObj) {
  if (req.method !== "GET") return json(res, 405, { error: "仅支持 GET 请求。" });
  const q = String(urlObj.searchParams.get("q") || urlObj.searchParams.get("query") || "").trim().slice(0, 160);
  const market = String(urlObj.searchParams.get("market") || "").trim().slice(0, 24);
  const count = Math.max(1, Math.min(18, Math.trunc(Number(urlObj.searchParams.get("count")) || 10)));
  const fresh = urlObj.searchParams.get("fresh") === "1";
  const data = await FinMarket.loadNewsWire({ query: q, market: market || undefined, count, fresh });
  json(res, 200, data);
}

async function validatePublicHost(hostname) {
  const h = String(hostname || "").trim().toLowerCase().replace(/^\[|\]$/g, "").replace(/\.$/, "");
  if (!h || h === "localhost" || h.endsWith(".localhost") || h.endsWith(".local") || h.endsWith(".internal") || h.endsWith(".home.arpa") || h.endsWith(".lan")) {
    throw problem(403, "目标域名为本机或内网保留域名，已拒绝访问。");
  }
  if (isPrivateIp(h)) {
    throw problem(403, "目标地址为内网或保留 IP，已拒绝访问。");
  }
  let addrs;
  try { addrs = await dnsLookup(h, { all: true }); }
  catch { throw problem(502, "无法解析目标域名。"); }
  if (!addrs.length || addrs.some(a => isPrivateIp(a.address, { allowFakeIpTun: true }))) {
    throw problem(403, "目标域名解析至内网或保留地址，已拒绝访问。");
  }
}

async function handleFilings(req, res, urlObj) {
  if (req.method !== "GET") return json(res, 405, { error: "仅支持 GET 请求。" });
  const symbol = String(urlObj.searchParams.get("symbol") || "").trim().slice(0, 60);
  const q = String(urlObj.searchParams.get("q") || urlObj.searchParams.get("query") || "").trim().slice(0, 160);
  const url = String(urlObj.searchParams.get("url") || "").trim();
  const section = String(urlObj.searchParams.get("section") || "").trim().slice(0, 32);
  if (!symbol && !q && !url) return json(res, 400, { error: "请提供证券代码 symbol、检索词 q 或官方申报链接 url。" });
  if (/\d{6}/.test(symbol + q)) await currentDirectory();
  const market = String(urlObj.searchParams.get("market") || "").trim().slice(0, 16);
  const type = String(urlObj.searchParams.get("type") || urlObj.searchParams.get("category") || "").trim().slice(0, 32);
  const forms = String(urlObj.searchParams.get("forms") || "").trim().slice(0, 80);
  const from = String(urlObj.searchParams.get("from") || "").trim().slice(0, 16);
  const to = String(urlObj.searchParams.get("to") || "").trim().slice(0, 16);
  const count = Math.max(1, Math.min(15, Math.trunc(Number(urlObj.searchParams.get("count")) || 8)));
  const maxChars = Math.max(1200, Math.min(18000, Math.trunc(Number(urlObj.searchParams.get("maxChars")) || 6500)));
  const offset = Math.max(0, Math.trunc(Number(urlObj.searchParams.get("offset")) || 0));
  const fresh = urlObj.searchParams.get("fresh") === "1";
  try {
    const data = await FinMarket.loadFilings({
      symbol, query: q, url, section, market, category: type, forms, from, to, count, maxChars, offset, fresh,
      validateHost: validatePublicHost,
    });
    json(res, 200, data);
  } catch (err) {
    json(res, err?.httpCode || 502, { error: err.message || "公告/申报文件检索失败。" });
  }
}

async function handleFilingSection(req, res, urlObj) {
  if (req.method !== "GET") return json(res, 405, { error: "仅支持 GET 请求。" });
  const target = String(urlObj.searchParams.get("url") || "").trim();
  if (!FinMarket.isSafePublicUrl(target)) return json(res, 400, { error: "仅允许读取公开的 HTTP/HTTPS 官方申报链接。" });
  const section = String(urlObj.searchParams.get("section") || "summary").trim().slice(0, 32);
  const maxChars = Math.max(1200, Math.min(18000, Math.trunc(Number(urlObj.searchParams.get("maxChars")) || 6500)));
  const offset = Math.max(0, Math.trunc(Number(urlObj.searchParams.get("offset")) || 0));
  try {
    const data = await FinMarket.loadFilingSection(target, section, { maxChars, offset, validateHost: validatePublicHost });
    json(res, 200, data);
  } catch (err) {
    json(res, err?.httpCode || 502, { error: err.message || "申报章节解析失败。" });
  }
}

async function handleConsensus(req, res, urlObj) {
  if (req.method !== "GET") return json(res, 405, { error: "仅支持 GET 请求。" });
  const symbol = String(urlObj.searchParams.get("q") || urlObj.searchParams.get("symbol") || "").trim().slice(0, 60);
  const query = String(urlObj.searchParams.get("query") || "").trim().slice(0, 100);
  const scope = String(urlObj.searchParams.get("scope") || "").trim().slice(0, 32);
  const include = String(urlObj.searchParams.get("include") || "").trim().slice(0, 120);
  const reportInfoCode = String(urlObj.searchParams.get("reportInfoCode") || "").trim().slice(0, 80);
  const count = Math.max(1, Math.min(12, Math.trunc(Number(urlObj.searchParams.get("count")) || 6)));
  const fresh = urlObj.searchParams.get("fresh") === "1";
  if (/\d{6}/.test(symbol)) await currentDirectory();
  try {
    const data = await FinMarket.loadAnalystConsensus({ symbol, query, scope: scope || undefined, include, reportInfoCode, count, fresh });
    json(res, 200, data);
  } catch (err) {
    json(res, err?.httpCode || 502, { error: err.message || "一致预期与研报获取失败。" });
  }
}

async function handleYieldCurves(req, res, urlObj) {
  if (req.method !== "GET") return json(res, 405, { error: "仅支持 GET 请求。" });
  const market = String(urlObj.searchParams.get("market") || "both").trim().slice(0, 24);
  const days = Math.max(1, Math.min(10, Math.trunc(Number(urlObj.searchParams.get("days")) || 5)));
  const includeMoneyMarket = urlObj.searchParams.get("rates") !== "0";
  const fresh = urlObj.searchParams.get("fresh") === "1";
  const data = await FinMarket.loadYieldCurves({ market, days, includeMoneyMarket, fresh });
  json(res, 200, data);
}

async function handlePapers(req, res, urlObj) {
  if (req.method !== "GET") return json(res, 405, { error: "仅支持 GET 请求。" });
  const q = String(urlObj.searchParams.get("q") || urlObj.searchParams.get("query") || "").trim();
  if (!q || q.length > 200) return json(res, 400, { error: "请提供 1–200 字学术检索词。" });
  const count = Math.max(1, Math.min(12, Math.trunc(Number(urlObj.searchParams.get("count")) || 6)));
  const yearFrom = Math.trunc(Number(urlObj.searchParams.get("yearFrom")) || 0);
  const domain = String(urlObj.searchParams.get("domain") || "finance").trim().slice(0, 24);
  const sort = String(urlObj.searchParams.get("sort") || "relevance").trim().slice(0, 24);
  const includePreprints = urlObj.searchParams.get("preprints") !== "0";
  const fresh = urlObj.searchParams.get("fresh") === "1";
  const keys = extractByokSearchKeys(req);
  const data = await FinMarket.loadPapers({ query: q, count, yearFrom, domain, sort, includePreprints, fresh, keys });
  json(res, 200, data);
}

async function handleWebFetch(req, res, urlObj) {
  if (req.method !== "GET") return json(res, 405, { error: "仅支持 GET 请求。" });
  const target = String(urlObj.searchParams.get("url") || "").trim();
  if (!FinMarket.isSafePublicUrl(target)) return json(res, 400, { error: "仅允许访问公开的 HTTP/HTTPS 域名地址。" });
  const maxChars = Math.max(800, Math.min(28000, Math.trunc(Number(urlObj.searchParams.get("maxChars")) || 6000)));
  const offset = Math.max(0, Math.trunc(Number(urlObj.searchParams.get("offset")) || 0));
  const search = String(urlObj.searchParams.get("search") || "").trim().slice(0, 120);
  const section = String(urlObj.searchParams.get("section") || "").trim().slice(0, 80);
  const mode = String(urlObj.searchParams.get("mode") || "auto").trim().slice(0, 24);
  const jinaFallback = urlObj.searchParams.get("jinaFallback") === "1" || mode === "jina";
  const fresh = urlObj.searchParams.get("fresh") === "1";
  const keys = extractByokSearchKeys(req);
  try {
    const data = await FinMarket.loadFetchUrl(target, maxChars, {
      offset, search, section, mode, jinaFallback, fresh, keys, validateHost: validatePublicHost,
    });
    json(res, 200, data);
  } catch (err) {
    json(res, err?.httpCode || 502, { error: err.message || "网页抓取失败。" });
  }
}

async function handleMacro(req, res, urlObj) {
  if (req.method !== "GET") return json(res, 405, { error: "仅支持 GET 请求。" });
  const raw = String(urlObj.searchParams.get("ids") || urlObj.searchParams.get("q") || "").trim();
  const ids = raw.split(",").map(s => s.trim()).filter(Boolean).slice(0, 8);
  if (!ids.length) return json(res, 400, { error: "请提供至少一个宏观指标代码。" });
  const count = Math.max(1, Math.min(24, Math.trunc(Number(urlObj.searchParams.get("count")) || 6)));
  const data = await FinMarket.loadMacro(ids, count);
  json(res, 200, data);
}

async function handleMarketIntel(req, res, urlObj) {
  if (req.method !== "GET") return json(res, 405, { error: "仅支持 GET 请求。" });
  const q = String(urlObj.searchParams.get("q") || urlObj.searchParams.get("id") || "").trim();
  if (!q || q.length > 60) return json(res, 400, { error: "请提供有效的证券名称或代码。" });
  if (/\d{6}/.test(q)) await currentDirectory();
  const incRaw = String(urlObj.searchParams.get("include") || "").trim();
  const includeList = incRaw ? incRaw.split(",").map(s => s.trim()).filter(Boolean) : null;
  const data = await FinMarket.loadMarketIntel(q, includeList);
  if (!data) return json(res, 404, { error: "未获取到该标的的市场情报数据。" });
  json(res, 200, data);
}

async function handleMarketBoard(req, res, urlObj) {
  if (req.method !== "GET") return json(res, 405, { error: "仅支持 GET 请求。" });
  const idsParam = urlObj.searchParams.get("ids") || FinMarket.homeAssets.filter(a=>a.core).map(a=>a.id).join(",");
  const fresh = urlObj.searchParams.get("fresh") === "1";
  const assets = idsParam
    .split(",")
    .map((s) => MARKET_BY_ID.get(s.trim().toLowerCase()))
    .filter(Boolean)
    .slice(0, 18);
  const items = await Promise.all(
    assets.map(async (asset) => {
      const d = await fetchAssetMarket(asset, 1, fresh);
      if (!d) return null;
      return {
        id: d.id,
        name: d.name,
        code: d.code,
        cat: d.cat,
        prefix: d.prefix,
        digits: d.digits,
        price: d.price,
        prevClose: d.prevClose,
        dayChangePct: d.dayChangePct,
        periodChangePct: d.periodChangePct,
        spark: d.values.slice(-22),
        source: d.source,
        live: d.live,
        stale: d.stale,
        marketState: d.marketState,
        quoteDate: d.quoteDate,
        quoteTime: d.quoteTime,
        updatedAt: d.updatedAt,
      };
    })
  );
  json(res, 200, { items: items.filter(Boolean), updatedAt: Date.now() });
}

const server = createServer(async (req, res) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "no-referrer");
  if (!hostnames.has(req.headers.host)) {
    return json(res, 403, { error: "仅接受本机 Findex 工作台请求。" });
  }
  try {
    const urlObj = new URL(req.url, "http://" + req.headers.host);
    const pathname = decodeURIComponent(urlObj.pathname);
    // Only the loopback UI may render these already installed user fonts.
    if (pathname.startsWith("/api/local-font/")) {
      const variant = /^\/api\/local-font\/(sans|serif)-(regular|italic)$/.exec(pathname);
      if (!variant || req.method !== "GET" || !process.env.LOCALAPPDATA) {
        return json(res, 404, {error:"本机未找到字体"});
      }
      if (req.headers["sec-fetch-site"] !== "same-origin" || req.headers["sec-fetch-dest"] !== "font" ||
          (req.headers.origin && req.headers.origin !== urlObj.origin)) {
        return json(res, 403, {error:"仅供本机工作台显示"});
      }
      const family = variant[1] === "sans" ? "Sans" : "Serif";
      const style = variant[2] === "regular" ? "Romans" : "Italics";
      const filename = "Anthropic" + family + "-" + style + "-Variable-25x258.ttf";
      const fontFile = path.join(process.env.LOCALAPPDATA, "Microsoft", "Windows", "Fonts", filename);
      const bytes = await readFile(fontFile).catch(() => null);
      if (!bytes) return json(res, 404, { error: "本机未安装可选显示字体，已回退系统学术字体栈" });
      res.writeHead(200, {"Content-Type":"font/ttf", "Cache-Control":"private, no-store", "Cross-Origin-Resource-Policy":"same-origin"});
      return res.end(bytes);
    }
    if (pathname === "/api/status" && req.method === "GET") {
      return json(res, 200, {
        proxy: true,
        available: Boolean(envBaseValid && envModel),
        model: envBaseValid && envModel ? envModel : null,
      });
    }
    const READONLY_DATA_ROUTES = new Set([
      "/api/stocks", "/api/market", "/api/market/board", "/api/market/search",
      "/api/financials", "/api/market-intel", "/api/macro",
      "/api/web/search", "/api/web-search",
      "/api/web/fetch", "/api/fetch-url",
      "/api/news", "/api/news-wire",
      "/api/filings", "/api/filings/section",
      "/api/consensus",
      "/api/yield-curves", "/api/yield-curve",
      "/api/papers",
    ]);
    if (READONLY_DATA_ROUTES.has(pathname)) {
      const origin = req.headers.origin;
      const localReader = origin === "null" || /^https?:\/\/(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/.test(origin || "");
      if (localReader && (req.method === "GET" || req.method === "OPTIONS")) {
        res.setHeader("Access-Control-Allow-Origin", origin);
        res.setHeader("Vary", "Origin");
        if (req.method === "OPTIONS" && req.headers["access-control-request-method"] === "GET") {
          res.setHeader("Access-Control-Allow-Methods", "GET");
          res.setHeader("Access-Control-Allow-Headers", "x-search-tavily, x-search-brave, x-search-serper, x-search-bocha, x-search-jina, x-search-s2");
          if (req.headers["access-control-request-private-network"] === "true") {
            res.setHeader("Access-Control-Allow-Private-Network", "true");
          }
          res.writeHead(204);
          return res.end();
        }
      }
      if (pathname === "/api/stocks") return req.method === "GET" ? json(res, 200, await currentDirectory()) : json(res, 405, { error: "仅支持 GET 请求。" });
      if (pathname === "/api/market/search") return await handleMarketSearch(req, res, urlObj);
      if (pathname === "/api/financials") return await handleFinancials(req, res, urlObj);
      if (pathname === "/api/market-intel") return await handleMarketIntel(req, res, urlObj);
      if (pathname === "/api/web/search" || pathname === "/api/web-search") return await handleWebSearch(req, res, urlObj);
      if (pathname === "/api/web/fetch" || pathname === "/api/fetch-url") return await handleWebFetch(req, res, urlObj);
      if (pathname === "/api/news" || pathname === "/api/news-wire") return await handleNewsWire(req, res, urlObj);
      if (pathname === "/api/filings") return await handleFilings(req, res, urlObj);
      if (pathname === "/api/filings/section") return await handleFilingSection(req, res, urlObj);
      if (pathname === "/api/consensus") return await handleConsensus(req, res, urlObj);
      if (pathname === "/api/yield-curves" || pathname === "/api/yield-curve") return await handleYieldCurves(req, res, urlObj);
      if (pathname === "/api/papers") return await handlePapers(req, res, urlObj);
      if (pathname === "/api/macro") return await handleMacro(req, res, urlObj);
      return pathname === "/api/market" ? await handleMarket(req, res, urlObj) : await handleMarketBoard(req, res, urlObj);
    }
    if (pathname === "/api/models") return await handleModels(req, res);
    if (pathname === "/api/test") return await handleTest(req, res);
    if (pathname === "/api/chat") return await handleChat(req, res);

    if (!["GET", "HEAD"].includes(req.method)) {
      return json(res, 405, { error: "请求方法不受支持。" });
    }
    if (
      pathname.includes("\\") ||
      pathname.includes("\0") ||
      pathname.split("/").some((s) => s.startsWith(".") || s.includes(":"))
    ) {
      return json(res, 404, { error: "文件不存在。" });
    }
    const requested = path.join(root, pathname === "/" ? "index.html" : pathname);
    const file = await realpath(requested);
    const relative = path.relative(root, file);
    const type = mime.get(path.extname(file).toLowerCase());
    if (
      !type ||
      relative.startsWith("..") ||
      path.isAbsolute(relative) ||
      !(await stat(file)).isFile()
    ) {
      return json(res, 404, { error: "文件不存在。" });
    }
    const body = req.method === "HEAD" ? null : await readFile(file);
    res.writeHead(200, { "Content-Type": type, "Cache-Control": "no-cache" });
    res.end(body);
  } catch (error) {
    const code =
      error.httpCode ||
      (error instanceof URIError
        ? 400
        : ["ENOENT", "ENOTDIR"].includes(error.code)
          ? 404
          : 500);
    if (!res.destroyed && !res.headersSent) {
      json(res, code, {
        error: error.httpCode
          ? error.message
          : code === 404
            ? "文件不存在。"
            : "无法处理请求。",
      });
    }
  }
});

server.requestTimeout = 300000;
server.keepAliveTimeout = 65000;
server.headersTimeout = 70000;
server.listen(port, "127.0.0.1", () =>
  console.log("Findex: http://127.0.0.1:" + port)
);
