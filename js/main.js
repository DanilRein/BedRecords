/* =========================================================
   BED RECORDS — interactions
   ========================================================= */
(function () {
  "use strict";

  const LANGS = ["ru", "en", "pl"];
  const STORAGE_KEY = "bed-lang";
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  const body = document.body;

  /* ---------- Language ---------- */
  function storedLang() {
    try { return localStorage.getItem(STORAGE_KEY); } catch (e) { return null; }
  }
  function saveLang(l) {
    try { localStorage.setItem(STORAGE_KEY, l); } catch (e) { /* ignore */ }
  }
  function detectLang() {
    const s = storedLang();
    if (LANGS.includes(s)) return s;
    const nav = (navigator.language || "en").slice(0, 2).toLowerCase();
    if (nav === "pl") return "pl";
    if (["ru", "uk", "be", "kk"].includes(nav)) return "ru";
    return "en";
  }

  let currentLang = detectLang();

  function t(key) {
    const dict = window.I18N[currentLang] || {};
    return dict[key] != null ? dict[key] : (window.I18N.en[key] || "");
  }

  function applyLang(lang) {
    currentLang = lang;
    document.documentElement.lang = lang;
    document.querySelectorAll("[data-i18n]").forEach((el) => {
      el.textContent = t(el.dataset.i18n);
    });
    document.querySelectorAll("[data-i18n-html]").forEach((el) => {
      el.innerHTML = t(el.dataset.i18nHtml);
    });
    if (body.dataset.title) document.title = t(body.dataset.title);

    const i = LANGS.indexOf(lang);
    document.querySelectorAll(".lang").forEach((sw) => sw.style.setProperty("--i", i));
    document.querySelectorAll(".lang__btn").forEach((b) => {
      const on = b.dataset.lang === lang;
      b.classList.toggle("is-active", on);
      b.setAttribute("aria-pressed", on);
    });
  }

  document.querySelectorAll(".lang__btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const lang = btn.dataset.lang;
      if (lang === currentLang) return;
      saveLang(lang);
      document.querySelectorAll(".lang").forEach((sw) => sw.style.setProperty("--i", LANGS.indexOf(lang)));
      body.classList.add("is-switching");
      setTimeout(() => {
        applyLang(lang);
        body.classList.remove("is-switching");
      }, reduceMotion ? 0 : 250);
    });
  });

  applyLang(currentLang);

  /* ---------- Page load / leave transition ---------- */
  requestAnimationFrame(() => body.classList.add("is-loaded"));
  window.addEventListener("pageshow", (e) => {
    if (e.persisted) body.classList.remove("is-leaving");
    body.classList.add("is-loaded");
  });

  document.querySelectorAll("a[href]").forEach((a) => {
    const href = a.getAttribute("href");
    if (!href || href.startsWith("#") || a.target === "_blank" ||
        /^(mailto:|tel:|https?:)/i.test(href)) return;
    a.addEventListener("click", (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
      e.preventDefault();
      body.classList.add("is-leaving");
      setTimeout(() => { window.location.href = href; }, reduceMotion ? 0 : 420);
    });
  });

  /* ---------- Mobile menu ---------- */
  const burger = document.querySelector(".burger");
  if (burger) {
    burger.addEventListener("click", () => {
      const open = body.classList.toggle("menu-open");
      burger.setAttribute("aria-expanded", open);
    });
    document.addEventListener("click", (e) => {
      if (body.classList.contains("menu-open") && !e.target.closest(".header")) {
        body.classList.remove("menu-open");
        burger.setAttribute("aria-expanded", false);
      }
    });
  }

  /* ---------- Smooth (inertial) scrolling ---------- */
  const smooth = { target: window.scrollY, current: window.scrollY, running: false };
  const maxScroll = () => document.documentElement.scrollHeight - window.innerHeight;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  function loop() {
    smooth.current += (smooth.target - smooth.current) * 0.09;
    if (Math.abs(smooth.target - smooth.current) < 0.5) {
      smooth.current = smooth.target;
      smooth.running = false;
    }
    window.scrollTo(0, smooth.current);
    if (smooth.running) requestAnimationFrame(loop);
  }
  function scrollToY(y) {
    smooth.target = clamp(y, 0, maxScroll());
    if (reduceMotion) { window.scrollTo(0, smooth.target); return; }
    if (!smooth.running) {
      smooth.current = window.scrollY;
      smooth.running = true;
      requestAnimationFrame(loop);
    }
  }

  if (finePointer && !reduceMotion) {
    window.addEventListener("wheel", (e) => {
      if (e.ctrlKey || e.defaultPrevented) return;
      e.preventDefault();
      let d = e.deltaY;
      if (e.deltaMode === 1) d *= 40;
      else if (e.deltaMode === 2) d *= window.innerHeight;
      if (!smooth.running) smooth.target = window.scrollY;
      scrollToY(smooth.target + d);
    }, { passive: false });
  }
  // keep in sync with keyboard / scrollbar scrolling
  window.addEventListener("scroll", () => {
    if (!smooth.running) smooth.target = smooth.current = window.scrollY;
  }, { passive: true });

  // anchor links (#release etc.) glide too
  document.querySelectorAll('a[href^="#"]').forEach((a) => {
    a.addEventListener("click", (e) => {
      const el = document.querySelector(a.getAttribute("href"));
      if (!el) return;
      e.preventDefault();
      scrollToY(el.getBoundingClientRect().top + window.scrollY - 90);
    });
  });

  /* ---------- Header hide on scroll down ---------- */
  const header = document.querySelector(".header");
  let lastY = window.scrollY;
  window.addEventListener("scroll", () => {
    const y = window.scrollY;
    if (header && !body.classList.contains("menu-open")) {
      header.classList.toggle("is-hidden", y > lastY && y > 200);
    }
    lastY = y;
  }, { passive: true });

  /* ---------- Reveal on scroll ---------- */
  const io = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (en.isIntersecting) {
        en.target.classList.add("is-visible");
        io.unobserve(en.target);
      }
    });
  }, { threshold: 0.15, rootMargin: "0px 0px -60px 0px" });
  document.querySelectorAll(".reveal, .release").forEach((el) => io.observe(el));

  // blocks that were jumped over (anchor link, restored scroll on reload) — show them too
  let revealQueued = false;
  function revealPassed() {
    revealQueued = false;
    document.querySelectorAll(".reveal:not(.is-visible), .release:not(.is-visible)").forEach((el) => {
      if (el.getBoundingClientRect().top < window.innerHeight) {
        el.classList.add("is-visible");
        io.unobserve(el);
      }
    });
  }
  window.addEventListener("scroll", () => {
    if (!revealQueued) { revealQueued = true; requestAnimationFrame(revealPassed); }
  }, { passive: true });
  window.addEventListener("load", revealPassed);

  /* ---------- Background parallax ---------- */
  const blobs = document.querySelectorAll(".blob");
  if (!reduceMotion && blobs.length) {
    let mx = 0, my = 0;
    window.addEventListener("mousemove", (e) => {
      mx = e.clientX / window.innerWidth - 0.5;
      my = e.clientY / window.innerHeight - 0.5;
    }, { passive: true });
    (function tick() {
      const sy = window.scrollY;
      blobs.forEach((b, i) => {
        const k = (i + 1) * 0.6;
        b.style.translate = `${mx * 40 * k}px ${my * 40 * k - sy * 0.08 * k}px`;
      });
      requestAnimationFrame(tick);
    })();
  }

  /* ---------- Glass light, buttons & reveal (also for content added later) ---------- */
  function enhance(root) {
    const all = (sel) => [
      ...(root.matches && root.matches(sel) ? [root] : []),
      ...root.querySelectorAll(sel)
    ];
    all(".reveal").forEach((el) => { if (!el.classList.contains("is-visible")) io.observe(el); });
    if (finePointer) all(".glass").forEach(enhanceGlass);
    all(".btn").forEach(enhanceButton);
  }

  function enhanceGlass(el) {
    if (el._glass) return;
    el._glass = true;
    el.addEventListener("mousemove", (e) => {
      const r = el.getBoundingClientRect();
      el.style.setProperty("--mx", `${e.clientX - r.left}px`);
      el.style.setProperty("--my", `${e.clientY - r.top}px`);
    });
  }

  function enhanceButton(btn) {
    if (btn._btn) return;
    btn._btn = true;
    if (finePointer && !reduceMotion) {
      btn.addEventListener("mousemove", (e) => {
        const r = btn.getBoundingClientRect();
        const x = (e.clientX - r.left - r.width / 2) * 0.18;
        const y = (e.clientY - r.top - r.height / 2) * 0.28;
        btn.style.transform = `translate(${x}px, ${y}px)`;
      });
      btn.addEventListener("mouseleave", () => { btn.style.transform = ""; });
    }
    btn.addEventListener("pointerdown", (e) => {
      const r = btn.getBoundingClientRect();
      const size = Math.max(r.width, r.height);
      const s = document.createElement("span");
      s.className = "ripple";
      s.style.width = s.style.height = `${size}px`;
      s.style.left = `${e.clientX - r.left - size / 2}px`;
      s.style.top = `${e.clientY - r.top - size / 2}px`;
      btn.appendChild(s);
      setTimeout(() => s.remove(), 700);
    });
  }

  if (finePointer) document.querySelectorAll(".glass").forEach(enhanceGlass);
  document.querySelectorAll(".btn").forEach(enhanceButton);

  // used by js/content.js after it loads data from /content
  window.BED = { t, enhance, refreshLang: () => applyLang(currentLang) };

  /* ---------- Copy email ---------- */
  const toast = document.querySelector(".toast");
  document.querySelectorAll("[data-copy]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const text = btn.dataset.copy;
      try {
        await navigator.clipboard.writeText(text);
      } catch (e) {
        const ta = document.createElement("textarea");
        ta.value = text;
        document.body.appendChild(ta);
        ta.select();
        try { document.execCommand("copy"); } catch (_) { /* ignore */ }
        ta.remove();
      }
      if (toast) {
        toast.textContent = t("contact.copied");
        toast.classList.add("is-shown");
        clearTimeout(toast._t);
        toast._t = setTimeout(() => toast.classList.remove("is-shown"), 2200);
      }
    });
  });

  /* ---------- Year ---------- */
  document.querySelectorAll("[data-year]").forEach((el) => { el.textContent = new Date().getFullYear(); });
})();
