/* =========================================================
   Loads editable content from /content/*.json
   (these files are edited through the admin panel at /admin)
   ========================================================= */
(function () {
  "use strict";

  const BED = window.BED;
  const LANGS = ["ru", "en", "pl"];

  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[c]));

  /* tiny markdown → HTML: paragraphs, line breaks, **bold**, *italic*, [links](url) */
  function inline(s) {
    return esc(s)
      .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
      .replace(/(^|[^*\\])\*(?!\s)(.+?)\*/g, "$1<em>$2</em>")
      .replace(/(^|\W)_(?!\s)(.+?)_(?=\W|$)/g, "$1<em>$2</em>")
      .replace(/\[([^\]]+)\]\(((?:https?:\/\/|mailto:)[^\s)]+)\)/g,
        '<a href="$2" target="_blank" rel="noopener" style="color:#fff;text-decoration:underline">$1</a>')
      .replace(/\\([\\`*_{}\[\]()#+\-.!])/g, "$1");
  }
  function markdown(src) {
    return String(src || "").trim().split(/\n\s*\n/)
      .filter(Boolean)
      .map((p) => "<p>" + inline(p.trim()).replace(/\n/g, "<br>") + "</p>")
      .join("");
  }

  const load = (name) =>
    fetch(`content/${name}.json`, { cache: "no-cache" }).then((r) => {
      if (!r.ok) throw new Error(name);
      return r.json();
    });

  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => document.querySelectorAll(sel);

  /* ---------- Contacts (every page: footer + contact page) ---------- */
  function cleanHandle(v, host) {
    return String(v || "").trim()
      .replace(new RegExp("^(https?:\\/\\/)?(www\\.)?" + host.replace(".", "\\.") + "\\/", "i"), "")
      .replace(/^@/, "")
      .replace(/[/?#].*$/, "");
  }

  function renderContacts(c) {
    const ig = cleanHandle(c.instagram, "instagram.com");
    const tg = cleanHandle(c.telegram, "t.me");
    const mail = String(c.email || "").trim();
    const data = {
      instagram: ig && { href: `https://instagram.com/${ig}`, text: `@${ig}` },
      telegram: tg && { href: `https://t.me/${tg}`, text: `t.me/${tg}` },
      email: mail && { href: `mailto:${mail}`, text: mail }
    };
    Object.keys(data).forEach((k) => {
      const d = data[k];
      $$(`[data-contact-link="${k}"]`).forEach((a) => {
        if (d) a.href = d.href;
        else a.style.display = "none";
      });
      $$(`[data-contact-text="${k}"]`).forEach((el) => {
        if (d) el.textContent = d.text;
        else {
          const card = el.closest(".contact-card");
          if (card) card.style.display = "none";
        }
      });
    });
    if (mail) $$("[data-copy]").forEach((b) => { b.dataset.copy = mail; });
  }

  /* ---------- Release (home page) ---------- */
  const ICONS = {
    spotify: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="10"/><path d="M7 9.5c3.5-1 7-.6 10 1M7.5 13c3-.8 5.8-.4 8.3.9M8 16.3c2.4-.6 4.6-.3 6.6.7"/></svg>',
    apple: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>',
    youtube: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><rect x="2" y="5" width="20" height="14" rx="4"/><path d="M10 9l5 3-5 3z" fill="currentColor"/></svg>',
    soundcloud: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.5 18a4 4 0 0 0 .5-7.97A6 6 0 0 0 7 9.5V18z"/><path d="M4 12v6M1.5 14v4"/></svg>',
    yandex: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M10 8l6 4-6 4z" fill="currentColor"/></svg>'
  };
  const PLATFORMS = [
    ["spotify", "Spotify"],
    ["apple", "Apple Music"],
    ["youtube", "YouTube"],
    ["soundcloud", "SoundCloud"],
    ["yandex", "Яндекс Музыка"]
  ];

  const safeUrl = (u) => (/^https?:\/\//i.test(String(u || "").trim()) ? String(u).trim() : "");

  function playerHtml(kind, url) {
    if (!url) return "";
    if (kind === "spotify") {
      const m = url.match(/open\.spotify\.com\/(?:intl-[a-z]+\/)?(track|album|playlist|episode)\/([A-Za-z0-9]+)/);
      if (!m) return "";
      const h = m[1] === "track" || m[1] === "episode" ? 152 : 352;
      return `<iframe src="https://open.spotify.com/embed/${m[1]}/${m[2]}?theme=0" height="${h}" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" loading="lazy" title="Spotify"></iframe>`;
    }
    if (kind === "youtube") {
      const m = url.match(/(?:youtu\.be\/|[?&]v=|embed\/|shorts\/)([\w-]{11})/);
      if (!m) return "";
      return `<iframe class="is-video" src="https://www.youtube-nocookie.com/embed/${m[1]}" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen loading="lazy" title="YouTube"></iframe>`;
    }
    return "";
  }

  function formatDate(iso) {
    const m = String(iso || "").match(/^(\d{4})-(\d{2})-(\d{2})/);
    return m ? `${m[3]}.${m[2]}.${m[1]}` : String(iso || "");
  }

  function renderRelease(r) {
    const type = $('[data-release="type"]');
    if (!type) return;

    type.dataset.i18n = "release.type." + (["single", "ep", "album"].includes(r.type) ? r.type : "single");
    $('[data-release="title"]').textContent = r.title || "";
    $('[data-release="artist"]').textContent = r.artist || "";

    const date = $('[data-release="date"]');
    date.textContent = formatDate(r.date);
    date.parentElement.style.display = r.date ? "" : "none";

    if (r.cover) {
      const cover = $('[data-release="cover"]');
      cover.innerHTML = `<img src="${esc(r.cover)}" alt="${esc(r.title)}">`;
    }

    const links = r.links || {};
    const box = $('[data-release="links"]');
    box.innerHTML = PLATFORMS
      .filter(([key]) => safeUrl(links[key]))
      .map(([key, label], i) =>
        `<a href="${esc(safeUrl(links[key]))}" target="_blank" rel="noopener" class="btn btn--sm${i === 0 ? " btn--red" : ""}">` +
        `<span class="btn__icon">${ICONS[key]}</span>${esc(label)}</a>`)
      .join("");
    box.style.display = box.children.length ? "" : "none";
    BED.enhance(box);

    $('[data-release="player"]').innerHTML = playerHtml(r.player, safeUrl(links[r.player]));
  }

  /* ---------- About (about page) ---------- */
  function renderAbout(a) {
    const values = Array.isArray(a.values) ? a.values : [];
    LANGS.forEach((l) => {
      const dict = window.I18N[l];
      // empty translation → fall back to Russian text from the admin
      const text = String(a["text_" + l] || "").trim() || String(a.text_ru || "").trim();
      if (text) dict["about.text"] = markdown(text);
      values.forEach((v, i) => {
        dict[`about.value.${i}.title`] = v["title_" + l] || v.title_ru || "";
        dict[`about.value.${i}.text`] = v["text_" + l] || v.text_ru || "";
      });
    });

    const grid = $(".values");
    if (grid) {
      grid.innerHTML = values.map((v, i) =>
        `<div class="value glass reveal" style="--d:${(0.05 + i * 0.1).toFixed(2)}s">` +
        `<div class="value__num">${String(i + 1).padStart(2, "0")}</div>` +
        `<h3 class="value__title" data-i18n="about.value.${i}.title"></h3>` +
        `<p class="value__text" data-i18n="about.value.${i}.text"></p></div>`
      ).join("");
      grid.style.display = values.length ? "" : "none";
    }
  }

  /* ---------- Go ---------- */
  const page = document.body.dataset.title;
  const jobs = [load("contacts").then(renderContacts)];
  if (page === "meta.home") jobs.push(load("release").then(renderRelease));
  if (page === "meta.about") jobs.push(load("about").then(renderAbout));

  Promise.allSettled(jobs).then((results) => {
    results.forEach((r) => { if (r.status === "rejected") console.warn("Content not loaded:", r.reason); });
    BED.refreshLang();
    const grid = $(".values");
    if (grid) BED.enhance(grid);
  });
})();
