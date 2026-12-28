// ==UserScript==
// @name         GitHub 翻译器
// @namespace    https://github.com/pacojido756-rgb/translator
// @version      1.0.0
// @description  在 GitHub 页面右下角加一个按钮，一键把 README、Issue、PR 等英文内容翻译成中文，再点一次还原。
// @author       pacojido756-rgb
// @match        https://github.com/*
// @grant        none
// @license      MIT
// ==/UserScript==

(function () {
  "use strict";

  const TARGET = "zh-CN";
  const SEP = "\n@@@\n";
  const encoder = new TextEncoder();
  const byteLen = (s) => encoder.encode(s).length;
  let translated = false;
  let busy = false;
  const originals = new Map(); // element -> original innerHTML

  const cache = (() => {
    try { return JSON.parse(localStorage.getItem("gh-translator-cache") || "{}"); }
    catch { return {}; }
  })();
  function cacheSave() {
    try {
      const keys = Object.keys(cache);
      if (keys.length > 4000) keys.slice(0, keys.length - 4000).forEach((k) => delete cache[k]);
      localStorage.setItem("gh-translator-cache", JSON.stringify(cache));
    } catch {}
  }
  function hash(s) {
    let h = 5381;
    for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0;
    return h.toString(36);
  }

  async function translateChunk(text) {
    const key = "mymemory|auto|" + TARGET + "|" + hash(text) + "|" + text.length;
    if (cache[key]) return cache[key];
    const p = new URLSearchParams({ q: text, langpair: "en|" + TARGET });
    const r = await fetch("https://api.mymemory.translated.net/get?" + p);
    if (!r.ok) throw new Error("翻译服务返回 " + r.status);
    const d = await r.json();
    const out = d && d.responseData ? d.responseData.translatedText : "";
    if (!out || /MYMEMORY WARNING|QUERY LENGTH LIMIT|INVALID/i.test(out)) {
      throw new Error("MyMemory 免费额度可能已用完，明天再试。");
    }
    cache[key] = out;
    return out;
  }

  function collectElements() {
    const selectors = [
      ".markdown-body p",
      ".markdown-body h1, .markdown-body h2, .markdown-body h3, .markdown-body h4",
      ".markdown-body li",
      ".markdown-body td, .markdown-body th",
      ".markdown-body blockquote",
      "[data-testid='issue-title']",
      ".js-issue-title",
      "bdi.js-issue-title",
      "p.f4.my-3", // repo description
    ];
    const seen = new Set();
    const els = [];
    for (const sel of selectors) {
      document.querySelectorAll(sel).forEach((el) => {
        if (seen.has(el)) return;
        // skip nested duplicates (li containing p, blockquote containing p)
        for (const other of els) if (other.contains(el) || el.contains(other)) return;
        const text = (el.innerText || "").trim();
        const letters = (text.match(/[A-Za-z]/g) || []).length;
        const han = (text.match(/[\u4e00-\u9fff]/g) || []).length;
        if (letters < 8 || han > letters) return; // already Chinese / too short
        if (el.closest("pre, code")) return;
        seen.add(el);
        els.push(el);
      });
    }
    return els;
  }

  async function translatePage(btn) {
    const els = collectElements();
    if (!els.length) {
      btn.textContent = "这页没有可翻译的英文";
      setTimeout(() => (btn.textContent = "🌐 翻译此页"), 2000);
      return;
    }
    const texts = els.map((el) => (el.innerText || "").trim().replace(/\s+/g, " "));
    // batch into <=400-byte requests
    const batches = [];
    let cur = [], curLen = 0;
    texts.forEach((t, i) => {
      const len = byteLen(t) + 8;
      if (cur.length && curLen + len > 400) { batches.push(cur); cur = []; curLen = 0; }
      // a single very long paragraph gets truncated per request by the API;
      // split it by sentences into its own pseudo-batches
      if (len > 400) {
        const parts = t.match(/[^.!?]+[.!?]?/g) || [t];
        let buf = "";
        for (const part of parts) {
          if (byteLen(buf + part) > 400 && buf) { cur.push({ i, text: buf, partial: true }); buf = part; }
          else buf += part;
        }
        if (buf) cur.push({ i, text: buf, partial: true });
        batches.push(cur); cur = []; curLen = 0;
        return;
      }
      cur.push({ i, text: t });
      curLen += len;
    });
    if (cur.length) batches.push(cur);

    const results = new Map(); // index -> translated string (concatenated for partials)
    let done = 0;
    for (const batch of batches) {
      const joined = batch.map((b) => b.text).join(SEP);
      const out = await translateChunk(joined);
      const parts = out.split(/\s*@@@\s*/);
      if (parts.length === batch.length) {
        batch.forEach((b, j) => {
          results.set(b.i, (results.get(b.i) || "") + parts[j].trim());
        });
      } else {
        for (const b of batch) {
          const one = await translateChunk(b.text);
          results.set(b.i, (results.get(b.i) || "") + one.trim());
        }
      }
      done += batch.length;
      btn.textContent = "翻译中… " + Math.min(done, els.length) + "/" + els.length;
    }
    cacheSave();
    els.forEach((el, i) => {
      if (!results.has(i)) return;
      if (!originals.has(el)) originals.set(el, el.innerHTML);
      el.textContent = results.get(i);
    });
    translated = true;
    btn.textContent = "↩ 还原原文";
  }

  function restorePage(btn) {
    originals.forEach((html, el) => { if (el.isConnected) el.innerHTML = html; });
    originals.clear();
    translated = false;
    btn.textContent = "🌐 翻译此页";
  }

  function ensureButton() {
    if (document.getElementById("gh-translator-btn")) return;
    const btn = document.createElement("button");
    btn.id = "gh-translator-btn";
    btn.type = "button";
    btn.textContent = "🌐 翻译此页";
    btn.style.cssText = [
      "position:fixed", "right:18px", "bottom:18px", "z-index:99999",
      "padding:10px 18px", "border-radius:999px", "border:1px solid rgba(0,0,0,.15)",
      "background:#315efb", "color:#fff", "font-size:14px", "font-weight:600",
      "cursor:pointer", "box-shadow:0 6px 24px rgba(0,0,0,.25)",
    ].join(";");
    btn.addEventListener("click", async () => {
      if (busy) return;
      if (translated) { restorePage(btn); return; }
      busy = true;
      btn.textContent = "翻译中…";
      try {
        await translatePage(btn);
      } catch (e) {
        btn.textContent = "⚠ " + (e.message || "翻译失败");
        setTimeout(() => { if (!translated) btn.textContent = "🌐 翻译此页"; }, 3500);
      } finally {
        busy = false;
      }
    });
    document.body.appendChild(btn);
  }

  ensureButton();
  // GitHub is a SPA: re-add the button and reset state on navigation
  let lastUrl = location.href;
  new MutationObserver(() => {
    ensureButton();
    if (location.href !== lastUrl) {
      lastUrl = location.href;
      originals.clear();
      translated = false;
      const btn = document.getElementById("gh-translator-btn");
      if (btn && !busy) btn.textContent = "🌐 翻译此页";
    }
  }).observe(document.documentElement, { childList: true, subtree: true });
})();
