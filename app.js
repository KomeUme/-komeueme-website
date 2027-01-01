const publishedWorks = typeof works !== "undefined" ? works.filter((work) => work.published !== false) : [];
function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function encodeImageSrc(value) {
  return encodeURI(String(value ?? "").trim());
}

function withFallback(value) {
  const text = String(value ?? "").trim();
  return text || "—";
}

function cleanWorkInfoValue(value) {
  const text = String(value ?? "").trim();
  return /^(?:技法|サイズ|キャプション)：?$/.test(text) ? "" : text;
}

function uiT(key, fallback) {
  const lang = getCurrentLang();
  const dict = window.I18N?.[lang] || window.I18N?.ja || {};
  return dict[key] || fallback;
}

function getCurrentLang() {
  let lang = "ja";
  try {
    lang = localStorage.getItem("site-lang") || "ja";
  } catch (_) {
    lang = "ja";
  }
  return lang;
}

function workText(work, field) {
  const lang = getCurrentLang();
  if (lang === "en") {
    const translatedKey = `${field}_en`;
    if (Object.prototype.hasOwnProperty.call(work || {}, translatedKey)) return work[translatedKey];
  }
  return work?.[field];
}

function attachDetailImageZoomPan(surface, image) {
  if (!surface || !image) return null;
  if (surface.__imageZoomController) return surface.__imageZoomController;

  image.draggable = false;
  let scale = 1;
  let panX = 0;
  let panY = 0;
  let isDragging = false;
  let hasMoved = false;
  let isMouseDown = false;
  let dragStartX = 0;
  let dragStartY = 0;
  let panStartX = 0;
  let panStartY = 0;
  let lastClientX = 0;
  let lastClientY = 0;

  let gesture = null;
  let tap = null;
  let pendingTap = null;
  const cancelTap = () => {
    clearTimeout(pendingTap?.timer);
    pendingTap = null;
    tap = null;
  };
  const clampScale = (value) => Math.min(5, Math.max(1, value));
  const isZoomed = () => scale > 1.001;
  const isPointInsideSurface = (clientX, clientY) => {
    const rect = surface.getBoundingClientRect();
    return clientX >= rect.left && clientX <= rect.right && clientY >= rect.top && clientY <= rect.bottom;
  };
  const applyTransform = () => {
    if (!isZoomed()) {
      scale = 1;
      panX = 0;
      panY = 0;
    }
    image.style.transform = `translate(${Math.round(panX)}px, ${Math.round(panY)}px) scale(${scale})`;
    image.classList.toggle("is-image-zoomed", isZoomed());
    image.classList.toggle("is-image-dragging", isDragging && isZoomed());
    surface.classList.toggle("is-image-zoomed", isZoomed());
    if (isZoomed()) surface.style.setProperty("--zoom-shade", Math.min(0.75, (scale - 1) * 1.5));
    else surface.style.removeProperty("--zoom-shade");
  };
  const zoomAroundPoint = (nextScale, clientX, clientY) => {
    const clampedScale = clampScale(nextScale);
    if (clampedScale <= 1.001) {
      reset(true);
      return;
    }
    const rect = image.getBoundingClientRect();
    const baseCenterX = (rect.left + rect.right) / 2 - panX;
    const baseCenterY = (rect.top + rect.bottom) / 2 - panY;
    const anchorX = (clientX - baseCenterX - panX) / scale;
    const anchorY = (clientY - baseCenterY - panY) / scale;
    scale = clampedScale;
    panX = clientX - baseCenterX - anchorX * scale;
    panY = clientY - baseCenterY - anchorY * scale;
    applyTransform();
  };
  const reset = (keepMouseDown = false) => {
    cancelTap();
    gesture = null;
    scale = 1;
    panX = 0;
    panY = 0;
    isDragging = false;
    hasMoved = false;
    if (!keepMouseDown) isMouseDown = false;
    applyTransform();
  };

  // Rebase when a finger lifts so a pinch can continue as a one-finger pan.
  const readGesture = (touches) => {
    const [a, b = a] = touches;
    if (!a || touches.length > 2 || (touches.length === 1 && !isZoomed())) return null;
    return {
      x: (a.clientX + b.clientX) / 2,
      y: (a.clientY + b.clientY) / 2,
      distance: Math.hypot(b.clientX - a.clientX, b.clientY - a.clientY)
    };
  };

  const updateTouches = (event) => {
    gesture = readGesture(event.touches);
    if (gesture?.distance && event.cancelable) event.preventDefault();
  };
  // Wait for a second tap before forwarding a single tap to the fullscreen viewer.
  surface.addEventListener("touchstart", event => {
    updateTouches(event);
    if (event.target !== image || event.touches.length !== 1) {
      cancelTap();
      return;
    }
    const { clientX: x, clientY: y } = event.touches[0];
    const double = pendingTap && Math.hypot(x - pendingTap.x, y - pendingTap.y) < 32;
    cancelTap();
    tap = { x, y, double, start: event.timeStamp };
  }, { passive: false });

  surface.addEventListener("touchend", event => {
    updateTouches(event);
    if (!tap || event.touches.length) return;
    const { x, y, double, start } = tap;
    tap = null;
    if (event.timeStamp - start > 350) return;
    event.preventDefault();
    if (double) {
      if (isZoomed()) reset();
      else zoomAroundPoint(1.5, x, y);
      return;
    }
    const timer = setTimeout(() => {
      pendingTap = null;
      if (image.isConnected && !isZoomed() && !document.hidden) image.click();
    }, 300);
    pendingTap = { x, y, timer };
  }, { passive: false });
  surface.addEventListener("touchcancel", () => {
    gesture = null;
    cancelTap();
  });
  window.addEventListener("pagehide", cancelTap);
  surface.addEventListener("touchmove", (event) => {
    const finger = event.touches[0];
    if (tap && Math.hypot(finger.clientX - tap.x, finger.clientY - tap.y) > 8) tap = null;
    if (!gesture) return;
    const next = readGesture(event.touches);
    if (!next) return;
    if (event.cancelable) event.preventDefault();

    const rect = image.getBoundingClientRect();
    const ratio = gesture.distance ? next.distance / gesture.distance : 1;
    const nextScale = clampScale(scale * ratio);
    // Keep the point between the fingers anchored and the image inside the frame.
    const offset = (start, end, center, pan, size, frame) => {
      const limit = Math.max(0, (size * nextScale / scale - frame) / 2);
      const value = pan + end - start + (center - start) * (nextScale / scale - 1);
      return Math.min(limit, Math.max(-limit, value));
    };
    panX = offset(gesture.x, next.x, rect.left + rect.width / 2, panX, rect.width, surface.clientWidth);
    panY = offset(gesture.y, next.y, rect.top + rect.height / 2, panY, rect.height, surface.clientHeight);
    scale = nextScale;
    gesture = next;
    applyTransform();
  }, { passive: false });

  const handleWheel = (event) => {
    const clientX = Number.isFinite(event.clientX) ? event.clientX : lastClientX;
    const clientY = Number.isFinite(event.clientY) ? event.clientY : lastClientY;
    if (!isPointInsideSurface(clientX, clientY)) return;
    const isPrimaryButtonWheel = (Number(event.buttons) & 1) === 1;
    if (!isMouseDown && !isPrimaryButtonWheel) return;
    isMouseDown = true;
    lastClientX = clientX;
    lastClientY = clientY;
    event.preventDefault();
    event.stopPropagation();
    hasMoved = true;
    const factor = Math.exp(-event.deltaY * 0.002);
    zoomAroundPoint(scale * factor, clientX, clientY);
  };

  const startMouse = (event) => {
    if (event.button !== 0) return;
    const alreadyZoomed = isZoomed();
    isMouseDown = true;
    dragStartX = event.clientX;
    dragStartY = event.clientY;
    lastClientX = event.clientX;
    lastClientY = event.clientY;
    panStartX = panX;
    panStartY = panY;
    isDragging = false;
    hasMoved = false;
    if (alreadyZoomed) {
      event.preventDefault();
      event.stopPropagation();
    }
    image.classList.toggle("is-image-dragging", alreadyZoomed);
  };

  const moveMouse = (event) => {
    lastClientX = event.clientX;
    lastClientY = event.clientY;
    if (!isMouseDown || !isZoomed()) return;
    const dx = event.clientX - dragStartX;
    const dy = event.clientY - dragStartY;
    if (!isDragging && (Math.abs(dx) > 3 || Math.abs(dy) > 3)) {
      isDragging = true;
      hasMoved = true;
    }
    if (!isDragging) return;
    event.preventDefault();
    event.stopPropagation();
    panX = panStartX + dx;
    panY = panStartY + dy;
    applyTransform();
  };

  const releaseMouse = () => {
    if (!isMouseDown && !isDragging) return;
    isMouseDown = false;
    isDragging = false;
    applyTransform();
  };

  window.addEventListener("keydown", event => {
    if (event.key === "Escape" && isZoomed()) reset();
  });
  surface.addEventListener("mousedown", startMouse);
  window.addEventListener("mousemove", moveMouse);
  window.addEventListener("mouseup", releaseMouse);
  window.addEventListener("blur", releaseMouse);
  window.addEventListener("wheel", handleWheel, { passive: false, capture: true });
  surface.addEventListener("dblclick", (event) => {
    event.preventDefault();
    event.stopPropagation();
    reset();
  });
  surface.addEventListener("click", (event) => {
    if (!isZoomed() && !hasMoved) return;
    if (event.target === surface && !hasMoved) reset();
    event.preventDefault();
    event.stopPropagation();
    hasMoved = false;
  }, true);

  const controller = { reset, isZoomed };
  surface.__imageZoomController = controller;
  return controller;
}

function newsText(item, field) {
  const lang = getCurrentLang();
  if (lang === "en") {
    const translatedKey = `${field}_en`;
    if (String(item?.[translatedKey] ?? "").trim()) return item[translatedKey];
  }
  return item?.[field] ?? "";
}

function getNewsItems() {
  return Array.isArray(window.newsItems) ? window.newsItems : [];
}

function getNewsBoundary(value, endOfDay = false) {
  const text = String(value ?? "").trim();
  if (!text) return null;
  const normalized = /^\d{4}-\d{2}-\d{2}$/.test(text)
    ? `${text}T${endOfDay ? "23:59:59" : "00:00:00"}`
    : text;
  const date = new Date(normalized);
  return Number.isNaN(date.getTime()) ? null : date;
}

function getCurrentTopNews() {
  const now = new Date();
  return getNewsItems()
    .filter((item) => {
      if (!item || item.published === false || !String(item.id ?? "").trim()) return false;
      const from = getNewsBoundary(item.displayFrom);
      const until = getNewsBoundary(item.displayUntil, true);
      return (!from || now >= from) && (!until || now <= until);
    })
    .sort((a, b) => {
      const aDate = getNewsBoundary(a.displayFrom)?.getTime() || 0;
      const bDate = getNewsBoundary(b.displayFrom)?.getTime() || 0;
      return bDate - aDate;
    })[0] || null;
}

function renderTopNews() {
  const container = document.querySelector("[data-top-news]");
  if (!container) return;
  const item = getCurrentTopNews();
  if (!item) {
    container.innerHTML = `
      <div class="top-notice-empty">
        <span class="top-notice-label" id="top-notice-title" data-i18n="current_news_label">${escapeHtml(uiT("current_news_label", "お知らせ"))}</span>
        <span class="top-notice-empty-text" data-i18n="current_news_empty">${escapeHtml(uiT("current_news_empty", "現在お知らせはございません。"))}</span>
      </div>
    `;
    return;
  }

  const id = String(item.id);
  const title = withFallback(newsText(item, "title"));
  const date = String(newsText(item, "date") || "");
  const place = String(newsText(item, "place") || "");
  const image = String(item.image || "").trim();
  const imageAlt = String(newsText(item, "imageAlt") || title);
  container.innerHTML = `
    <a class="top-notice-link${image ? "" : " has-no-image"}" href="news.html?id=${encodeURIComponent(id)}">
      ${image ? `
        <span class="top-notice-image">
          <img src="${escapeHtml(encodeImageSrc(image))}" alt="${escapeHtml(imageAlt)}">
        </span>
      ` : ""}
      <span class="top-notice-content">
        <span class="top-notice-meta">
          <span class="top-notice-label" id="top-notice-title">${escapeHtml(uiT("current_news_label", "お知らせ"))}</span>
          ${date ? `<time>${escapeHtml(date)}</time>` : ""}
        </span>
        <span class="top-notice-title">${escapeHtml(title)}</span>
        ${place ? `<span class="top-notice-place">${escapeHtml(place)}</span>` : ""}
        <span class="top-notice-more">${escapeHtml(uiT("news_more", "詳細を見る →"))}</span>
      </span>
    </a>
  `;
}

function renderNewsDetailPage() {
  const page = document.querySelector("[data-news-detail]");
  if (!page) return;
  const id = new URLSearchParams(window.location.search).get("id") || "";
  const item = getNewsItems().find((entry) => String(entry?.id ?? "") === id);
  if (!item || item.published === false) {
    document.title = uiT("page_title_news", "お知らせ | Kome Ume");
    page.innerHTML = `
      <section class="intro notice-detail-head">
        <p class="top-notice-label">${escapeHtml(uiT("current_news_label", "お知らせ"))}</p>
        <h1>${escapeHtml(uiT("news_not_found", "お知らせが見つかりません。"))}</h1>
        <a class="notice-detail-back" href="index.html">${escapeHtml(uiT("news_back", "トップページへ戻る"))}</a>
      </section>
    `;
    return;
  }

  const title = withFallback(newsText(item, "title"));
  const lead = String(newsText(item, "lead") || "");
  const image = String(item.image || "").trim();
  const imageAlt = String(newsText(item, "imageAlt") || title);
  const rows = [
    ["news_period_label", "会期", newsText(item, "period")],
    ["news_venue_label", "会場", newsText(item, "venue")],
    ["news_hours_label", "時間", newsText(item, "hours")],
  ].filter(([, , value]) => String(value ?? "").trim());
  const body = String(newsText(item, "body") || "");
  document.title = `${title} | Kome Ume`;
  page.innerHTML = `
    <section class="intro notice-detail-head">
      <p class="top-notice-label">${escapeHtml(uiT("current_news_label", "お知らせ"))}</p>
      <h1>${escapeHtml(title)}</h1>
      ${lead ? `<p>${escapeHtml(lead)}</p>` : ""}
    </section>
    <section class="notice-detail-layout${image ? "" : " has-no-image"}">
      ${image ? `
        <figure class="notice-detail-visual">
          <img src="${escapeHtml(encodeImageSrc(image))}" alt="${escapeHtml(imageAlt)}">
        </figure>
      ` : ""}
      <div class="notice-detail-copy">
        <h2>${escapeHtml(title)}</h2>
        ${rows.length ? `
          <dl class="notice-detail-list">
            ${rows.map(([key, fallback, value]) => `
              <div>
                <dt>${escapeHtml(uiT(key, fallback))}</dt>
                <dd>${escapeHtml(value)}</dd>
              </div>
            `).join("")}
          </dl>
        ` : ""}
        ${body ? `<p class="notice-detail-body">${escapeHtml(body).replace(/\n/g, "<br>")}</p>` : ""}
        <a class="notice-detail-back" href="index.html">${escapeHtml(uiT("news_back", "トップページへ戻る"))}</a>
      </div>
    </section>
  `;
}

function detectSiteBasePath() {
  const pages = [
    "index",
    "hanga",
    "hanga-wood",
    "hanga-copper",
    "digital-illustration",
    "digital-mini-chara",
    "manga",
    "manga-4koma",
    "manga-story",
    "about",
    "profile",
    "exhibitions",
    "shop",
    "shop-print",
    "shop-digital",
    "news",
  ];
  const path = window.location.pathname;
  if (/\/(?:work|exhibition|accessory)-[^/]+(?:\/)?$/.test(path)) {
    return path.replace(/[^/]+\/?$/, "");
  }
  for (const page of pages) {
    const patterns = [`/${page}.html`, `/${page}/`, `/${page}`];
    for (const suffix of patterns) {
      if (path.endsWith(suffix)) {
        const base = path.slice(0, -suffix.length);
        return `${base}/`.replace(/\/+/g, "/");
      }
    }
  }
  return path.endsWith("/") ? path : `${path}/`;
}

function normalizeInternalPageLinks() {
  const links = document.querySelectorAll('a[href$=".html"]');
  links.forEach((link) => {
    const href = link.getAttribute("href");
    if (!href || href.startsWith("http") || href.startsWith("mailto:") || href.startsWith("#")) return;
    const page = href.split("/").pop();
    if (!page) return;
    const base = detectSiteBasePath();
    link.setAttribute("href", appendPageVersion(`${base}${page}`));
  });
}

function setupShopAccess() {
  const nav = document.querySelector('.site-header .nav');
  const shopLink = nav?.querySelector(':scope > a.shop-link');
  if (!shopLink || nav.querySelector('.shop-access-dropdown')) return;
  const wrapper = document.createElement('div');
  wrapper.className = 'shop-access-dropdown';
  shopLink.href = 'https://komeume1121.base.shop/';
  shopLink.classList.add('shop-access');
  shopLink.removeAttribute('data-i18n');
  shopLink.setAttribute('data-i18n-aria-label', 'base_shop_label');
  shopLink.setAttribute('aria-label', uiT('base_shop_label', 'BASEショップへ（外部サイト）'));
  shopLink.innerHTML = `
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
      <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"></path>
      <path d="M3 6h18"></path>
      <path d="M16 10a4 4 0 0 1-8 0"></path>
    </svg>
  `;
  wrapper.append(shopLink);
  nav.append(wrapper);
}

function getNavPageKey(url) {
  try {
    const parsed = new URL(url, window.location.href);
    let path = parsed.pathname.replace(/\/+$/, "");
    const file = path.split("/").pop() || "index";
    return file.replace(/\.html$/i, "") || "index";
  } catch (error) {
    return "";
  }
}

function syncNavActiveLinks() {
  const nav = document.querySelector(".site-header .nav");
  if (!nav) return;

  const currentKey = getNavPageKey(window.location.href);
  const navLinks = Array.from(nav.querySelectorAll("a[href]"));
  navLinks.forEach((link) => {
    if (link.classList.contains("shop-access-menu-title")) {
      link.classList.remove("active");
      link.removeAttribute("aria-current");
      return;
    }
    const isCurrent = new URL(link.href, window.location.href).origin === window.location.origin && getNavPageKey(link.href) === currentKey;
    if (isCurrent) {
      link.classList.add("active");
      link.setAttribute("aria-current", "page");
    } else {
      link.classList.remove("active");
      link.removeAttribute("aria-current");
    }
  });

  nav.querySelectorAll(".nav-item.nav-dropdown").forEach((dropdown) => {
    const trigger = dropdown.querySelector(":scope > .nav-trigger");
    const hasActiveSubmenu = Boolean(dropdown.querySelector(".nav-submenu .active"));
    if (trigger) trigger.classList.toggle("active", hasActiveSubmenu || trigger.classList.contains("active"));
  });

  if (nav.dataset.samePageGuard !== "true") {
    nav.dataset.samePageGuard = "true";
    nav.addEventListener("click", (event) => {
      const link = event.target.closest("a[href]");
      if (!link || !nav.contains(link)) return;
      if (new URL(link.href, window.location.href).origin === window.location.origin && getNavPageKey(link.href) === getNavPageKey(window.location.href)) {
        event.preventDefault();
      }
    });
  }
}

function setupMobileMenu() {
  const header = document.querySelector(".site-header");
  const brand = header?.querySelector(".brand");
  const nav = header?.querySelector(".nav");
  const langSwitch = document.querySelector(".lang-switch");
  const shopAccess = header?.querySelector(".shop-access-dropdown");
  const mobileQuery = window.matchMedia("(max-width: 768px)");
  if (!header || !brand || !nav) return;

  if (/\/manga(?:-4koma|-story)?\.html$/.test(window.location.pathname)) {
    document.body.classList.add("page-manga");
  }

  if (header.querySelector(".nav-menu-toggle")) return;

  const button = document.createElement("button");
  button.className = "nav-menu-toggle";
  button.type = "button";
  button.innerHTML = '<span class="nav-menu-icon" aria-hidden="true"><span></span><span></span></span><span class="sr-only">Menu</span>';
  button.setAttribute("aria-label", "メニュー");
  button.setAttribute("aria-expanded", "false");
  nav.id = nav.id || "site-nav";
  button.setAttribute("aria-controls", nav.id);
  brand.insertAdjacentElement("afterend", button);

  const placeLangSwitch = (isMobile) => {
    if (!langSwitch) return;
    if (isMobile) {
      if (button.previousElementSibling !== langSwitch) {
        button.insertAdjacentElement("beforebegin", langSwitch);
      }
      if (shopAccess && button.previousElementSibling !== shopAccess) {
        button.insertAdjacentElement("beforebegin", shopAccess);
      }
    } else {
      if (langSwitch.parentElement !== document.body) document.body.insertBefore(langSwitch, header);
      if (shopAccess && shopAccess.parentElement !== nav) nav.appendChild(shopAccess);
    }
  };

  placeLangSwitch(mobileQuery.matches);

  const closeMenu = () => {
    document.body.classList.remove("menu-open");
    button.setAttribute("aria-expanded", "false");
    button.setAttribute("aria-label", "メニュー");
  };

  button.addEventListener("click", () => {
    document.body.classList.remove("shop-menu-open");
    shopAccess?.classList.remove("is-open");
    shopAccess?.querySelector(".shop-access")?.setAttribute("aria-expanded", "false");
    const isOpen = document.body.classList.toggle("menu-open");
    button.setAttribute("aria-expanded", isOpen ? "true" : "false");
    button.setAttribute("aria-label", isOpen ? "閉じる" : "メニュー");
  });

  nav.addEventListener("click", (event) => {
    if (event.target === nav) {
      closeMenu();
      return;
    }
    if (event.target.closest("a, button[data-lang-switch]")) closeMenu();
  });

  document.addEventListener("click", (event) => {
    if (!document.body.classList.contains("menu-open")) return;
    const target = event.target;
    if (button.contains(target) || nav.contains(target)) return;
    // Header whitespace is dismissible, but links and controls keep their behavior.
    if (header.contains(target) && target.closest('a, button, input, select, textarea, [role="button"]')) return;
    closeMenu();
  });

  mobileQuery.addEventListener("change", (event) => {
    placeLangSwitch(event.matches);
    if (!event.matches) closeMenu();
  });
}

const galleryState = new Map();
let topCategoryButtonsVisible = false;
let pendingOpenWorkId = null;
let pendingOpenEnabled = false;
const detailPageVersion = "20260624a";

function appendPageVersion(href) {
  const text = String(href ?? "").trim();
  if (!text) return text;
  if (/^(?:https?:|mailto:|tel:|#|javascript:)/i.test(text)) return text;
  try {
    const url = new URL(text, window.location.href);
    if (/\.html(?:$|[?#])/.test(url.pathname)) {
      url.searchParams.set("v", detailPageVersion);
      return url.toString();
    }
  } catch (_) {
    // keep original href on parse failures
  }
  return text;
}

function ensureVersionedLocation() {
  if (!/\.html(?:$|[?#])/.test(window.location.pathname)) return;
  try {
    const url = new URL(window.location.href);
    if (url.searchParams.get("v") === detailPageVersion) return;
    url.searchParams.set("v", detailPageVersion);
    window.history.replaceState({}, "", url.toString());
  } catch (_) {
    // ignore URL rewrite failures
  }
}

ensureVersionedLocation();

try {
  const params = new URLSearchParams(window.location.search);
  const workId = params.get("work");
  pendingOpenWorkId = workId ? String(workId) : null;
  pendingOpenEnabled = params.get("open") === "1";
} catch (_) {
  pendingOpenWorkId = null;
  pendingOpenEnabled = false;
}

function shuffle(items) {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function parseSizeInfo(sizeText) {
  const text = String(sizeText ?? "");
  const match = text.match(/(\d+(?:\.\d+)?)\s*(?:mm)?\s*[×xX]\s*(\d+(?:\.\d+)?)\s*(?:mm)?/i);
  if (!match) return { width: null, height: null, ratio: null, area: null };
  const w = Number(match[1]);
  const h = Number(match[2]);
  if (!w || !h) return { width: null, height: null, ratio: null, area: null };
  return { width: w, height: h, ratio: w / h, area: w * h };
}

function isCopperTechnique(technique) {
  const text = String(technique ?? "");
  return /エッチング|ドライポイント|アクアチント|銅版/.test(text);
}

function getWorkRatio(work) {
  const { ratio } = parseSizeInfo(work.size);
  return ratio ?? 1;
}

function getWorkArea(work) {
  const { area } = parseSizeInfo(work.size);
  return area ?? 0;
}

function getYearScore(value) {
  const nums = String(value ?? "").match(/\d{4}/g);
  if (!nums || !nums.length) return 0;
  const years = nums.map(Number).filter(Number.isFinite);
  const latestYear = Math.max(...years);
  const isRange = years.length > 1;
  return latestYear * 10 + (isRange ? 0 : 1);
}

function getIdScore(value) {
  const num = Number.parseInt(String(value ?? ""), 10);
  return Number.isFinite(num) ? num : 0;
}

function getMiniCharaCatPriority(work) {
  if (work?.subcategory !== "mini-chara") return 0;
  const title = String(work?.title ?? "");
  return /猫|ねこ|ネコ|とら|トラ|きじ|キジ|みけ|ミケ|鯖|さば/.test(title) ? 1 : 0;
}

function arrangementKey(work) {
  const ratio = getWorkRatio(work);
  if (ratio < 0.85) return 0;
  if (ratio > 1.2) return 2;
  return 1;
}

function similarityScore(a, b) {
  const ratioDiff = Math.abs(getWorkRatio(a) - getWorkRatio(b));
  const areaDiff = Math.abs(Math.log10((getWorkArea(a) || 1) / (getWorkArea(b) || 1)));
  return ratioDiff * 4 + areaDiff;
}

function isMainScaleWork(work) {
  const { width, height } = parseSizeInfo(work.size);
  return Number(width) > 1000 || Number(height) > 1000;
}

function isFourPanelMangaWork(work) {
  const sub = String(work?.subcategory ?? "");
  if (sub) return /4koma|four|四コマ|4コマ/i.test(sub);
  const text = `${work?.title ?? ""} ${work?.technique ?? ""} ${work?.caption ?? ""}`;
  return /4コマ|四コマ|４コマ|四齣/i.test(text);
}

function isStoryMangaWork(work) {
  return work?.category === "manga" && !isFourPanelMangaWork(work);
}

function getWorkPagePath(work) {
  if (work.category === "digital") {
    return work.subcategory === "mini-chara" ? "digital-mini-chara.html" : "digital-illustration.html";
  }
  if (work.category === "manga") return isFourPanelMangaWork(work) ? "manga-4koma.html" : "manga-story.html";
  if (work.category === "hanga") {
    const isCopper = /エッチング|ドライポイント|アクアチント|銅版/.test(String(work.technique ?? ""));
    return isCopper ? "hanga-copper.html" : "hanga-wood.html";
  }
  return "index.html";
}

function getWorkListPagePath(work) {
  return getWorkPagePath(work);
}

function getWorkShopUrl(work) {
  const url = String(work?.shopUrl ?? work?.shop_url ?? "").trim();
  return /^https?:\/\//i.test(url) ? url : "";
}

function getWorkShopStatus(work) {
  const raw = String(work?.shopStatus ?? work?.shop_status ?? "").trim().toLowerCase();
  if (["sold_out", "sold-out", "soldout", "sold"].includes(raw)) return "sold_out";
  if (["available", "on_sale", "sale", "public"].includes(raw)) return "available";
  if (["preparing", "private", "hidden", "none"].includes(raw)) return "preparing";
  return getWorkShopUrl(work) ? "available" : "preparing";
}

function getVersionedWorkPagePath(work) {
  return appendPageVersion(getWorkPagePath(work));
}

function getWorkListImagePath(imagePath) {
  const path = String(imagePath || "");
  return path.replace(/^assets\/works\//, "assets/works/list/");
}

function getResponsiveListImageMarkup(imagePath, alt, attributes = "") {
  const path = String(imagePath || "");
  const src = encodeImageSrc(path);
  const extension = path.match(/\.[^.\/]+$/)?.[0] || "";
  if (!extension || !path.startsWith("assets/works/list/")) {
    return `<img src="${escapeHtml(src)}" alt="${escapeHtml(alt)}"${attributes}>`;
  }
  const base = path.slice(path.lastIndexOf("/") + 1, -extension.length);
  const avifBase = `assets/works/list/avif/${base}`;
  return `<picture class="responsive-work-picture">
            <source type="image/avif" srcset="${escapeHtml(encodeImageSrc(`${avifBase}-1x.avif`))} 1x, ${escapeHtml(encodeImageSrc(`${avifBase}-2x.avif`))} 2x">
            <img src="${escapeHtml(src)}" alt="${escapeHtml(alt)}"${attributes}>
          </picture>`;
}

function getWorkDetailPagePath(work, workIds = null, source = "") {
  const id = String(work?.id ?? "").replace(/[^a-zA-Z0-9_-]/g, "");
  const basePath = id ? `work-${id}.html` : getWorkPagePath(work);
  const orderedIds = Array.isArray(workIds)
    ? workIds.map((item) => String(item ?? "")).filter(Boolean)
    : [];
  const params = new URLSearchParams();
  params.set("v", detailPageVersion);
  if (orderedIds.length) params.set("list", orderedIds.join(","));
  const sourceText = String(source ?? "").trim();
  if (sourceText) params.set("source", sourceText);
  return `${basePath}?${params.toString()}`;
}

// Curated by work ID. Unpublished or missing selections are filled from the same gallery first.
const relatedWorkIds = {
  "01": ["25", "07", "38", "14", "27"],
  "02": ["04", "13", "08", "29", "32"],
  "03": ["09", "27", "23", "01", "10"],
  "04": ["13", "24", "02", "22", "06"],
  "05": ["29", "08", "12", "15", "19"],
  "06": ["19", "21", "39", "28", "12"],
  "07": ["14", "01", "18", "28", "25"],
  "08": ["20", "05", "02", "17", "28"],
  "09": ["03", "16", "10", "15", "17"],
  "10": ["11", "27", "39", "09", "03"],
  "11": ["27", "10", "25", "01", "13"],
  "12": ["30", "21", "19", "15", "06"],
  "13": ["26", "04", "29", "02", "24"],
  "14": ["07", "18", "38", "27", "11"],
  "15": ["12", "05", "26", "30", "09"],
  "16": ["17", "09", "21", "03", "19"],
  "17": ["16", "31", "20", "09", "12"],
  "18": ["14", "07", "01", "21", "38"],
  "19": ["06", "12", "28", "21", "20"],
  "20": ["08", "17", "05", "12", "28"],
  "21": ["12", "30", "06", "19", "16"],
  "22": ["23", "24", "39", "41", "13"],
  "23": ["22", "24", "03", "39", "41"],
  "24": ["22", "23", "04", "43", "13"],
  "25": ["01", "27", "11", "14", "38"],
  "26": ["29", "13", "15", "28", "11"],
  "27": ["11", "03", "10", "14", "25"],
  "28": ["06", "19", "32", "29", "07"],
  "29": ["26", "05", "13", "08", "02"],
  "30": ["12", "21", "15", "19", "26"],
  "31": ["17", "38", "32", "20", "16"],
  "32": ["28", "31", "42", "07", "06"],
  "33": ["34", "35", "36", "37", "43"],
  "34": ["33", "37", "35", "36", "38"],
  "35": ["36", "33", "37", "34", "38"],
  "36": ["35", "37", "34", "33", "23"],
  "37": ["36", "34", "33", "35", "14"],
  "38": ["14", "01", "47", "46", "25"],
  "39": ["41", "42", "06", "22", "10"],
  "41": ["39", "43", "42", "22", "06"],
  "42": ["43", "41", "32", "04", "13"],
  "43": ["42", "51", "41", "22", "24"],
  "44": ["47", "50", "51", "52", "45"],
  "45": ["48", "49", "46", "47", "50"],
  "46": ["49", "48", "45", "38", "47"],
  "47": ["45", "46", "38", "49", "44"],
  "48": ["45", "46", "49", "50", "47"],
  "49": ["46", "47", "48", "45", "50"],
  "50": ["44", "48", "52", "46", "45"],
  "51": ["43", "44", "52", "50", "47"],
  "52": ["50", "51", "44", "48", "43"],
};

// Visual families, independent of the gallery used for navigation.
const relatedFamilies = [
  "05 08 12 15 16 17 18 19 20 21 30 31", // monochrome prints
  "01 03 07 09 10 11 14 25 27", // portraits
  "02 04 06 13 26 28 29 32", // colour prints
  "22 23 24 38 39 41 42 43", // illustrations
  "33 34 35 36 37", // four-panel comics
  "44 45 46 47 48 49 50 51 52" // animal characters
].map(ids => new Set(ids.split(" ")));

function relatedLineup(work, candidates) {
  const original = candidates.slice(0, 5);
  const family = relatedFamilies.find(group => group.has(work.id));
  if (!family) return { items: original, trail: "" };

  // Only card links carry the chain. Reloads and previous/next links never advance it.
  const path = new URLSearchParams(location.search).get("via") || "";
  const previous = getWorkDetailSourceParam() === "related" && path ? path.split(",") : [];
  const chain = previous.length <= 3 && previous.every(id => family.has(id)) ? previous : [];
  const trail = [...chain, work.id].slice(-3).join(",");
  const pool = candidates.slice(5).filter(item => !family.has(item.id));
  if (chain.length < 3 || pool.length < 3) return { items: original, trail };

  const retained = original.slice().sort((a, b) => {
    const rank = item => (family.has(item.id) ? 0 : 2) + Number(chain.includes(item.id));
    return rank(a) - rank(b);
  });
  // Keep the same draw when changing language or returning via browser history.
  const saved = history.state?.relatedDraw;
  let extras = saved?.map(id => pool.find(item => item.id === id));
  if (extras?.length !== 3 || !extras.every(Boolean)) {
    extras = [];
    while (extras.length < 3) {
      const sameMedium = pool.filter(item => item.category === work.category);
      const choices = sameMedium.length ? sameMedium : pool;
      const pick = choices[Math.floor(Math.random() * choices.length)];
      extras.push(pick);
      pool.splice(pool.indexOf(pick), 1);
    }
    try {
      history.replaceState({ ...history.state, relatedDraw: extras.map(item => item.id) }, "");
    } catch (_) { /* Some local file previews restrict history changes. */ }
  }
  return { items: [retained[0], extras[0], retained[1], extras[1], extras[2]], trail };
}

function renderRelatedWorks(article, work) {
  const selected = relatedWorkIds[work.id] || [];
  const gallery = getWorkListPagePath(work);
  const byId = new Map(publishedWorks.map(item => [item.id, item]));
  const sameGallery = publishedWorks.filter(item => getWorkListPagePath(item) === gallery);
  const candidates = [...selected, ...sameGallery.map(item => item.id), ...byId.keys()];
  const available = [...new Set(candidates)].map(id => byId.get(id))
    .filter(item => item && item.id !== work.id && (item.image || item.images?.[0]));
  const { items, trail } = relatedLineup(work, available);
  if (!items.length) return;
  let section = document.querySelector(".related-works");
  if (!section) {
    section = document.createElement("section");
    section.className = "related-works";
    section.dataset.revealGroup = "";
    section.setAttribute("aria-labelledby", "related-title");
    article.after(section);
    section.innerHTML = '<h2 id="related-title"></h2><div class="related-grid" id="related-cards"></div>' +
      '<div class="related-controls"><button type="button" aria-controls="related-cards">‹</button><button type="button" aria-controls="related-cards">›</button></div>';
    setupCardRail(section.querySelector(".related-grid"));
  }
  section.querySelector("h2").textContent = uiT("related_works", "関連作品");
  const buttons = section.querySelectorAll("button");
  buttons[0].ariaLabel = uiT("prev_work", "前の作品");
  buttons[1].ariaLabel = uiT("next_work", "次の作品");
  const rail = section.querySelector(".related-grid");
  rail.innerHTML = items.map(item => {
      const image = getWorkListImagePath(item.image || item.images[0]);
      const href = getWorkDetailPagePath(item, null, "related");
      const via = trail && relatedFamilies.some(group => group.has(work.id) && group.has(item.id)) ? "&via=" + trail : "";
      return `<a href="${escapeHtml(href + via)}">
        ${getResponsiveListImageMarkup(image, "", ' loading="lazy"')}
        <span data-reveal-text>${escapeHtml(workText(item, "title") || item.title)}</span>
      </a>`;
    }).join("");
  rail.dispatchEvent(new Event("scroll"));
}

function renderWorkDetailPage() {
  const article = document.querySelector(".work-detail[data-work-id]");
  if (!article || !Array.isArray(works) || !works.length) return;
  const workId = String(article.dataset.workId || "");
  const work = publishedWorks.find((item) => String(item?.id ?? "") === workId);
  if (!work) return;
  article.classList.toggle("is-four-panel-manga-detail", isFourPanelMangaWork(work));
  article.classList.toggle("is-story-manga-detail", isStoryMangaWork(work));

  const title = workText(work, "title");
  const year = cleanWorkInfoValue(workText(work, "year"));
  const technique = cleanWorkInfoValue(workText(work, "technique"));
  const size = cleanWorkInfoValue(workText(work, "size"));
  const caption = cleanWorkInfoValue(workText(work, "caption"));
  const categoryLabel = getWorkDetailCategoryLabel(work);
  const listPage = getWorkListPagePath(work);
  const categoryHref = appendPageVersion(listPage);

  const titleText = withFallback(title);
  const metaValues = [year, technique, size, categoryLabel];

  const pageTitle = document.querySelector("title");
  if (pageTitle) pageTitle.textContent = `${titleText} | Kome Ume`;

  const captionTitle = article.querySelector(".caption-title");
  if (captionTitle) captionTitle.textContent = titleText;

  const metaRows = article.querySelectorAll(".caption-meta");
  metaRows.forEach((row, index) => {
    const cells = row.querySelectorAll("span, a");
    if (!cells.length) return;
    if (index < metaValues.length - 1) {
      if (cells[1]) cells[1].textContent = withFallback(metaValues[index]);
      return;
    }
    const labelCell = row.querySelector("[data-work-category-link]") || row.querySelector("[data-work-category-label]");
    const categoryText = withFallback(categoryLabel);
    if (labelCell) {
      if (labelCell.tagName === "A") {
        labelCell.href = categoryHref;
        labelCell.textContent = categoryText;
      } else {
        labelCell.innerHTML = `<a data-work-category-link href="${escapeHtml(categoryHref)}">${escapeHtml(categoryText)}</a>`;
      }
    }
  });

  const captionText = article.querySelector(".caption-text");
  if (captionText) captionText.textContent = withFallback(caption);

  renderRelatedWorks(article, work);
  const returnState = getWorkListReturnState(workId);
  renderSelectedWorksCategoryCta(article, work, returnState);
  renderWorkShopCta(article, work);

  const images = Array.isArray(work.images) && work.images.length
    ? work.images.map((image) => String(image ?? "")).filter(Boolean)
    : [work.image].map((image) => String(image ?? "")).filter(Boolean);
  const media = article.querySelector(".work-detail-media");
  if (media && images.length) {
    const thumbnailLabel = uiT("detail_thumbnails", "作品画像一覧");
    const isStoryViewer = isStoryMangaWork(work) && images.length > 1;
    const pageControls = isStoryViewer
      ? `
      <div class="story-page-controls" data-story-page-controls aria-label="${escapeHtml(uiT("story_page_select", "ページ選択"))}">
        <button class="story-page-button" type="button" data-story-page-prev aria-label="${escapeHtml(uiT("story_page_prev", "前のページ"))}">‹</button>
        <label class="story-page-picker">
          <span class="sr-only">${escapeHtml(uiT("story_page_select", "ページ選択"))}</span>
          <select class="story-page-select" data-story-page-select>
            ${images.map((_, index) => `<option value="${index}">${index + 1}</option>`).join("")}
          </select>
          <span class="story-page-total">/ ${images.length}</span>
        </label>
        <button class="story-page-button" type="button" data-story-page-next aria-label="${escapeHtml(uiT("story_page_next", "次のページ"))}">›</button>
      </div>
      `
      : "";
    media.innerHTML = `
      <figure class="work-detail-main">
        <img class="work-detail-main-image js-detail-viewer-source" data-work-detail-main-image data-work-id="${escapeHtml(workId)}" data-work-index="0" alt="${escapeHtml(images.length > 1 ? `${titleText} 1` : titleText)}">
        <span class="work-detail-loading" data-work-detail-loading role="status" aria-live="polite">${escapeHtml(uiT("loading_updating", "読み込み中"))}</span>
      </figure>
      ${pageControls}
      <div class="work-detail-thumbnails" data-work-detail-thumbnails aria-label="${escapeHtml(thumbnailLabel)}">
        ${images.map((imagePath, index) => `
          <button class="work-detail-thumb${index === 0 ? " is-active" : ""}" type="button" data-work-detail-thumb data-work-index="${index}" aria-pressed="${index === 0 ? "true" : "false"}">
            <img src="${escapeHtml(encodeImageSrc(imagePath))}" alt="${escapeHtml(`${titleText} ${index + 1}`)}" loading="lazy">
          </button>
        `).join("")}
      </div>
    `;

    const mainImage = media.querySelector("[data-work-detail-main-image]");
    const mainArea = media.querySelector(".work-detail-main");
    const zoomController = attachDetailImageZoomPan(mainArea, mainImage);
    media.__imageZoomController = zoomController;
    const thumbButtons = Array.from(media.querySelectorAll("[data-work-detail-thumb]"));
    const thumbnailList = media.querySelector("[data-work-detail-thumbnails]");
    const storyPrevButton = media.querySelector("[data-story-page-prev]");
    const storyNextButton = media.querySelector("[data-story-page-next]");
    const storyPageSelect = media.querySelector("[data-story-page-select]");
    const detailLoading = media.querySelector("[data-work-detail-loading]");
    let detailLoadingTimer = null;
    let detailLoadingRequestId = 0;
    const hideDetailLoading = (requestId = null) => {
      if (requestId !== null && requestId !== detailLoadingRequestId) return;
      if (detailLoadingTimer) window.clearTimeout(detailLoadingTimer);
      detailLoadingTimer = null;
      detailLoading?.classList.remove("is-visible", "is-error");
    };
    const loadDetailImage = (src, alt) => {
      if (!mainImage) return;
      const requestId = ++detailLoadingRequestId;
      const expectedSrc = new URL(src, document.baseURI).href;
      hideDetailLoading();
      if (detailLoading) detailLoading.textContent = uiT("loading_updating", "読み込み中");
      detailLoadingTimer = window.setTimeout(() => {
        if (requestId === detailLoadingRequestId) detailLoading?.classList.add("is-visible");
      }, 1000);
      mainImage.onload = () => {
        if ((mainImage.currentSrc || mainImage.src) !== expectedSrc) return;
        hideDetailLoading(requestId);
      };
      mainImage.onerror = () => {
        if (requestId !== detailLoadingRequestId || (mainImage.currentSrc || mainImage.src) !== expectedSrc) return;
        if (detailLoadingTimer) window.clearTimeout(detailLoadingTimer);
        detailLoadingTimer = null;
        detailLoading?.classList.add("is-visible", "is-error");
        if (detailLoading) detailLoading.textContent = uiT("loading_failed", "読み込み失敗");
      };
      mainImage.src = src;
      mainImage.alt = alt;
      window.queueMicrotask(() => {
        if (requestId === detailLoadingRequestId && mainImage.complete && mainImage.naturalWidth > 0) {
          hideDetailLoading(requestId);
        }
      });
    };
    const activateIndex = (index) => {
      const safeIndex = Math.min(Math.max(Number(index) || 0, 0), images.length - 1);
      zoomController?.reset();
      if (mainImage) {
        loadDetailImage(
          encodeImageSrc(images[safeIndex]),
          images.length > 1 ? `${titleText} ${safeIndex + 1}` : titleText
        );
        mainImage.dataset.workIndex = String(safeIndex);
      }
      thumbButtons.forEach((button) => {
        const isActive = Number(button.dataset.workIndex || "-1") === safeIndex;
        button.classList.toggle("is-active", isActive);
        button.setAttribute("aria-pressed", isActive ? "true" : "false");
      });
      if (storyPageSelect) storyPageSelect.value = String(safeIndex);
      if (storyPrevButton) storyPrevButton.disabled = safeIndex === 0;
      if (storyNextButton) storyNextButton.disabled = safeIndex === images.length - 1;
      const activeThumb = thumbButtons.find((button) => Number(button.dataset.workIndex || "-1") === safeIndex);
      if (activeThumb) activeThumb.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
    };
    media.__activateWorkDetailIndex = activateIndex;
    const stepStoryPage = (offset) => {
      const current = Number(storyPageSelect?.value || 0);
      activateIndex(current + offset);
    };
    const activateThumbFromEvent = (event) => {
      const button = event.target instanceof Element
        ? event.target.closest("[data-work-detail-thumb]")
        : null;
      if (!button || !media.contains(button)) return;
      event.preventDefault();
      activateIndex(button.dataset.workIndex || 0);
    };

    thumbButtons.forEach((button) => {
      if (button.dataset.bound === "true") return;
      button.dataset.bound = "true";
      button.addEventListener("click", () => {
        activateIndex(button.dataset.workIndex || 0);
      });
    });
    if (thumbnailList && thumbnailList.dataset.bound !== "true") {
      thumbnailList.dataset.bound = "true";
      thumbnailList.addEventListener("pointerup", activateThumbFromEvent);
      thumbnailList.addEventListener("click", activateThumbFromEvent);
      thumbnailList.addEventListener("keydown", (event) => {
        if (event.key !== "Enter" && event.key !== " ") return;
        activateThumbFromEvent(event);
      });
    }
    if (storyPrevButton) storyPrevButton.addEventListener("click", () => stepStoryPage(-1));
    if (storyNextButton) storyNextButton.addEventListener("click", () => stepStoryPage(1));
    if (storyPageSelect) storyPageSelect.addEventListener("change", () => activateIndex(storyPageSelect.value));
    activateIndex(0);
  }

  attachGalleryViewer();
  updateWorkDetailPager(work, returnState);
}

function getCategoryListLabel(key, fallback) {
  const listKey = String(key || "").replace(/^category_/, "category_list_");
  return uiT(listKey, fallback);
}

function getMoreCategoryWorksLabel(work, categoryLabel) {
  const key = getWorkDetailCategoryKey(work);
  const categoryListLabel = getCategoryListLabel(key, categoryLabel);
  return getCurrentLang() === "en"
    ? `More ${withFallback(categoryListLabel)}`
    : `${withFallback(categoryLabel)}の作品一覧を見る`;
}

function renderSelectedWorksCategoryCta(article, work, returnState) {
  const caption = article.querySelector(".caption");
  if (!caption) return;

  const existing = caption.querySelector("[data-selected-category-cta]");
  if (!isTopPageWorkDetailContext(returnState)) {
    if (existing) existing.remove();
    return;
  }

  const categoryLabel = getWorkDetailCategoryLabel(work);
  const href = appendPageVersion(getWorkListPagePath(work));
  const label = getMoreCategoryWorksLabel(work, categoryLabel);
  const link = existing || document.createElement("a");
  link.className = "work-detail-category-cta";
  link.dataset.selectedCategoryCta = "true";
  link.href = href;
  link.textContent = `${label} →`;

  const captionText = caption.querySelector(".caption-text");
  if (!existing) {
    if (captionText) captionText.insertAdjacentElement("afterend", link);
    else caption.appendChild(link);
  }
}

function renderWorkShopCta(article, work) {
  const caption = article.querySelector(".caption");
  if (!caption) return;

  article.querySelectorAll(".caption-shop-meta, .work-detail-caption > [data-work-shop]").forEach((node) => {
    node.remove();
  });

  let shopBlock = caption.querySelector(":scope > [data-work-shop]");
  if (!shopBlock) {
    shopBlock = document.createElement("div");
    shopBlock.className = "work-detail-shop";
    shopBlock.dataset.workShop = "true";
  }

  const shopUrl = getWorkShopUrl(work);
  shopBlock.innerHTML = "";
  const placeShopBlock = () => {
    const categoryCta = caption.querySelector("[data-selected-category-cta]");
    const captionText = caption.querySelector(".caption-text");
    if (categoryCta) categoryCta.insertAdjacentElement("afterend", shopBlock);
    else if (captionText) captionText.insertAdjacentElement("afterend", shopBlock);
    else caption.appendChild(shopBlock);
  };

  if (!shopUrl) {
    shopBlock.remove();
    return;
  }

  const link = document.createElement("a");
  link.className = "work-detail-shop-cta";
  link.dataset.workShopCta = "true";
  link.dataset.i18n = "work_shop_cta";
  link.href = shopUrl;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  link.textContent = uiT("work_shop_cta", "この作品の販売情報");
  shopBlock.appendChild(link);
  placeShopBlock();
}

function attachWorkDetailThumbnailControls() {
  document.querySelectorAll(".work-detail-media").forEach((media) => {
    const thumbnailList = media.querySelector("[data-work-detail-thumbnails]");
    const mainArea = media.querySelector(".work-detail-main");
    const mainImage = media.querySelector("[data-work-detail-main-image]");
    const thumbButtons = Array.from(media.querySelectorAll("[data-work-detail-thumb]"));
    const storyPrevButton = media.querySelector("[data-story-page-prev]");
    const storyNextButton = media.querySelector("[data-story-page-next]");
    const storyPageSelect = media.querySelector("[data-story-page-select]");
    const zoomController = media.__imageZoomController || attachDetailImageZoomPan(mainArea, mainImage);
    media.__imageZoomController = zoomController;
    if (!thumbnailList || !mainImage || !thumbButtons.length) return;

    const getActiveIndex = () => {
      const activeIndex = thumbButtons.findIndex((button) => button.classList.contains("is-active"));
      return activeIndex >= 0 ? activeIndex : 0;
    };

    const activateButton = (button) => {
      const thumbImage = button.querySelector("img");
      const nextSrc = thumbImage?.getAttribute("src");
      if (!nextSrc) return;
      const nextIndex = Math.max(thumbButtons.indexOf(button), 0);
      if (typeof media.__activateWorkDetailIndex === "function") {
        media.__activateWorkDetailIndex(nextIndex);
        return;
      }
      zoomController?.reset();
      mainImage.setAttribute("src", nextSrc);
      mainImage.setAttribute("alt", thumbImage.getAttribute("alt") || mainImage.getAttribute("alt") || "");
      mainImage.dataset.workIndex = String(nextIndex);
      thumbButtons.forEach((thumbButton) => {
        const isActive = thumbButton === button;
        thumbButton.classList.toggle("is-active", isActive);
        thumbButton.setAttribute("aria-pressed", isActive ? "true" : "false");
      });
      if (storyPageSelect) storyPageSelect.value = String(nextIndex);
      if (storyPrevButton) storyPrevButton.disabled = nextIndex === 0;
      if (storyNextButton) storyNextButton.disabled = nextIndex === thumbButtons.length - 1;
    };

    const activateIndex = (index) => {
      const safeIndex = Math.min(Math.max(Number(index) || 0, 0), thumbButtons.length - 1);
      const button = thumbButtons[safeIndex];
      if (button) activateButton(button);
    };

    const activateFromEvent = (event) => {
      const button = event.target instanceof Element
        ? event.target.closest("[data-work-detail-thumb]")
        : null;
      if (!button || !media.contains(button)) return;
      event.preventDefault();
      activateButton(button);
    };

    if (thumbnailList.dataset.fallbackBound === "true") return;
    thumbnailList.dataset.fallbackBound = "true";
    thumbnailList.addEventListener("pointerup", activateFromEvent);
    thumbnailList.addEventListener("click", activateFromEvent);
    thumbnailList.addEventListener("keydown", (event) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      activateFromEvent(event);
    });

    if (mainArea && thumbButtons.length > 1 && mainArea.dataset.swipeBound !== "true") {
      mainArea.dataset.swipeBound = "true";
      let touchStartX = 0;
      let touchStartY = 0;
      let touchLastX = 0;
      let touchLastY = 0;
      let isTrackingTouch = false;
      let isHorizontalTouch = false;

      const resetTouch = () => {
        touchStartX = 0;
        touchStartY = 0;
        touchLastX = 0;
        touchLastY = 0;
        isTrackingTouch = false;
        isHorizontalTouch = false;
      };

      mainArea.addEventListener("touchstart", (event) => {
        if (zoomController?.isZoomed()) {
          resetTouch();
          return;
        }
        if (event.touches.length !== 1) {
          resetTouch();
          return;
        }
        const touch = event.touches[0];
        touchStartX = touch.clientX;
        touchStartY = touch.clientY;
        touchLastX = touch.clientX;
        touchLastY = touch.clientY;
        isTrackingTouch = true;
        isHorizontalTouch = false;
      }, { passive: true });

      mainArea.addEventListener("touchmove", (event) => {
        if (zoomController?.isZoomed()) {
          resetTouch();
          return;
        }
        if (!isTrackingTouch || event.touches.length !== 1) return;
        const touch = event.touches[0];
        touchLastX = touch.clientX;
        touchLastY = touch.clientY;
        const deltaX = touchLastX - touchStartX;
        const deltaY = touchLastY - touchStartY;
        if (!isHorizontalTouch && Math.abs(deltaX) > 14 && Math.abs(deltaX) > Math.abs(deltaY) * 1.35) {
          isHorizontalTouch = true;
        }
        if (isHorizontalTouch) event.preventDefault();
      }, { passive: false });

      mainArea.addEventListener("touchend", () => {
        if (zoomController?.isZoomed()) {
          resetTouch();
          return;
        }
        if (!isTrackingTouch) return;
        const deltaX = touchLastX - touchStartX;
        const deltaY = touchLastY - touchStartY;
        const isSwipe = Math.abs(deltaX) >= 44 && Math.abs(deltaX) > Math.abs(deltaY) * 1.35;
        if (isSwipe) activateIndex(getActiveIndex() + (deltaX < 0 ? 1 : -1));
        resetTouch();
      });

      mainArea.addEventListener("touchcancel", resetTouch);
    }
  });
}

function updateWorkDetailPager(work, returnState) {
  const pager = document.querySelector(".work-detail-pager");
  if (!pager) return;

  const related = getWorkDetailSourceParam() === "related";

  const urlWorkIds = (() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const raw = params.get("list") || "";
      if (!raw) return [];
      return raw.split(",").map((id) => String(id ?? "")).filter(Boolean);
    } catch (_) {
      return [];
    }
  })();
  let candidateWorkIds = urlWorkIds;
  if (!candidateWorkIds.length && related) {
    const page = getWorkListPagePath(work);
    const siblings = publishedWorks.filter(item => getWorkListPagePath(item) === page);
    const galleryId = page.replace(".html", "");
    candidateWorkIds = sortWorks(siblings, defaultGallerySort(galleryId), galleryId).map(item => item.id);
  } else if (!candidateWorkIds.length) {
    candidateWorkIds = returnState?.workIds?.length ? returnState.workIds.map(String) : getTopSelectedWorkIds();
  }
  const workIds = candidateWorkIds.filter((id) => publishedWorks.some((item) => String(item.id) === id));
  if (!workIds.length) return;

  const currentId = String(work?.id ?? "");
  const currentIndex = workIds.indexOf(currentId);
  if (currentIndex < 0) return;

  const prevId = currentIndex > 0 ? workIds[currentIndex - 1] : "";
  const nextId = currentIndex < workIds.length - 1 ? workIds[currentIndex + 1] : "";
  const prevSlot = pager.querySelector(".work-detail-pager-prev");
  const nextSlot = pager.querySelector(".work-detail-pager-next");
  // A different sort order may need a link that the static page did not have.
  const pagerLink = (slot, id) => {
    if (!slot) return null;
    return slot.querySelector("a") || (id ? slot.appendChild(document.createElement("a")) : null);
  };
  const prevLink = pagerLink(prevSlot, prevId);
  const nextLink = pagerLink(nextSlot, nextId);
  const pagerHref = item => getWorkDetailPagePath(item, urlWorkIds.length ? workIds : null, related ? "related" : "");

  if (prevLink) {
    if (prevId) {
      const prevWork = publishedWorks.find((item) => String(item?.id ?? "") === prevId);
      if (prevWork) {
        prevLink.setAttribute("href", pagerHref(prevWork));
        const key = getMangaSeriesPagerLabelKey(work, prevWork, "prev_work");
        prevLink.dataset.i18n = key;
        prevLink.textContent = getPagerLabelText(key);
      }
      prevLink.hidden = false;
      prevLink.style.visibility = "visible";
      prevLink.style.pointerEvents = "";
      prevLink.tabIndex = 0;
    } else {
      prevLink.hidden = false;
      prevLink.style.visibility = "hidden";
      prevLink.style.pointerEvents = "none";
      prevLink.tabIndex = -1;
    }
  }

  if (nextLink) {
    if (nextId) {
      const nextWork = publishedWorks.find((item) => String(item?.id ?? "") === nextId);
      if (nextWork) {
        nextLink.setAttribute("href", pagerHref(nextWork));
        const key = getMangaSeriesPagerLabelKey(work, nextWork, "next_work");
        nextLink.dataset.i18n = key;
        nextLink.textContent = getPagerLabelText(key);
      }
      nextLink.hidden = false;
      nextLink.style.visibility = "visible";
      nextLink.style.pointerEvents = "";
      nextLink.tabIndex = 0;
    } else {
      nextLink.hidden = false;
      nextLink.style.visibility = "hidden";
      nextLink.style.pointerEvents = "none";
      nextLink.tabIndex = -1;
    }
  }
}

function renderAboutPage() {
  const snsCard = document.querySelector("[data-about-sns]");
  const contactCard = document.querySelector("[data-about-contact]");
  if (!snsCard && !contactCard) return;

  const instagramPrint = "https://www.instagram.com/komeume1121/";
  const instagramDigital = "https://www.instagram.com/unomori1121/";
  const email = "komeume1121@gmail.com";

  if (snsCard) {
    snsCard.innerHTML = `
      <h2 data-i18n="card_sns_title">${uiT("card_sns_title", "SNS")}</h2>
      <p data-i18n="card_sns_desc">${uiT("card_sns_desc", "主にInstagramで告知・発表をしています。")}</p>
      <div class="sns-actions">
        <div class="sns-row">
          <span class="sns-label" data-i18n="sns_print">${uiT("sns_print", "版画など")}</span>
          <a class="button secondary" href="${instagramPrint}" target="_blank" rel="noopener noreferrer">@komeume1121</a>
        </div>
        <div class="sns-row">
          <span class="sns-label" data-i18n="sns_digital">${uiT("sns_digital", "デジタル・漫画など")}</span>
          <a class="button secondary" href="${instagramDigital}" target="_blank" rel="noopener noreferrer">@unomori1121</a>
        </div>
      </div>
    `;
  }

  if (contactCard) {
    contactCard.innerHTML = `
      <h2 data-i18n="card_contact_title">${uiT("card_contact_title", "Contact")}</h2>
      <p data-i18n="card_contact_desc">${uiT("card_contact_desc", "お仕事の依頼などは、下記のメールまでお問い合わせ下さい。")}</p>
      <div class="actions contact-actions-inline">
        <a class="button secondary" href="mailto:${escapeHtml(email)}">${escapeHtml(email)}</a>
        <button class="button-copy-inline" type="button" data-copy-email="${escapeHtml(email)}" aria-label="メールアドレスをコピー">
          <span class="copy-done-label">${uiT("copy_done", "コピー完了！")}</span>
        </button>
      </div>
    `;
  }

  setupCopyEmailButtons();
}

function setupCopyEmailButtons() {
  const buttons = document.querySelectorAll("[data-copy-email]");
  buttons.forEach((button) => {
    if (button.dataset.bound === "true") return;
    button.dataset.bound = "true";
    const email = button.dataset.copyEmail || "";
    button.addEventListener("click", async () => {
      if (!email) return;
      try {
        await navigator.clipboard.writeText(email);
      } catch (_) {
        return;
      }
      button.classList.add("is-copied");
      window.setTimeout(() => button.classList.remove("is-copied"), 1400);
    });
  });
}

function rememberWorkListLocation(workId, link = null) {
  try {
    const url = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    const scroll = String(Math.max(0, Math.round(window.scrollY || 0)));
    sessionStorage.setItem("work-list-return-url", url);
    sessionStorage.setItem("work-list-return-scroll", scroll);
    if (workId) sessionStorage.setItem(`work-list-return-url:${workId}`, url);
    if (workId) sessionStorage.setItem(`work-list-return-scroll:${workId}`, scroll);

    const gallery = link?.closest?.("[data-gallery]");
    const galleryId = gallery?.dataset.galleryId || gallery?.dataset.gallery || "";
    const source = String(link?.dataset?.workSource || "").trim();
    const state = galleryId ? galleryState.get(galleryId) : null;
    if ((galleryId && state) || isTopPageWorkSource(source)) {
      const payload = {
        url,
        workId: String(workId || ""),
        galleryId,
        source,
        currentPage: state?.currentPage || 1,
        shownCount: state?.shownCount || 0,
        scroll: Number(scroll) || 0,
      };
      if (Array.isArray(state?.arranged)) {
        payload.workIds = state.arranged.map((work) => String(work?.id ?? "")).filter(Boolean);
      } else if (isTopPageWorkSource(source)) {
        payload.workIds = getTopSelectedWorkIds();
      }
      const serialized = JSON.stringify(payload);
      sessionStorage.setItem("work-list-return-state", serialized);
      if (workId) sessionStorage.setItem(`work-list-return-state:${workId}`, serialized);
    }
  } catch (_) {
    // ignore storage failures
  }
}

function getWorkListReturnState(workId = "") {
  if (getWorkDetailSourceParam() === "related") return null;
  try {
    const raw = (workId && sessionStorage.getItem(`work-list-return-state:${workId}`))
      || sessionStorage.getItem("work-list-return-state")
      || "";
    if (!raw) return null;
    const state = JSON.parse(raw);
    if (!state || typeof state !== "object") return null;
    return state;
  } catch (_) {
    return null;
  }
}

function getWorkDetailSourceParam() {
  try {
    return new URLSearchParams(window.location.search).get("source") || "";
  } catch (_) {
    return "";
  }
}

function isTopPageWorkSource(source) {
  return source === "top-selected" || source === "top-hero";
}

function isTopPageWorkDetailContext(returnState) {
  return returnState?.galleryId === "top-selected"
    || isTopPageWorkSource(String(returnState?.source || ""))
    || isTopPageWorkSource(getWorkDetailSourceParam());
}

function getTopSelectedWorkIds() {
  try {
    const raw = sessionStorage.getItem("top-selected-work-ids") || "";
    if (!raw) return [];
    const ids = JSON.parse(raw);
    if (!Array.isArray(ids)) return [];
    return ids.map((id) => String(id ?? "")).filter(Boolean);
  } catch (_) {
    return [];
  }
}

function setupWorkDetailBackLink() {
  const backLink = document.querySelector(".work-detail-back");
  const workId = document.querySelector(".work-detail")?.dataset.workId || "";
  if (!backLink || getWorkDetailSourceParam() === "related") return;
  try {
    const returnState = getWorkListReturnState(workId);
    if (returnState?.galleryId === "top-selected") {
      backLink.dataset.i18n = "back_to_selected_works";
      backLink.textContent = uiT("back_to_selected_works", "Selected Worksへ");
    }
    const saved = (workId && sessionStorage.getItem(`work-list-return-url:${workId}`))
      || sessionStorage.getItem("work-list-return-url")
      || "";
    const referrer = document.referrer ? new URL(document.referrer) : null;
    const isSameOriginReferrer = referrer && referrer.origin === window.location.origin;
    const referrerPath = isSameOriginReferrer ? `${referrer.pathname}${referrer.search}${referrer.hash}` : "";
    const referrerIsWorkDetail = /\/work-[^/]+\.html(?:[?#].*)?$/.test(referrerPath);
    const target = saved || (!referrerIsWorkDetail ? referrerPath : "");
    if (target) backLink.setAttribute("href", appendPageVersion(target));
    if (isSameOriginReferrer && !referrerIsWorkDetail) {
      backLink.addEventListener("click", (event) => {
        event.preventDefault();
        window.history.back();
      });
    }
  } catch (_) {
    // keep generated fallback href
  }
}

function getReturnStateForGallery(galleryId) {
  const state = getWorkListReturnState();
  if (!state || state.galleryId !== galleryId) return null;
  const current = `${window.location.pathname}${window.location.search}${window.location.hash}`;
  if (state.url !== current) return null;
  return state;
}

function arrangeBySimilarityInGroup(list) {
  const base = [...list].sort((a, b) => {
    const keyDiff = arrangementKey(a) - arrangementKey(b);
    if (keyDiff) return keyDiff;
    return getWorkRatio(a) - getWorkRatio(b);
  });
  const result = [];
  while (base.length) {
    const current = base.shift();
    result.push(current);
    if (!base.length) break;
    let bestIndex = 0;
    let bestScore = similarityScore(current, base[0]);
    for (let i = 1; i < base.length; i += 1) {
      const score = similarityScore(current, base[i]);
      if (score < bestScore) {
        bestScore = score;
        bestIndex = i;
      }
    }
    result.push(base.splice(bestIndex, 1)[0]);
  }
  return result;
}

function arrangeBySimilarity(list) {
  const mainWorks = list.filter(isMainScaleWork);
  const otherWorks = list.filter((work) => !isMainScaleWork(work));
  return [...arrangeBySimilarityInGroup(mainWorks), ...arrangeBySimilarityInGroup(otherWorks)];
}

function hasGallerySortControls(galleryId) {
  return Boolean(document.querySelector(`[data-gallery-sort-for="${CSS.escape(galleryId)}"]`));
}

function syncGalleryAvailability(gallery, galleryId, hasWorks) {
  if (!gallery || !galleryId) return;
  gallery.hidden = !hasWorks;
  document.querySelectorAll(`[data-gallery-sort-for="${CSS.escape(galleryId)}"]`).forEach((control) => {
    control.hidden = !hasWorks;
  });
  if (!hasWorks) {
    removePaginationControls(gallery, galleryId);
  }
}

function defaultGallerySort(galleryId) {
  if (["hanga-wood", "hanga-copper", "digital-illustration"].includes(galleryId)) return "recommended";
  if (galleryId === "digital-mini-chara") return "category";
  if (galleryId === "hanga" || galleryId.startsWith("hanga-")) return "size";
  return "year";
}

function getGallerySortMode(gallery, galleryId, prev) {
  if (prev?.sortMode) return prev.sortMode;
  if (hasGallerySortControls(galleryId) || galleryId.startsWith("hanga-")) return defaultGallerySort(galleryId);
  return gallery.dataset.sort || "default";
}

function getSeriesOrderScore(work) {
  const value = Number(work?.seriesOrder);
  return Number.isFinite(value) ? value : Number.POSITIVE_INFINITY;
}

function getMangaGroupPriority(work) {
  return getMangaGroupKey(work) === "sisters" ? 0 : 1;
}

function isSameMangaSeriesNavigation(currentWork, targetWork) {
  if (!currentWork || !targetWork) return false;
  if (!isFourPanelMangaWork(currentWork) || !isFourPanelMangaWork(targetWork)) return false;
  const currentSeries = String(currentWork?.series ?? "").trim();
  const targetSeries = String(targetWork?.series ?? "").trim();
  return Boolean(currentSeries) && currentSeries === targetSeries;
}

function getSeriesOrderValue(work) {
  const value = Number(work?.seriesOrder);
  return Number.isFinite(value) ? value : null;
}

function getMangaSeriesPagerLabelKey(currentWork, targetWork, fallbackKey) {
  if (!isSameMangaSeriesNavigation(currentWork, targetWork)) return fallbackKey;
  const currentOrder = getSeriesOrderValue(currentWork);
  const targetOrder = getSeriesOrderValue(targetWork);
  if (currentOrder !== null && targetOrder !== null && currentOrder !== targetOrder) {
    return targetOrder < currentOrder ? "prev_episode" : "next_episode";
  }
  return fallbackKey === "prev_work" ? "prev_episode" : "next_episode";
}

function getPagerLabelText(key) {
  const fallbackMap = {
    prev_episode: "前の話",
    next_episode: "次の話",
    prev_work: "前の作品",
    next_work: "次の作品",
  };
  return uiT(key, fallbackMap[key] || "作品");
}

// New prints appear first in year order until they are placed in this sequence.
const woodRecommendedIds = [
  "30", "12", "26", "15", "32", "01", "31", "13", "05", "29", "25", "04", "14", "06", "27",
  "11", "10", "07", "02", "08", "03", "09",
];

function sortWorks(list, sortMode, category) {
  if (sortMode === "recommended") {
    const byYear = sortWorks(list, "year", category);
    if (category !== "hanga-wood") return byYear;
    return byYear.sort((a, b) => woodRecommendedIds.indexOf(a.id) - woodRecommendedIds.indexOf(b.id));
  }
  if (sortMode === "page") {
    if (category === "manga-4koma") {
      return [...list].sort((a, b) => {
        const groupDiff = getMangaGroupPriority(a) - getMangaGroupPriority(b);
        if (groupDiff) return groupDiff;
        const orderDiff = getSeriesOrderScore(a) - getSeriesOrderScore(b);
        if (orderDiff) return orderDiff;
        return getIdScore(a.id) - getIdScore(b.id);
      });
    }
    if (category === "manga-story") {
      return [...list].sort((a, b) => {
        const pageDiff = getWorkPageCount(b) - getWorkPageCount(a);
        if (pageDiff) return pageDiff;
        const yearDiff = getYearScore(b.year) - getYearScore(a.year);
        if (yearDiff) return yearDiff;
        return getIdScore(b.id) - getIdScore(a.id);
      });
    }
  }
  if (sortMode === "story-asc" || sortMode === "story-desc") {
    const direction = sortMode === "story-desc" ? -1 : 1;
    return [...list].sort((a, b) => {
      const groupDiff = getMangaGroupPriority(a) - getMangaGroupPriority(b);
      if (groupDiff) return groupDiff;
      const orderDiff = getSeriesOrderScore(a) - getSeriesOrderScore(b);
      if (orderDiff) return orderDiff * direction;
      return getIdScore(a.id) - getIdScore(b.id);
    });
  }
  if (sortMode === "year" || sortMode === "recent") {
    return [...list].sort((a, b) => {
      if (sortMode === "recent" && category === "digital-mini-chara") {
        const catDiff = getMiniCharaCatPriority(b) - getMiniCharaCatPriority(a);
        if (catDiff) return catDiff;
      }
      const yearDiff = getYearScore(b.year) - getYearScore(a.year);
      if (yearDiff) return yearDiff;
      const areaDiff = getWorkArea(b) - getWorkArea(a);
      if (areaDiff) return areaDiff;
      return getIdScore(b.id) - getIdScore(a.id);
    });
  }
  if (sortMode === "size") {
    return [...list].sort((a, b) => {
      const areaDiff = getWorkArea(b) - getWorkArea(a);
      if (areaDiff) return areaDiff;
      const yearDiff = getYearScore(b.year) - getYearScore(a.year);
      if (yearDiff) return yearDiff;
      return getIdScore(b.id) - getIdScore(a.id);
    });
  }
  if (sortMode === "category") {
    return [...list].sort((a, b) => {
      const subcategoryDiff = String(a.subcategory ?? "").localeCompare(String(b.subcategory ?? ""), "ja");
      if (subcategoryDiff) return subcategoryDiff;
      if (category === "digital-mini-chara") {
        const catDiff = getMiniCharaCatPriority(b) - getMiniCharaCatPriority(a);
        if (catDiff) return catDiff;
      }
      const yearDiff = getYearScore(b.year) - getYearScore(a.year);
      if (yearDiff) return yearDiff;
      return getIdScore(b.id) - getIdScore(a.id);
    });
  }
  if (sortMode === "random") return shuffle(list);
  return arrangeBySimilarity(list);
}

function getGallerySortLabel(sortMode) {
  if (sortMode === "recommended") return uiT("sort_recommended", "おすすめ順");
  if (sortMode === "page") return uiT("sort_page", "ページ順");
  if (sortMode === "story-asc") return uiT("sort_story_asc", "第一話から");
  if (sortMode === "story-desc") return uiT("sort_story_desc", "最新話から");
  if (sortMode === "size") return uiT("sort_size", "作品サイズ順");
  if (sortMode === "category") return uiT("sort_category", "カテゴリー順");
  return uiT("sort_year", "制作年度順");
}

function getWorkPageCount(work) {
  if (Array.isArray(work?.images) && work.images.length) return work.images.length;
  return work?.image ? 1 : 0;
}

function getWorkCardClass(work) {
  const classes = ["work"];
  const { ratio, area } = parseSizeInfo(work.size);
  if (ratio === null || area === null) {
    // Unknown size should not be forced into compact mode.
    if (work.category !== "digital") classes.push("is-compact");
    return classes.join(" ");
  }
  if (ratio !== null && area !== null && area <= 12000 && ratio >= 0.9 && ratio <= 1.1) {
    classes.push("is-compact");
  }
  return classes.join(" ");
}

function getMangaGroupKey(work) {
  return String(work?.series ?? "") === "sisters" ? "sisters" : "single";
}

function getMangaGroupLabel(groupKey) {
  return groupKey === "sisters"
    ? uiT("manga_group_sisters", "姉妹")
    : uiT("manga_group_single", "単作");
}

function groupMangaWorks(list) {
  const groups = [
    { key: "sisters", works: [] },
    { key: "single", works: [] },
  ];
  const groupMap = new Map(groups.map((group) => [group.key, group]));
  list.forEach((work) => {
    const group = groupMap.get(getMangaGroupKey(work)) || groupMap.get("single");
    group.works.push(work);
  });
  return groups.filter((group) => group.works.length);
}

function renderGalleryWorkCard(work, orderedIds, showYear = false) {
  const firstImage = work.images?.[0] || work.image;
  const listImage = getWorkListImagePath(firstImage);
  const title = workText(work, "title");
  const year = cleanWorkInfoValue(workText(work, "year"));
  const size = cleanWorkInfoValue(workText(work, "size"));
  const caption = cleanWorkInfoValue(workText(work, "caption"));
  const detailPath = getWorkDetailPagePath(work, orderedIds);
  const hasVideo = Boolean(work.hasVideo || work.video || (Array.isArray(work.videos) && work.videos.length));
  const videoLabel = uiT("work_video_available", "制作動画あり");
  return `
      <article class="${getWorkCardClass(work)}${hasVideo ? " has-video" : ""}" data-work-id="${escapeHtml(work.id)}">
        <a class="work-image-link js-work-link" href="${escapeHtml(detailPath)}" data-work-id="${escapeHtml(work.id)}" data-work-page="${escapeHtml(detailPath)}" data-work-detail-link="true">
          ${getResponsiveListImageMarkup(listImage, title, ' loading="lazy"')}
        </a>
        <div class="caption portfolio-caption">
          <div class="caption-heading">
            <h3 class="caption-title">${escapeHtml(title)}</h3>
            ${hasVideo ? `<span class="work-video-badge" aria-label="${escapeHtml(videoLabel)}" title="${escapeHtml(videoLabel)}">VIDEO</span>` : ""}
          </div>
          <div class="caption-meta-list">
            <p class="portfolio-size"><span class="sr-only">${escapeHtml(showYear ? uiT("cap_year", "制作年") : uiT("cap_size", "サイズ"))} </span>${escapeHtml((showYear ? year : size) || "-")}</p>
          </div>
          <p class="caption-text">${escapeHtml(withFallback(caption))}</p>
          <button class="caption-toggle" type="button" hidden>${escapeHtml(uiT("caption_more", "続きを読む"))}</button>
        </div>
      </article>
    `;
}

function getWorkDetailCategoryKey(work) {
  if (work?.category === "hanga") {
    return isCopperTechnique(work.technique) ? "category_copper" : "category_wood";
  }
  if (work?.category === "digital") {
    return work?.subcategory === "mini-chara" ? "category_digital_mini_chara" : "category_digital_illustration";
  }
  if (work?.category === "manga") {
    return isFourPanelMangaWork(work) ? "category_manga_4koma" : "category_manga_story";
  }
  return "category_wood";
}

function getWorkDetailCategoryLabel(work) {
  const key = getWorkDetailCategoryKey(work);
  const fallbackMap = {
    category_wood: "木版画",
    category_copper: "銅版画",
    category_digital_illustration: "デジタル",
    category_digital_mini_chara: "ミニキャラ",
    category_manga_4koma: "四コマ",
    category_manga_story: "ストーリー",
  };
  return uiT(key, fallbackMap[key] || "—");
}

const shopWorkCategoryOrder = [
  "category_wood",
  "category_copper",
  "category_digital_illustration",
  "category_digital_mini_chara",
];

const shopGoodsCategoryOrder = [
  "wood-accessory",
  "acrylic-keychain",
  "other",
];

function getShopWorkScope(categoryKey) {
  if (["category_wood", "category_copper"].includes(categoryKey)) return "print";
  if (["category_digital_illustration", "category_digital_mini_chara"].includes(categoryKey)) return "digital";
  return "other";
}

function getShopGoodsScope(categoryKey) {
  if (categoryKey === "wood-accessory") return "print";
  if (categoryKey === "acrylic-keychain") return "digital";
  return "other";
}

function matchesShopScope(item, scope) {
  if (!scope || scope === "all") return true;
  return item.scope === scope;
}

function getShopUrlScore(url) {
  const match = String(url ?? "").match(/\/items\/(\d+)/);
  return match ? Number(match[1]) : 0;
}

function getShopPrice(url) {
  const itemId = String(url ?? "").match(/\/items\/(\d+)/)?.[1];
  if (!itemId || typeof shopPricesByItemId === "undefined") return null;
  const price = Number(shopPricesByItemId[itemId]);
  return Number.isFinite(price) && price >= 0 ? price : null;
}

function formatShopPrice(price) {
  return `¥${Number(price).toLocaleString("ja-JP")}`;
}

function getShopWorkItems() {
  if (!Array.isArray(works)) return [];
  return publishedWorks
    .map((work) => {
      const shopUrl = getWorkShopUrl(work);
      const shopStatus = getWorkShopStatus(work);
      return {
        type: "work",
        id: String(work?.id ?? ""),
        title: workText(work, "title"),
        image: getWorkListImagePath(work.images?.[0] || work.image || ""),
        url: shopUrl,
        price: getShopPrice(shopUrl),
        size: workText(work, "size"),
        detailUrl: getWorkDetailPagePath(work),
        status: shopStatus,
        categoryKey: getWorkDetailCategoryKey(work),
        area: getWorkArea(work),
        sortScore: getShopUrlScore(shopUrl),
      };
    })
    .filter((item) => !["category_manga_4koma", "category_manga_story"].includes(item.categoryKey))
    .map((item) => ({ ...item, scope: getShopWorkScope(item.categoryKey) }))
    .filter((item) => item.title && item.image);
}

function getShopGoodsItems() {
  const items = Array.isArray(typeof shopItems !== "undefined" ? shopItems : null) ? shopItems : [];
  return items.map((item) => ({
    type: "goods",
    id: String(item?.id ?? item?.shopUrl ?? item?.title ?? ""),
    title: workText(item, "title"),
    image: getWorkListImagePath(item?.image || item?.images?.[0] || ""),
    url: String(item?.shopUrl ?? item?.shop_url ?? "").trim(),
    categoryKey: String(item?.goodsCategory ?? item?.goods_category ?? "other").trim() || "other",
    sortScore: getShopUrlScore(item?.shopUrl ?? item?.shop_url),
  })).map((item) => ({ ...item, scope: getShopGoodsScope(item.categoryKey) }))
    .filter((item) => item.title && item.image && /^https?:\/\//i.test(item.url));
}

function getShopGoodsCategoryLabel(key) {
  const labels = {
    "wood-accessory": uiT("shop_goods_related", "関連グッズ"),
    "acrylic-keychain": uiT("shop_goods_related", "関連グッズ"),
    other: uiT("shop_goods_other", "その他"),
  };
  return labels[key] || labels.other;
}

function getShopWorkCategoryLabel(key) {
  const scopedLabels = {
    category_digital_illustration: uiT("section_digital_illustration", "イラスト"),
    category_digital_mini_chara: uiT("section_digital_mini_chara", "ミニキャラ"),
  };
  if (scopedLabels[key]) return scopedLabels[key];
  const label = getCategoryListLabel(key, getWorkDetailCategoryLabel({ category: "hanga" }));
  return String(label || "").replace(/\s*作品$/u, "").replace(/\s+works$/i, "");
}

function renderShopCard(item) {
  const priceMarkup = item.status === "available" && Number.isFinite(item.price)
    ? `<span class="shop-item-price">${escapeHtml(formatShopPrice(item.price))}</span>`
    : "";
  const sizeMarkup = item.size
    ? `<span class="shop-item-size">${escapeHtml(item.size)}</span>`
    : "";
  const imageMarkup = `
          <span class="shop-item-image-wrap">
            <img src="${escapeHtml(item.image)}" alt="${escapeHtml(item.title)}" loading="lazy">
          </span>
          <span class="shop-item-info">
            <span class="shop-item-identity">
              <span class="shop-item-title">${escapeHtml(item.title)}</span>
              ${sizeMarkup}
            </span>
            ${priceMarkup}
          </span>`;
  if (!item.url || item.status !== "available") {
    return `
      <article class="shop-item is-${escapeHtml(item.status || "preparing")}" data-shop-item-id="${escapeHtml(item.id)}">
        <span class="shop-item-link is-disabled">
${imageMarkup}
        </span>
      </article>`;
  }
  return `
      <article class="shop-item is-${escapeHtml(item.status || "available")}" data-shop-item-id="${escapeHtml(item.id)}">
        <a class="shop-item-link" href="${escapeHtml(item.url)}" target="_blank" rel="noopener noreferrer">
${imageMarkup}
        </a>
      </article>`;
}

function renderShopGroups(container, items, getLabel, order) {
  if (!items.length) {
    container.innerHTML = `<p class="shop-empty" data-i18n="shop_empty">${escapeHtml(uiT("shop_empty", "現在表示できる商品はありません。"))}</p>`;
    return;
  }
  const orderMap = new Map(order.map((key, index) => [key, index]));
  const groups = new Map();
  items.forEach((item) => {
    const key = item.categoryKey || "other";
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(item);
  });
  const sortGroupItems = (groupItems) => [...groupItems].sort((a, b) => {
    const areaDiff = (Number(b.area) || 0) - (Number(a.area) || 0);
    if (areaDiff) return areaDiff;
    return String(a.title || "").localeCompare(String(b.title || ""), "ja");
  });
  const sortedGroups = [...groups.entries()].sort(([a], [b]) => {
    const orderDiff = (orderMap.get(a) ?? 999) - (orderMap.get(b) ?? 999);
    if (orderDiff) return orderDiff;
    return a.localeCompare(b);
  });
  container.innerHTML = sortedGroups.map(([key, groupItems]) => `
    <section class="shop-category-group">
      <h2>${escapeHtml(getLabel(key))}</h2>
      <div class="shop-item-grid">
${sortGroupItems(groupItems).map(renderShopCard).join("")}
      </div>
    </section>
  `).join("");
}

function renderShopFlat(container, items) {
  if (!items.length) {
    container.innerHTML = `<p class="shop-empty" data-i18n="shop_empty">${escapeHtml(uiT("shop_empty", "現在表示できる商品はありません。"))}</p>`;
    return;
  }
  container.innerHTML = `<div class="shop-item-grid shop-item-grid-flat">
${items.map(renderShopCard).join("")}
    </div>`;
}

function applyShopItemOrientationClasses(root = document) {
  root.querySelectorAll(".shop-item img").forEach((img) => {
    const setClass = () => {
      const item = img.closest(".shop-item");
      if (!item) return;
      const naturalWidth = Number(img.naturalWidth) || 0;
      const naturalHeight = Number(img.naturalHeight) || 0;
      item.classList.remove("is-wide-landscape", "is-extreme-landscape", "is-extreme-portrait");
      if (!naturalWidth || !naturalHeight) return;
      const imageRatio = naturalWidth / naturalHeight;
      item.classList.toggle("is-extreme-portrait", imageRatio < 0.42);
      item.classList.toggle("is-extreme-landscape", imageRatio > 2.4);
      item.classList.toggle("is-wide-landscape", imageRatio > 1.2);
    };
    if (img.complete) {
      setClass();
    } else {
      img.addEventListener("load", setClass, { once: true });
    }
  });
}

function renderShopPage() {
  const page = document.querySelector("[data-shop-page]");
  if (!page) return;
  const worksContainer = page.querySelector("[data-shop-works]");
  const goodsContainer = page.querySelector("[data-shop-goods]");
  const filterMode = page.dataset.shopFilter || "available";
  const activePanel = page.dataset.shopPanel || "works";
  const shopScope = page.dataset.shopScope || "all";

  page.querySelectorAll("[data-shop-tab]").forEach((button) => {
    const isActive = button.dataset.shopTab === activePanel;
    button.classList.toggle("is-active", isActive);
    button.setAttribute("aria-selected", isActive ? "true" : "false");
    if (button.dataset.bound !== "true") {
      button.dataset.bound = "true";
      button.addEventListener("click", () => {
        page.dataset.shopPanel = button.dataset.shopTab || "works";
        renderShopPage();
      });
    }
  });
  page.querySelectorAll("[data-shop-panel]").forEach((panel) => {
    const isActive = panel.dataset.shopPanel === activePanel;
    panel.classList.toggle("is-active", isActive);
    panel.hidden = !isActive;
  });
  const shopNote = document.querySelector("[data-shop-note]");
  if (shopNote) {
    const noteKey = activePanel === "goods" ? "shop_goods_note" : "shop_print_note";
    shopNote.dataset.i18nHtml = noteKey;
    shopNote.innerHTML = uiT(noteKey, "");
  }
  const setupShopDropdown = (controlSelector, toggleSelector, menuSelector, optionSelector, currentSelector, value, datasetKey) => {
    page.querySelectorAll(controlSelector).forEach((control) => {
      const toggle = control.querySelector(toggleSelector);
      const menu = control.querySelector(menuSelector);
      const current = control.querySelector(currentSelector);
      if (!(toggle instanceof HTMLButtonElement) || !menu) return;
      const options = Array.from(control.querySelectorAll(optionSelector));
      const activeOption = options.find((option) => option.dataset[datasetKey] === value) || options[0];
      options.forEach((option) => {
        const isActive = option === activeOption;
        option.classList.toggle("is-active", isActive);
        option.setAttribute("aria-pressed", isActive ? "true" : "false");
      });
      if (current && activeOption) current.textContent = activeOption.textContent || "";
      if (toggle.dataset.bound !== "true") {
        toggle.dataset.bound = "true";
        toggle.addEventListener("click", () => {
          const isOpen = control.dataset.sortOpen === "true";
          page.querySelectorAll("[data-shop-sort-control], [data-shop-filter-control]").forEach((item) => {
            item.dataset.sortOpen = "false";
            const itemMenu = item.querySelector("[data-shop-sort-menu], [data-shop-filter-menu]");
            const itemToggle = item.querySelector("[data-shop-sort-toggle], [data-shop-filter-toggle]");
            if (itemMenu) itemMenu.hidden = true;
            if (itemToggle) itemToggle.setAttribute("aria-expanded", "false");
          });
          control.dataset.sortOpen = isOpen ? "false" : "true";
          menu.hidden = isOpen;
          toggle.setAttribute("aria-expanded", isOpen ? "false" : "true");
        });
      }
      options.forEach((option) => {
        if (option.dataset.bound === "true") return;
        option.dataset.bound = "true";
        option.addEventListener("click", () => {
          const selected = option.dataset[datasetKey] || value;
          if (datasetKey === "shopSortOption") page.dataset.shopSort = selected;
          if (datasetKey === "shopFilterOption") page.dataset.shopFilter = selected;
          control.dataset.sortOpen = "false";
          menu.hidden = true;
          toggle.setAttribute("aria-expanded", "false");
          renderShopPage();
        });
      });
    });
  };

  setupShopDropdown("[data-shop-filter-control]", "[data-shop-filter-toggle]", "[data-shop-filter-menu]", "[data-shop-filter-option]", "[data-shop-filter-current]", filterMode, "shopFilterOption");

  if (worksContainer) {
    const workItems = getShopWorkItems()
      .filter((item) => matchesShopScope(item, shopScope))
      .filter((item) => (
        filterMode === "all" ? true : item.status === "available"
      ));
    renderShopGroups(
      worksContainer,
      workItems,
      getShopWorkCategoryLabel,
      shopWorkCategoryOrder,
    );
  }

  if (goodsContainer) {
    renderShopGroups(
      goodsContainer,
      getShopGoodsItems().filter((item) => matchesShopScope(item, shopScope)),
      getShopGoodsCategoryLabel,
      shopGoodsCategoryOrder,
    );
  }
  applyShopItemOrientationClasses(page);
}

function heroCategory(work) {
  return work.category === 'hanga'
    ? (isCopperTechnique(work.technique) ? 'hanga-copper' : 'hanga-wood')
    : work.category;
}

function updateHeroInfo(work, title, reducedMotion) {
  const caption = document.querySelector('[data-hero-caption]');
  if (!caption) return;
  const technique = String(workText(work, 'technique') || '').split(/[、,・/]/)[0].trim();
  const meta = [technique || getWorkDetailCategoryLabel(work), workText(work, 'year')].filter(Boolean);
  const changed = caption.dataset.workId && caption.dataset.workId !== String(work.id);
  caption.dataset.workId = String(work.id);
  caption.querySelector('.hero-title').textContent = title;
  const mobileTitle = document.querySelector('.hero-mobile-title');
  if (mobileTitle) mobileTitle.textContent = title;
  caption.querySelector('.hero-meta').textContent = meta.join(' / ');
  if (changed && !reducedMotion) {
    for (const label of [caption, mobileTitle]) {
      label?.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: 260, easing: 'ease-out' });
    }
  }
}

let featureCarousel = null;

function touchSlideCount(dx, width) {
  const distance = Math.abs(dx);
  if (distance < 18) return 0;
  return distance >= width / 2 ? 2 : 1;
}

function renderFeatureImages() {
  const link = document.querySelector('[data-feature-image-link]');
  const image = link?.querySelector('[data-feature-image]');
  if (!link || !image) return;
  if (featureCarousel?.link === link) {
    featureCarousel.refresh();
    return;
  }
  featureCarousel?.stop();
  const selected = document.querySelector('[data-gallery-id="top-selected"]');
  const ids = String(selected?.dataset.selectedWorks || '').split(',').filter(Boolean);
  const candidates = (ids.length ? ids.map((id) => publishedWorks.find((work) => String(work.id) === id)).filter(Boolean) : publishedWorks)
    .filter((work) => work.image || work.images?.[0]);
  const first = candidates.find((work) => String(work.id) === String(link.dataset.featureFirst || '12'));
  const pool = first ? [first, ...shuffle(candidates.filter(work => work !== first))] : shuffle(candidates);
  if (!pool.length) return;
  const detailLinks = [...document.querySelectorAll('[data-feature-detail-link]')];
  const progress = document.querySelector('[data-hero-time-fill]');
  let progressAnimation = null;
  const events = new AbortController();
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let index = 0;
  let held = false;
  let pointer = null;
  let suppressClick = false;
  let timer = 0;
  let busy = false;
  let moving = false;
  let stopped = false;
  let animations = [];
  let incoming = null;
  const ready = new Map();
  const loadedImages = new Map();
  let dragPreview = null;
  const cards = link.closest?.('.top-hero')?.querySelectorAll('[data-hero-category]') || [];
  const highlight = (work, transitioning = false) => {
    const category = heroCategory(work);
    cards.forEach(card => {
      const active = card.dataset.heroCategory === category;
      // Pulse once per slide, including consecutive works in the same category.
      if (transitioning && active && !reduced.matches) {
        card.animate?.([
          { offset: .32, backgroundColor: '#d1dee7', borderColor: '#778897' },
          { offset: .68, backgroundColor: '#f8fafb', borderColor: '#bfc9d0' },
          { backgroundColor: '#e8edf0', borderColor: '#89939d' }
        ], { duration: 850, easing: 'ease-in-out' });
      }
      card.classList.toggle('is-featured', active);
      if (active) card.setAttribute('aria-current', 'true');
      else card.removeAttribute('aria-current');
    });
  };
  // Classify the source, not the full-width slide used by swipe animations.
  const sizeHeroImage = (target, source) => {
    const tall = source.naturalWidth > 0 && source.naturalHeight >= 1.6 * source.naturalWidth;
    target.setAttribute('data-hero-format', tall ? 'tall' : 'standard');
  };
  const preload = (work) => {
    if (!ready.has(work.id)) ready.set(work.id, new Promise((resolve) => {
      const next = new Image();
      next.onload = async () => {
        try { await next.decode?.(); } catch (_) { /* A loaded image is still usable. */ }
        loadedImages.set(work.id, next);
        resolve(next);
      };
      next.onerror = () => resolve(null);
      next.src = getWorkListImagePath(work.image || work.images?.[0]);
    }));
    return ready.get(work.id);
  };
  const refresh = () => {
    const work = pool[index];
    image.alt = workText(work, 'title') || '';
    if (!moving) highlight(work);
    updateHeroInfo(work, image.alt, reduced.matches);
    const href = getWorkDetailPagePath(work, null, 'top-hero');
    [link, ...detailLinks].forEach((target) => {
      target.href = href;
      target.dataset.workId = String(work.id);
      target.dataset.workPage = href;
      target.dataset.workSource = 'top-hero';
      target.dataset.workDetailLink = 'true';
      target.onclick = () => rememberWorkListLocation(work.id, target);
    });
  };
  const interval = 4000;
  let remaining = interval;
  let deadline = 0;
  let touching = false;
  const pause = () => {
    if (timer) remaining = Math.max(0, deadline - performance.now());
    clearTimeout(timer);
    timer = 0;
    progressAnimation?.pause();
  };
  const resume = () => {
    if (timer || stopped || held || touching || busy || document.hidden || pool.length < 2) return;
    if (progressAnimation) progressAnimation.play();
    else if (progress && !reduced.matches && typeof progress.animate === 'function') {
      progressAnimation = progress.animate([
        { transform: 'scaleX(0)' }, { transform: 'scaleX(1)' },
      ], { duration: interval, easing: 'linear', fill: 'forwards' });
      progressAnimation.currentTime = interval - remaining;
    }
    deadline = performance.now() + remaining;
    timer = setTimeout(() => {
      timer = 0;
      progressAnimation?.finish();
      advance();
    }, remaining);
  };
  const schedule = () => {
    pause();
    progressAnimation?.cancel();
    progressAnimation = null;
    remaining = interval;
    resume();
  };
  const advance = async (direction = 1, manual = false) => {
    if (stopped || busy || (held && !manual) || document.hidden || pool.length < 2) return;
    busy = true;
    const nextIndex = (index + direction + pool.length) % pool.length;
    try {
      const loaded = await preload(pool[nextIndex]);
      if (!loaded || stopped || (held && !manual) || document.hidden) return;
      highlight(pool[nextIndex], true);
      if (!reduced.matches && typeof image.animate === 'function') {
        moving = true;
        incoming = loaded.cloneNode();
        sizeHeroImage(incoming, loaded);
        incoming.className = 'hero-swipe-incoming';
        incoming.alt = '';
        incoming.setAttribute('aria-hidden', 'true');
        link.append(incoming);
        const slideDirection = direction;
        const options = { duration: manual ? 120 : 450, easing: 'cubic-bezier(.22,.61,.36,1)', fill: 'both' };
        animations = [
          image.animate([{ transform: 'translateX(0)' }, { transform: `translateX(${-slideDirection * 100}%)` }], options),
          incoming.animate([{ transform: `translateX(${slideDirection * 100}%)` }, { transform: 'translateX(0)' }], options),
        ];
        // The bar is already full when the slide starts; the next cycle resets it.
        progressAnimation?.cancel();
        progressAnimation = null;
        await Promise.all(animations.map((animation) => animation.finished));
      }
      if (stopped) return;
      sizeHeroImage(image, loaded);
      image.src = loaded.src;
      index = nextIndex;
      refresh();
    } catch (_) {
      // A cancelled transition leaves the current work and its link intact.
      if (!stopped) highlight(pool[index]);
    } finally {
      incoming?.remove();
      incoming = null;
      animations.forEach((animation) => animation.cancel());
      animations = [];
      busy = false;
      moving = false;
      schedule();
    }
  };
  const clearDrag = () => {
    dragPreview?.element.remove();
    dragPreview = null;
    image.style.transform = '';
    link.classList.remove('is-hero-dragging');
  };
  const createPreview = (loaded, targetIndex, direction) => {
    const element = loaded.cloneNode();
    sizeHeroImage(element, loaded);
    element.alt = '';
    element.setAttribute('aria-hidden', 'true');
    element.className = 'hero-drag-preview';
    link.append(element);
    return { element, direction, targetIndex, loaded };
  };
  const paintDrag = () => {
    if (pointer?.axis !== 'x' || stopped || busy) return;
    const direction = pointer.dx < 0 ? 1 : -1;
    const targetIndex = (index + direction + pool.length) % pool.length;
    const loaded = loadedImages.get(pool[targetIndex].id);
    const offset = Math.max(-pointer.width, Math.min(pointer.width, pointer.dx));
    // Discard overshoot so reversing the mouse at an edge moves the slide immediately.
    if (pointer.mouse) {
      pointer.x += pointer.dx - offset;
      pointer.dx = offset;
    }
    pointer.offset = offset;
    if (dragPreview?.direction !== direction) {
      dragPreview?.element.remove();
      dragPreview = null;
    }
    if (!dragPreview && loaded) dragPreview = createPreview(loaded, targetIndex, direction);
    link.classList.add('is-hero-dragging');
    image.style.transform = `translate3d(${offset}px, 0, 0)`;
    if (dragPreview) dragPreview.element.style.transform = `translate3d(${offset + direction * pointer.width}px, 0, 0)`;
  };
  const finishDrag = async (gesture, steps) => {
    if (busy) { clearDrag(); schedule(); return; }
    busy = true;
    moving = true;
    const offset = gesture.offset || 0;
    const direction = offset < 0 ? 1 : -1;
    const slides = [image];
    if (dragPreview) slides.push(dragPreview.element);
    let destination = steps ? dragPreview : null;
    let second = null;
    try {
      // Slide all layers together so two steps never pause at the intermediate work.
      if (steps === 2 && destination && pool.length > 2) {
        const target = (index + 2 * direction + pool.length) % pool.length;
        const loaded = loadedImages.get(pool[target].id);
        if (loaded) {
          second = createPreview(loaded, target, direction);
          slides.push(second.element);
          destination = second;
        }
      }
      const end = destination ? -direction * gesture.width * (slides.length - 1) : 0;
      if (destination) highlight(pool[destination.targetIndex], true);
      if (!reduced.matches && typeof image.animate === 'function') {
        const duration = gesture.touch ? (second ? 340 : destination ? 250 : 120) : 120;
        const easing = gesture.touch ? 'cubic-bezier(.25,.1,.25,1)' : 'ease-out';
        animations = slides.map((element, position) => {
          const start = direction * gesture.width * position;
          return element.animate([
            { transform: `translate3d(${start + offset}px, 0, 0)` },
            { transform: `translate3d(${start + end}px, 0, 0)` },
          ], { duration, easing, fill: 'both' });
        });
        await Promise.all(animations.map(animation => animation.finished));
      }
      if (destination && !stopped) {
        sizeHeroImage(image, destination.loaded);
        image.src = destination.loaded.src;
        index = destination.targetIndex;
        refresh();
      }
    } catch (_) {
      // Cancellation keeps the currently committed image and link.
      if (!stopped) highlight(pool[index]);
    } finally {
      second?.element.remove();
      clearDrag();
      animations.forEach((animation) => animation.cancel());
      animations = [];
      busy = false;
      moving = false;
      if (destination) schedule();
      else resume();
    }
  };
  const on = (target, type, handler, options = {}) => target?.addEventListener(type, handler, { ...options, signal: events.signal });
  [link, ...detailLinks].forEach((target) => {
    on(target, 'click', (event) => {
      if (moving || (target === link && suppressClick)) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    }, { capture: true });
  });
  on(link, 'dragstart', (event) => event.preventDefault());
  on(link, 'pointerdown', (event) => {
    if (pointer || event.isPrimary === false || (event.pointerType === 'mouse' && event.button !== 0)) return;
    if (event.pointerType === 'mouse') event.preventDefault();
    held = true;
    suppressClick = false;
    pause();
    animations.forEach((animation) => animation.finish());
    pointer = {
      id: event.pointerId, x: event.clientX, y: event.clientY,
      mouse: event.pointerType === 'mouse', touch: event.pointerType === 'touch',
      dx: 0, offset: 0, axis: null, width: Math.max(1, link.getBoundingClientRect().width),
    };
    link.setPointerCapture?.(event.pointerId);
    link.classList.add('is-hero-held');
  });
  on(link, 'pointermove', (event) => {
    if (!pointer || event.pointerId !== pointer.id) return;
    if (pointer.mouse && event.buttons === 0) return release(event, true);
    pointer.dx = event.clientX - pointer.x;
    // Decide once: vertical drift late in a swipe must not undo the slide.
    if (!pointer.axis) {
      const x = Math.abs(pointer.dx);
      const y = Math.abs(event.clientY - pointer.y);
      if (Math.max(x, y) < 6) return;
      pointer.axis = x > y ? 'x' : 'y';
      suppressClick = true;
    }
    if (pointer.axis === 'x') {
      if (event.cancelable) event.preventDefault();
      paintDrag();
    }
  });
  on(link, 'touchmove', (event) => {
    if (pointer?.axis === 'x' && event.touches.length === 1 && event.cancelable) event.preventDefault();
  }, { passive: false });
  const release = (event, cancelled = false) => {
    if (!pointer || event.pointerId !== pointer.id) return;
    const gesture = pointer;
    if (!cancelled && gesture.axis === 'x' && Number.isFinite(event.clientX)) {
      gesture.dx = event.clientX - gesture.x;
      paintDrag();
    }
    pointer = null;
    held = false;
    link.classList.remove('is-hero-held');
    if (link.hasPointerCapture?.(event.pointerId)) link.releasePointerCapture(event.pointerId);
    if (gesture.axis === 'x') {
      const steps = event.pointerType === 'touch'
        ? touchSlideCount(gesture.dx, gesture.width)
        : Number(Math.abs(gesture.dx) >= Math.min(40, gesture.width * 0.12));
      finishDrag(gesture, cancelled ? 0 : steps);
    } else {
      clearDrag();
      resume();
    }
  };
  // Native vertical scrolling cancels pointer events before the finger lifts.
  on(link, 'touchstart', () => {
    touching = true;
    pause();
  }, { passive: true });
  const endTouch = event => {
    if (event.targetTouches.length) return;
    touching = false;
    resume();
  };
  on(link, 'touchend', endTouch, { passive: true });
  on(link, 'touchcancel', endTouch, { passive: true });
  on(link, 'pointerup', (event) => release(event));
  on(link, 'pointercancel', (event) => release(event, true));
  on(link, 'lostpointercapture', (event) => release(event, true));
  on(window, 'blur', () => {
    touching = false;
    if (pointer) release({ pointerId: pointer.id }, true);
    resume();
  });
  on(document, 'visibilitychange', () => {
    if (document.hidden) {
      touching = false;
      pause();
      if (pointer) release({ pointerId: pointer.id }, true);
    } else resume();
  });
  on(link, 'keydown', (event) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    advance(event.key === 'ArrowLeft' ? -1 : 1, true);
  });
  link.classList.add('hero-swipe-stage');
  const syncHeroFormat = () => sizeHeroImage(image, image);
  on(image, 'load', syncHeroFormat);
  if (image.naturalWidth) syncHeroFormat();
  refresh();
  preload(pool[0]).then((loaded) => {
    if (loaded && !stopped && index === 0 && !moving && pointer?.axis !== 'x') image.src = loaded.src;
  });
  pool.slice(1).forEach(preload);
  schedule();
  featureCarousel = { link, refresh, stop() {
    stopped = true;
    clearTimeout(timer);
    progressAnimation?.cancel();
    events.abort();
    animations.forEach((animation) => animation.cancel());
    incoming?.remove();
    clearDrag();
  } };
}

function alignPortfolioRows() {
  document.querySelectorAll('.gallery-grid[data-gallery]:not([data-gallery-id="top-selected"])').forEach((gallery) => {
    gallery._stopPortfolioAlignment?.();
    let frame = 0;
    let previousWidth = -1;
    const properties = ['--portfolio-image-height', '--portfolio-title-height', '--portfolio-size-height'];
    const align = () => {
      const cards = [...gallery.querySelectorAll('.work')].filter((card) => card.querySelector('.portfolio-caption'));
      cards.forEach((card) => properties.forEach((property) => card.style.removeProperty(property)));
      const rows = new Map();
      cards.forEach((card) => {
        const top = Math.round(card.getBoundingClientRect().top);
        if (!rows.has(top)) rows.set(top, []);
        rows.get(top).push(card);
      });
      rows.forEach((row) => {
        const selectors = ['.work-image-link', '.caption-heading', '.portfolio-size'];
        const heights = selectors.map((selector) => Math.max(...row.map((card) => card.querySelector(selector)?.getBoundingClientRect().height || 0)));
        row.forEach((card) => properties.forEach((property, index) => card.style.setProperty(property, `${Math.ceil(heights[index])}px`)));
      });
    };
    const schedule = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(align); };
    const observer = new ResizeObserver(([entry]) => {
      if (entry.contentRect.width === previousWidth) return;
      previousWidth = entry.contentRect.width;
      schedule();
    });
    observer.observe(gallery);
    gallery.addEventListener('load', schedule, true);
    document.fonts?.ready.then(() => { if (gallery.isConnected) schedule(); });
    schedule();
    gallery._stopPortfolioAlignment = () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      gallery.removeEventListener('load', schedule, true);
    };
  });
}

function renderGallery() {
  const galleries = document.querySelectorAll("[data-gallery]");
  if (!galleries.length) return;
  const isFourPanelManga = (work) => {
    const sub = String(work.subcategory ?? "");
    if (sub) return /4koma|four|四コマ|4コマ/i.test(sub);
    const text = `${work.title ?? ""} ${work.technique ?? ""} ${work.caption ?? ""}`;
    return /4コマ|四コマ|４コマ|四齣/i.test(text);
  };
  galleries.forEach((gallery) => {
    if (gallery.dataset.galleryId !== "top-selected") {
      gallery.dataset.galleryLayout = "compact";
    }
    const category = gallery.dataset.gallery;
    const galleryId = gallery.dataset.galleryId || category;
    let list = [];

    if (category === "all") {
      list = publishedWorks;
    } else if (category === "hanga-wood") {
      list = publishedWorks.filter((work) => work.category === "hanga" && !isCopperTechnique(work.technique));
    } else if (category === "hanga-copper") {
      list = publishedWorks.filter((work) => work.category === "hanga" && isCopperTechnique(work.technique));
    } else if (category === "manga-4koma") {
      list = publishedWorks.filter((work) => work.category === "manga" && isFourPanelManga(work));
    } else if (category === "manga-story") {
      list = publishedWorks.filter((work) => work.category === "manga" && !isFourPanelManga(work));
    } else if (category === "digital-illustration") {
      list = publishedWorks.filter((work) => work.category === "digital" && work.subcategory !== "mini-chara");
    } else if (category === "digital-mini-chara") {
      list = publishedWorks.filter((work) => work.category === "digital" && work.subcategory === "mini-chara");
    } else {
      list = publishedWorks.filter((work) => work.category === category);
    }

    const selectedIds = String(gallery.dataset.selectedWorks || "")
      .split(",")
      .map((id) => id.trim())
      .filter(Boolean);
    if (selectedIds.length) {
      const byId = new Map(list.map((work) => [String(work.id), work]));
      list = selectedIds.map((id) => byId.get(id)).filter(Boolean);
    }

    syncGalleryAvailability(gallery, galleryId, list.length > 0);
    if (!list.length) {
      gallery.innerHTML = "";
      galleryState.delete(galleryId);
      return;
    }

    const limit = Number.parseInt(gallery.dataset.limit || "", 10);
    const prev = galleryState.get(galleryId);
    const sortMode = selectedIds.length ? "selected" : getGallerySortMode(gallery, galleryId, prev);
    const arranged = selectedIds.length ? list : sortWorks(list, sortMode, category);
    const defaultCount = Number.isFinite(limit) && limit > 0 ? limit : arranged.length;
    const isLoadMore = gallery.dataset.loadMore === "true";
    const pageSize = Number.parseInt(gallery.dataset.pageSize || "", 10) || 15;
    const returnState = getReturnStateForGallery(galleryId);
    const stableList = isLoadMore && prev?.sortMode === sortMode && prev?.arranged?.length === arranged.length ? prev.arranged : arranged;
    let shownCount = isLoadMore
      ? Math.min(prev?.shownCount || defaultCount, stableList.length)
      : defaultCount;
    const totalPages = Math.max(1, Math.ceil(stableList.length / pageSize));
    let currentPage = isLoadMore
      ? 1
      : Math.min(Math.max(prev?.currentPage || 1, 1), totalPages);

    if (!prev && returnState) {
      if (isLoadMore && Number.isFinite(Number(returnState.shownCount))) {
        shownCount = Math.min(Math.max(Number(returnState.shownCount), defaultCount), stableList.length);
      } else if (Number.isFinite(Number(returnState.currentPage))) {
        currentPage = Math.min(Math.max(Number(returnState.currentPage), 1), totalPages);
      }
    }

    // If this page was opened from Selected Works, prioritize showing that work.
    if (pendingOpenWorkId) {
      const targetIndex = stableList.findIndex((work) => String(work.id) === pendingOpenWorkId);
      if (targetIndex >= 0) {
        if (isLoadMore) {
          shownCount = Math.max(shownCount, targetIndex + 1);
        } else {
          currentPage = Math.floor(targetIndex / pageSize) + 1;
        }
      }
    }
    const outputList = isLoadMore
      ? stableList.slice(0, shownCount)
      : stableList.slice((currentPage - 1) * pageSize, currentPage * pageSize);
    const compactRatio = outputList.reduce((minRatio, work) => {
      const ratio = getWorkRatio(work);
      return Number.isFinite(ratio) && ratio > 0 ? Math.min(minRatio, ratio) : minRatio;
    }, Infinity);
    if (galleryId !== "top-selected" && Number.isFinite(compactRatio) && compactRatio > 0) {
      gallery.style.setProperty("--compact-card-ratio", String(compactRatio));
    }
    const prevClicks = prev?.clicks || 0;
    galleryState.set(galleryId, {
      arranged: stableList,
      shownCount,
      step: defaultCount,
      clicks: prevClicks,
      pageSize,
      currentPage,
      totalPages,
      sortMode,
      revealFromIndex: prev?.revealFromIndex ?? null,
    });

    if (galleryId === "top-selected") {
      gallery.classList.add("top-selected-row");
      gallery.innerHTML = outputList.map((work) => {
        const firstImage = getWorkListImagePath(work.images?.[0] || work.image);
        const title = workText(work, "title");
        const orderedIds = stableList.map((item) => String(item?.id ?? "")).filter(Boolean);
        const detailPath = getWorkDetailPagePath(work, orderedIds, "top-selected");
        return `
      <article class="top-selected-item" data-work-id="${escapeHtml(work.id)}">
        <a class="top-selected-link js-work-link" href="${escapeHtml(detailPath)}" data-work-id="${escapeHtml(work.id)}" data-work-page="${escapeHtml(detailPath)}" data-work-source="top-selected" data-work-detail-link="true">
          <span class="top-selected-image-wrap">
            ${getResponsiveListImageMarkup(firstImage, title, ' loading="lazy"')}
          </span>
          <span class="top-selected-title">${escapeHtml(title)}</span>
        </a>
      </article>
    `;
      }).join("");
      try {
        sessionStorage.setItem(
          "top-selected-work-ids",
          JSON.stringify(stableList.map((work) => String(work?.id ?? "")).filter(Boolean))
        );
      } catch (_) {
        // ignore storage failures
      }
      const currentState = galleryState.get(galleryId);
      if (currentState && Number.isFinite(currentState.revealFromIndex)) {
        const target = gallery.querySelector(`.top-selected-item:nth-child(${currentState.revealFromIndex + 1})`);
        if (target) {
          target.scrollIntoView({ behavior: "smooth", inline: "start", block: "nearest" });
        }
        currentState.revealFromIndex = null;
        galleryState.set(galleryId, currentState);
      }
      removePaginationControls(gallery, galleryId);
      return;
    }

    const orderedIds = stableList.map((item) => String(item?.id ?? "")).filter(Boolean);
    if (category === "manga-4koma") {
      gallery.classList.add("gallery-grid-sectioned");
      gallery.innerHTML = groupMangaWorks(outputList).map((group) => `
        <div class="gallery-group-heading">
          <h2>${escapeHtml(getMangaGroupLabel(group.key))}</h2>
        </div>
        ${group.works.map((work) => renderGalleryWorkCard(work, orderedIds, sortMode === "year")).join("")}
      `).join("");
    } else {
      gallery.classList.remove("gallery-grid-sectioned");
      gallery.innerHTML = outputList.map((work) => renderGalleryWorkCard(work, orderedIds, sortMode === "year")).join("");
    }

    gallery.dispatchEvent(new Event('gallery-rendered'));
    if (!isLoadMore && (stableList.length > pageSize || getNextGalleryCategory(galleryId))) {
      renderPaginationControls(gallery, galleryId, currentPage, totalPages);
    } else {
      removePaginationControls(gallery, galleryId);
    }
  });

  applyImageOrientationClasses();
  alignPortfolioRows();
  attachCaptionToggles();
  attachGalleryViewer();
  attachWorkDetailLinkMemory();
  attachLoadMoreHandlers();
  attachPaginationHandlers();
  attachGalleryLayoutControls();
  attachGallerySortControls();
  autoOpenWorkFromQuery();
}

function autoOpenWorkFromQuery() {
  if (!pendingOpenEnabled || !pendingOpenWorkId) return;
  const link = document.querySelector(`.js-work-link[data-work-id="${CSS.escape(pendingOpenWorkId)}"]`);
  if (!link) return;
  const card = link.closest(".work, .top-selected-item");
  if (card) {
    card.scrollIntoView({ block: "center", behavior: "auto" });
  }
  pendingOpenEnabled = false;
  pendingOpenWorkId = null;
  link.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
}

function removePaginationControls(gallery, galleryId) {
  const existing = document.querySelector(`.gallery-pagination[data-pagination-for="${galleryId}"]`);
  if (existing) existing.remove();
}

function getNextGalleryCategory(galleryId) {
  const pairs = {
    'hanga-wood': ['hanga-copper.html', 'nav_copper', '銅版画'],
    'hanga-copper': ['digital-illustration.html', 'nav_digital_illustration', 'イラスト'],
    'digital-illustration': ['digital-mini-chara.html', 'nav_digital_mini_chara', 'ミニキャラ'],
    'digital-mini-chara': ['manga-4koma.html', 'nav_manga_4koma', '四コマ'],
    'manga-4koma': ['manga-story.html', 'nav_manga_story', 'ストーリー'],
    'manga-story': ['hanga-wood.html', 'nav_wood', '木版画'],
  };
  return pairs[galleryId] || null;
}

function renderPaginationControls(gallery, galleryId, currentPage, totalPages) {
  removePaginationControls(gallery, galleryId);
  const nav = document.createElement("nav");
  nav.className = "gallery-pagination";
  nav.dataset.paginationFor = galleryId;
  nav.setAttribute("aria-label", "pagination");
  nav.innerHTML = Array.from({ length: totalPages }, (_, i) => {
    const page = i + 1;
    const isActive = page === currentPage;
    return `<button class="page-dot${isActive ? " is-active" : ""}" type="button" data-page-for="${escapeHtml(galleryId)}" data-page="${page}">${page}</button>`;
  }).join("");
  const nextCategory = currentPage === totalPages ? getNextGalleryCategory(galleryId) : null;
  if (nextCategory) {
    const [page, key, fallback] = nextCategory;
    const destination = uiT(key, fallback);
    const label = `${uiT('pagination_next_category', '次のカテゴリー：')}${destination}`;
    nav.innerHTML += `<a class="page-dot gallery-next-category" href="${escapeHtml(appendPageVersion(page))}" aria-label="${escapeHtml(label)}" title="${escapeHtml(label)}"><span class="artwork-inquiry-arrow" aria-hidden="true">&gt;</span></a>`;
  }
  gallery.insertAdjacentElement("afterend", nav);
}

function attachPaginationHandlers() {
  const pagers = document.querySelectorAll(".gallery-pagination");
  pagers.forEach((pager) => {
    if (pager.dataset.bound === "true") return;
    pager.dataset.bound = "true";
    pager.addEventListener("click", (event) => {
      const button = event.target.closest("button[data-page-for][data-page]");
      if (!button) return;
      const galleryId = button.dataset.pageFor;
      const page = Number.parseInt(button.dataset.page || "", 10);
      if (!galleryId || !Number.isFinite(page) || page < 1) return;
      const state = galleryState.get(galleryId);
      if (!state) return;
      state.currentPage = Math.min(page, state.totalPages || page);
      galleryState.set(galleryId, state);
      renderGallery();
      const targetGallery = document.querySelector(
        `[data-gallery-id="${CSS.escape(galleryId)}"], [data-gallery="${CSS.escape(galleryId)}"]`
      );
      if (targetGallery) {
        targetGallery.scrollIntoView({ block: "start", behavior: "auto" });
      }
    });
  });
}

function attachGallerySortControls() {
  const controls = document.querySelectorAll("[data-gallery-sort-for]");
  const closeTimers = new WeakMap();
  const finishClose = (control, immediate = false) => {
    const button = control.querySelector("[data-gallery-sort-toggle]");
    const menu = control.querySelector("[data-gallery-sort-menu]");
    if (!button || !menu) return;
    const isOpen = control.dataset.sortOpen === "true";
    const isClosing = control.dataset.sortClosing === "true";
    if (!isOpen && !isClosing) return;
    const timer = closeTimers.get(control);
    if (timer) {
      window.clearTimeout(timer);
      closeTimers.delete(control);
    }
    control.dataset.sortOpen = "false";
    control.dataset.sortClosing = immediate ? "false" : "true";
    button.setAttribute("aria-expanded", "false");
    if (immediate) {
      control.dataset.sortClosing = "false";
      menu.hidden = true;
      return;
    }
    if (menu.hidden) {
      control.dataset.sortClosing = "false";
      return;
    }
    const closeTimer = window.setTimeout(() => {
      menu.hidden = true;
      control.dataset.sortClosing = "false";
      closeTimers.delete(control);
    }, 180);
    closeTimers.set(control, closeTimer);
  };
  const closeAll = (except = null) => {
    controls.forEach((control) => {
      if (except && control === except) return;
      finishClose(control);
    });
  };

  controls.forEach((control) => {
    const galleryId = control.dataset.gallerySortFor || "";
    const state = galleryState.get(galleryId);
    const activeSort = state?.sortMode || "year";
    const button = control.querySelector("[data-gallery-sort-toggle]");
    const menu = control.querySelector("[data-gallery-sort-menu]");
    const current = control.querySelector("[data-gallery-sort-current]");
    if (!button || !menu || !current) return;

    current.textContent = getGallerySortLabel(activeSort);
    const label = `${uiT("label_gallery_sort", "表示順")} ${getGallerySortLabel(activeSort)}`;
    button.setAttribute("aria-label", label);
    button.setAttribute("title", label);
    menu.querySelectorAll("[data-gallery-sort-option]").forEach((option) => {
      const optionMode = option.dataset.gallerySortOption || "";
      const isActive = optionMode === activeSort;
      option.classList.toggle("is-active", isActive);
      option.setAttribute("aria-pressed", isActive ? "true" : "false");
    });

    if (button.dataset.bound !== "true") {
      button.dataset.bound = "true";
      button.addEventListener("click", (event) => {
        event.stopPropagation();
        const isOpen = control.dataset.sortOpen === "true";
        if (isOpen) {
          finishClose(control);
          return;
        }
        closeAll(control);
        control.dataset.sortOpen = "true";
        control.dataset.sortClosing = "false";
        button.setAttribute("aria-expanded", "true");
        const timer = closeTimers.get(control);
        if (timer) {
          window.clearTimeout(timer);
          closeTimers.delete(control);
        }
        menu.hidden = false;
      });
    }

    if (menu.dataset.bound !== "true") {
      menu.dataset.bound = "true";
      menu.addEventListener("click", (event) => {
        const option = event.target.closest("[data-gallery-sort-option]");
        if (!option) return;
        const sortMode = option.dataset.gallerySortOption || "year";
        const latest = galleryState.get(galleryId) || {};
        if ((latest.sortMode || "year") === sortMode) {
          closeAll();
          return;
        }
        const scrollY = window.scrollY || 0;
        galleryState.set(galleryId, {
          ...latest,
          sortMode,
          currentPage: 1,
          revealFromIndex: null,
        });
        closeAll();
        renderGallery();
        window.requestAnimationFrame(() => {
          window.scrollTo({ top: scrollY, behavior: "auto" });
        });
      });
    }
  });

  if (document.body.dataset.gallerySortBound !== "true") {
    document.body.dataset.gallerySortBound = "true";
    document.addEventListener("click", (event) => {
      if (event.target.closest("[data-gallery-sort-for]")) return;
      closeAll();
    });
    document.addEventListener("keydown", (event) => {
      if (event.key !== "Escape") return;
      controls.forEach((control) => finishClose(control, true));
    });
  }
}

function attachGalleryLayoutControls() {
  const main = document.querySelector("main");
  if (!main) return;
  const galleries = Array.from(main.querySelectorAll(".gallery-grid[data-gallery]"));
  if (!galleries.length) return;
  galleries.forEach((gallery) => {
    if (gallery.dataset.galleryId === "top-selected") return;
    gallery.dataset.galleryLayout = "compact";
  });
}

function applyImageOrientationClasses() {
  const images = document.querySelectorAll(".work img");
  images.forEach((img) => {
    const setClass = () => {
      const work = img.closest(".work");
      if (!work) return;
      const naturalWidth = Number(img.naturalWidth) || 0;
      const naturalHeight = Number(img.naturalHeight) || 0;
      if (naturalWidth > 0 && naturalHeight > 0) {
        const imageRatio = naturalWidth / naturalHeight;
        const frameRatio = Math.min(2, Math.max(0.62, imageRatio));
        work.style.setProperty("--work-image-ratio", String(imageRatio));
        work.style.setProperty("--work-frame-ratio", String(frameRatio));
        work.classList.toggle("is-extreme-portrait", imageRatio < 0.42);
        work.classList.toggle("is-extreme-landscape", imageRatio > 2.4);
        work.classList.toggle("is-wide-landscape", imageRatio > 1.2);
      }
      work.classList.remove("is-portrait", "is-landscape");
      if (img.naturalHeight > img.naturalWidth) {
        work.classList.add("is-portrait");
      } else {
        work.classList.add("is-landscape");
      }
    };

    if (img.complete) {
      setClass();
    } else {
      img.addEventListener("load", setClass, { once: true });
    }
  });
}

function attachWorkDetailLinkMemory() {
  const links = document.querySelectorAll('[data-work-detail-link="true"][data-work-id]');
  links.forEach((link) => {
    if (link.dataset.returnBound === "true") return;
    link.dataset.returnBound = "true";
    link.addEventListener("click", () => {
      rememberWorkListLocation(link.dataset.workId || "", link);
    });
  });
}

function attachGalleryViewer() {
  const workList = typeof works !== "undefined" && Array.isArray(works) ? publishedWorks : [];
  const map = new Map();
  workList.forEach((work) => {
    const rawId = String(work.id ?? "");
    if (!rawId) return;
    map.set(rawId, work);
    const numericId = String(Number(rawId));
    if (numericId !== "NaN") map.set(numericId, work);
    map.set(rawId.padStart(2, "0"), work);
  });
  const links = Array.from(document.querySelectorAll('.js-work-link[data-work-id]:not([data-work-detail-link="true"])'));
  const detailSources = Array.from(document.querySelectorAll(".js-detail-viewer-source[data-work-id]"));
  const sources = [...links, ...detailSources];
  if (!sources.length) return;

  let viewer = document.querySelector(".image-viewer");
  if (viewer?.__openWork) {
    sources.forEach((link) => {
      if (link.dataset.viewerBound === "true") return;
      link.dataset.viewerBound = "true";
      link.addEventListener("click", (event) => {
        event.preventDefault();
        const work = map.get(link.dataset.workId);
        if (!work) return;
        viewer.__openWork(work, link);
      });
    });
    return;
  }
  const isNewViewer = !viewer;
  if (!viewer) {
    viewer = document.createElement("div");
    viewer.className = "image-viewer";
    viewer.innerHTML = `
      <button class="viewer-close" type="button" aria-label="close">×</button>
      <button class="viewer-detail" type="button" hidden>${uiT("viewer_detail", "詳細を見る")}</button>
      <button class="viewer-prev" type="button" aria-label="previous">‹</button>
      <img class="viewer-image" alt="">
      <div class="viewer-loading" role="status" aria-live="polite">${uiT("loading_updating", "読み込み中")}</div>
      <button class="viewer-next" type="button" aria-label="next">›</button>
      <div class="viewer-meta"></div>
    `;
    document.body.appendChild(viewer);
  }

  const image = viewer.querySelector(".viewer-image");
  const meta = viewer.querySelector(".viewer-meta");
  const loading = viewer.querySelector(".viewer-loading");
  const detailBtn = viewer.querySelector(".viewer-detail");
  let loadingTimer = null;
  let loadingRequestId = 0;
  const closeBtn = viewer.querySelector(".viewer-close");
  const prevBtn = viewer.querySelector(".viewer-prev");
  const nextBtn = viewer.querySelector(".viewer-next");
  let currentImages = [];
  let currentTitle = "";
  let index = 0;
  let isZoomed = false;
  let zoomScale = 1;
  let panX = 0;
  let panY = 0;
  let isPanning = false;
  let pointerDown = false;
  let mouseZoomPointerId = null;
  let hasMoved = false;
  let dragStartX = 0;
  let dragStartY = 0;
  let panStartX = 0;
  let panStartY = 0;
  let lastMouseX = 0;
  let lastMouseY = 0;
  let swipePointerId = null;
  let swipeStartX = 0;
  let swipeStartY = 0;
  let swipeMoved = false;
  let lastPointerType = "";
  let lastTapTime = 0;
  let lastTapX = 0;
  let lastTapY = 0;
  const touchPointers = new Map();
  let isPinching = false;
  let pinchLastDistance = 0;
  let pinchLastCenterX = 0;
  let pinchLastCenterY = 0;
  let currentWorkId = "";
  let currentWorkPage = "";
  const savedViewerState = viewer.__viewerState;
  if (savedViewerState && Array.isArray(savedViewerState.currentImages)) {
    currentImages = savedViewerState.currentImages;
    currentTitle = savedViewerState.currentTitle || "";
    index = Number.isFinite(savedViewerState.index) ? savedViewerState.index : 0;
  }

  const applyImageTransform = () => {
    image.style.transform = `translate(${panX}px, ${panY}px) scale(${zoomScale})`;
  };

  const clampZoomScale = (scale) => Math.min(5, Math.max(1, scale));

  const syncZoomState = () => {
    image.classList.toggle("is-zoomed", isZoomed);
    image.classList.toggle("is-panning", isPanning && isZoomed);
    if (closeBtn) closeBtn.hidden = isZoomed;
    applyImageTransform();
  };

  const setZoom = (zoomed, scale = 2.5) => {
    zoomScale = zoomed ? clampZoomScale(scale) : 1;
    isZoomed = zoomScale > 1.01;
    if (!isZoomed) {
      panX = 0;
      panY = 0;
      isPanning = false;
      isPinching = false;
      image.classList.remove("is-pinching");
    }
    syncZoomState();
  };

  const zoomAroundPoint = (nextScale, clientX, clientY, targetX = clientX, targetY = clientY) => {
    const clampedScale = clampZoomScale(nextScale);
    if (clampedScale <= 1.01) {
      zoomScale = 1;
      panX = 0;
      panY = 0;
      isZoomed = false;
      isPanning = false;
      syncZoomState();
      return;
    }
    const rect = image.getBoundingClientRect();
    const baseCenterX = (rect.left + rect.right) / 2 - panX;
    const baseCenterY = (rect.top + rect.bottom) / 2 - panY;
    const anchorX = (clientX - baseCenterX - panX) / zoomScale;
    const anchorY = (clientY - baseCenterY - panY) / zoomScale;
    zoomScale = clampedScale;
    panX = targetX - baseCenterX - anchorX * zoomScale;
    panY = targetY - baseCenterY - anchorY * zoomScale;
    isZoomed = true;
    syncZoomState();
  };

  const isPointInsideViewerImage = (clientX, clientY) => {
    const rect = image.getBoundingClientRect();
    return clientX >= rect.left && clientX <= rect.right && clientY >= rect.top && clientY <= rect.bottom;
  };

  const handleViewerWheel = (event) => {
    if (!viewer.classList.contains("is-open")) return;
    const clientX = Number.isFinite(event.clientX) && event.clientX !== 0 ? event.clientX : lastMouseX;
    const clientY = Number.isFinite(event.clientY) && event.clientY !== 0 ? event.clientY : lastMouseY;
    if (!isPointInsideViewerImage(clientX, clientY)) return;
    event.preventDefault();
    event.stopPropagation();
    hasMoved = true;
    const factor = Math.exp(-event.deltaY * 0.002);
    zoomAroundPoint(zoomScale * factor, clientX, clientY);
  };

  const trackTouchPointer = (event) => {
    if (event.pointerType !== "touch") return false;
    touchPointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (touchPointers.size === 2) {
      const points = Array.from(touchPointers.values());
      pinchLastDistance = Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y);
      pinchLastCenterX = (points[0].x + points[1].x) / 2;
      pinchLastCenterY = (points[0].y + points[1].y) / 2;
      isPinching = pinchLastDistance > 0;
      image.classList.toggle("is-pinching", isPinching);
      pointerDown = false;
      isPanning = false;
      image.classList.remove("is-panning");
      return true;
    }
    return isPinching;
  };

  const releaseTouchPointer = (event) => {
    if (event.pointerType !== "touch") return false;
    touchPointers.delete(event.pointerId);
    if (isPinching && touchPointers.size < 2) {
      isPinching = false;
      pinchLastDistance = 0;
      pinchLastCenterX = 0;
      pinchLastCenterY = 0;
      image.classList.remove("is-pinching");
      if (zoomScale <= 1.01) setZoom(false);
      return true;
    }
    return false;
  };

  const resetPointerState = () => {
    lastTapTime = 0;
    touchPointers.clear();
    isPinching = false;
    pinchLastDistance = 0;
    pinchLastCenterX = 0;
    pinchLastCenterY = 0;
    pointerDown = false;
    mouseZoomPointerId = null;
    isPanning = false;
    hasMoved = false;
    swipePointerId = null;
    swipeMoved = false;
    image.classList.remove("is-pinching", "is-panning");
  };

  const releaseMousePointer = () => {
    if (!pointerDown && !isPanning) return;
    pointerDown = false;
    mouseZoomPointerId = null;
    isPanning = false;
    image.classList.remove("is-panning");
  };

  const hideLoading = (requestId = null) => {
    if (requestId !== null && requestId !== loadingRequestId) return;
    if (loadingTimer) window.clearTimeout(loadingTimer);
    loadingTimer = null;
    if (loading) loading.classList.remove("is-visible", "is-error");
  };

  const draw = () => {
    if (!currentImages.length) return;
    resetPointerState();
    setZoom(false);
    const requestId = ++loadingRequestId;
    const nextSrc = currentImages[index];
    const expectedSrc = new URL(nextSrc, document.baseURI).href;
    if (loading) {
      loading.textContent = uiT("loading_updating", "読み込み中");
      loading.classList.remove("is-visible", "is-error");
    }
    if (loadingTimer) window.clearTimeout(loadingTimer);
    loadingTimer = window.setTimeout(() => {
      if (requestId === loadingRequestId && loading) loading.classList.add("is-visible");
    }, 1000);
    image.onload = () => {
      if ((image.currentSrc || image.src) !== expectedSrc) return;
      hideLoading(requestId);
    };
    image.onerror = () => {
      if (requestId !== loadingRequestId || (image.currentSrc || image.src) !== expectedSrc) return;
      if (loadingTimer) window.clearTimeout(loadingTimer);
      loadingTimer = null;
      if (loading) loading.classList.add("is-visible", "is-error");
      if (loading) loading.textContent = uiT("loading_failed", "読み込み失敗");
    };
    image.src = nextSrc;
    image.alt = currentTitle;
    window.queueMicrotask(() => {
      if (requestId === loadingRequestId && image.complete && image.naturalWidth > 0) {
        hideLoading(requestId);
      }
    });
    meta.textContent = `${currentTitle}  ${index + 1}/${currentImages.length}`;
    viewer.__viewerState = { currentImages: [...currentImages], currentTitle, index };
  };
  const open = () => {
    setZoom(false);
    viewer.classList.add("is-open");
    document.body.classList.add("viewer-open");
    document.body.style.overflow = "hidden";
    draw();
  };
  const close = () => {
    loadingRequestId += 1;
    hideLoading();
    resetPointerState();
    setZoom(false);
    viewer.classList.remove("is-open");
    document.body.classList.remove("viewer-open");
    document.body.style.overflow = "";
    if (currentWorkId) {
      const activeLink = document.querySelector(`.js-work-link[data-work-id="${CSS.escape(currentWorkId)}"]`);
      const card = activeLink?.closest(".work, .top-selected-item");
      if (card) {
        card.scrollIntoView({ block: "center", behavior: "smooth" });
      }
    }
  };
  const next = () => {
    if (!currentImages.length) return;
    index = (index + 1) % currentImages.length;
    draw();
  };
  const prev = () => {
    if (!currentImages.length) return;
    index = (index - 1 + currentImages.length) % currentImages.length;
    draw();
  };

  const openWork = (work, link) => {
    currentWorkId = String(work.id ?? "");
    currentWorkPage = link.dataset.workPage || getVersionedWorkPagePath(work);
    currentImages = work.images?.length ? work.images : [work.image];
    currentTitle = workText(work, "title") || "";
    index = Math.min(Math.max(Number(link.dataset.workIndex) || 0, 0), currentImages.length - 1);
    viewer.classList.toggle("is-mini-chara", work.subcategory === "mini-chara");
    const layout = link.closest(".gallery-grid[data-gallery]")?.dataset.galleryLayout || "";
    if (detailBtn) {
      const workSource = link.dataset.workSource || "";
      const isTopContext = workSource === "top-selected" || workSource === "top-hero";
      detailBtn.hidden = layout !== "compact" && !isTopContext;
      detailBtn.textContent = uiT("viewer_detail", "詳細を見る");
    }
    viewer.__viewerState = { currentImages: [...currentImages], currentTitle, index };
    open();
  };
  viewer.__openWork = openWork;

  sources.forEach((link) => {
    if (link.dataset.viewerBound === "true") return;
    link.dataset.viewerBound = "true";
    link.addEventListener("click", (event) => {
      event.preventDefault();
      const work = map.get(link.dataset.workId);
      if (!work) return;
      openWork(work, link);
    });
  });

  if (detailBtn) {
    detailBtn.addEventListener("click", () => {
      if (!currentWorkId || !currentWorkPage) return;
      window.location.href = currentWorkPage;
    });
  }

  const toggleViewerZoom = (event) => {
    if (isZoomed) setZoom(false);
    else zoomAroundPoint(1.5, event.clientX, event.clientY);
  };
  image.addEventListener("dblclick", (event) => {
    event.preventDefault();
    event.stopPropagation();
    // Touch double taps are handled on pointerup, before any synthetic dblclick.
    if (lastPointerType !== "touch") toggleViewerZoom(event);
  });
  image.addEventListener("click", (event) => {
    if (hasMoved) {
      hasMoved = false;
    }
    event.preventDefault();
    event.stopPropagation();
  });
  image.addEventListener("pointerdown", (event) => {
    if (event.pointerType === "mouse") {
      if (event.button !== 0) return;
      mouseZoomPointerId = event.pointerId;
      pointerDown = true;
      hasMoved = false;
      isPanning = false;
      dragStartX = event.clientX;
      dragStartY = event.clientY;
      lastMouseX = event.clientX;
      lastMouseY = event.clientY;
      panStartX = panX;
      panStartY = panY;
      image.setPointerCapture(event.pointerId);
      if (isZoomed) {
        event.preventDefault();
        event.stopPropagation();
      }
      return;
    }
    if (event.pointerType === "touch" && touchPointers.size >= 1) return;
    if (!isZoomed || isPinching) return;
    event.preventDefault();
    pointerDown = true;
    hasMoved = false;
    isPanning = false;
    dragStartX = event.clientX;
    dragStartY = event.clientY;
    panStartX = panX;
    panStartY = panY;
    image.setPointerCapture(event.pointerId);
  });
  window.addEventListener("wheel", handleViewerWheel, { passive: false, capture: true });
  image.addEventListener("pointermove", (event) => {
    if (event.pointerType === "mouse") {
      lastMouseX = event.clientX;
      lastMouseY = event.clientY;
    }
    if (!pointerDown || !isZoomed || isPinching) return;
    const dx = event.clientX - dragStartX;
    const dy = event.clientY - dragStartY;
    if (!hasMoved && (Math.abs(dx) > 3 || Math.abs(dy) > 3)) {
      hasMoved = true;
      isPanning = true;
      image.classList.add("is-panning");
    }
    if (!hasMoved) return;
    panX = panStartX + dx;
    panY = panStartY + dy;
    applyImageTransform();
  });
  image.addEventListener("pointerup", (event) => {
    if (!pointerDown) return;
    if (image.hasPointerCapture(event.pointerId)) {
      image.releasePointerCapture(event.pointerId);
    }
    releaseMousePointer();
  });
  image.addEventListener("pointercancel", (event) => {
    if (event.pointerId === mouseZoomPointerId) mouseZoomPointerId = null;
    pointerDown = false;
    isPanning = false;
    hasMoved = false;
    image.classList.remove("is-panning");
  });
  window.addEventListener("mouseup", releaseMousePointer);
  window.addEventListener("blur", releaseMousePointer);
  viewer.addEventListener("pointerdown", (event) => {
    lastPointerType = event.pointerType;
    if (event.target !== image || event.pointerType !== "touch" || touchPointers.size) lastTapTime = 0;
    if (trackTouchPointer(event)) return;
    if (isPinching) return;
    if (isZoomed || event.pointerType !== "touch") return;
    if (event.target.closest("button")) return;
    swipePointerId = event.pointerId;
    swipeStartX = event.clientX;
    swipeStartY = event.clientY;
    swipeMoved = false;
    if (event.target !== image) viewer.setPointerCapture?.(event.pointerId);
  });
  viewer.addEventListener("pointermove", (event) => {
    if (event.pointerType === "touch" && touchPointers.has(event.pointerId)) {
      touchPointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (isPinching && touchPointers.size >= 2) {
        const points = Array.from(touchPointers.values()).slice(0, 2);
        const distance = Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y);
        if (pinchLastDistance > 0) {
          const centerX = (points[0].x + points[1].x) / 2;
          const centerY = (points[0].y + points[1].y) / 2;
          zoomAroundPoint(
            zoomScale * (distance / pinchLastDistance),
            pinchLastCenterX,
            pinchLastCenterY,
            centerX,
            centerY
          );
          pinchLastDistance = distance;
          pinchLastCenterX = centerX;
          pinchLastCenterY = centerY;
        }
        return;
      }
    }
    if (swipePointerId !== event.pointerId || isZoomed) return;
    const dx = event.clientX - swipeStartX;
    const dy = event.clientY - swipeStartY;
    if (Math.abs(dx) > 8 || Math.abs(dy) > 8) swipeMoved = true;
  });
  viewer.addEventListener("pointerup", (event) => {
    if (event.pointerType === "touch") {
      if (releaseTouchPointer(event)) {
        swipePointerId = null;
        swipeMoved = false;
        hasMoved = true;
        return;
      }
      if (hasMoved) {
        lastTapTime = 0;
        swipePointerId = null;
        swipeMoved = false;
        window.setTimeout(() => {
          hasMoved = false;
        }, 0);
        return;
      }
      const now = Date.now();
      const tapDistance = Math.hypot(event.clientX - lastTapX, event.clientY - lastTapY);
      const imageTap = !swipeMoved && event.target === image;
      if (imageTap && now - lastTapTime < 300 && tapDistance < 32) {
        toggleViewerZoom(event);
        swipePointerId = null;
        lastTapTime = 0;
        return;
      }
      if (!imageTap) lastTapTime = 0;
      else {
        lastTapTime = now;
        lastTapX = event.clientX;
        lastTapY = event.clientY;
      }
    }
    if (swipePointerId !== event.pointerId) return;
    if (viewer.hasPointerCapture?.(event.pointerId)) {
      viewer.releasePointerCapture(event.pointerId);
    }
    const dx = event.clientX - swipeStartX;
    const dy = event.clientY - swipeStartY;
    const isHorizontalSwipe = Math.abs(dx) > 54 && Math.abs(dx) > Math.abs(dy) * 1.35;
    if (swipeMoved && isHorizontalSwipe && currentImages.length > 1) {
      hasMoved = true;
      if (dx < 0) next();
      else prev();
    }
    swipePointerId = null;
    swipeMoved = false;
  });
  viewer.addEventListener("pointercancel", (event) => {
    lastTapTime = 0;
    releaseTouchPointer(event);
    if (swipePointerId !== event.pointerId) return;
    swipePointerId = null;
    swipeMoved = false;
  });
  nextBtn.onclick = next;
  prevBtn.onclick = prev;
  closeBtn.onclick = close;
  viewer.addEventListener("click", (event) => {
    if (event.target !== viewer) return;
    if (isZoomed) {
      setZoom(false);
      return;
    }
    close();
  });
  if (isNewViewer) {
    window.addEventListener("keydown", (event) => {
      if (!viewer.classList.contains("is-open")) return;
      if (event.key === "Escape") close();
      if (event.key === "ArrowRight") next();
      if (event.key === "ArrowLeft") prev();
    });
  }
}

function attachLoadMoreHandlers() {
  const buttons = document.querySelectorAll("[data-load-more-for]");
  buttons.forEach((button) => {
    const galleryId = button.dataset.loadMoreFor;
    const state = galleryState.get(galleryId);
    const categoryActions = document.querySelector("[data-after-all-categories]");
    if (!state) {
      button.style.display = "none";
      if (categoryActions) categoryActions.hidden = true;
      return;
    }
    const completed = state.shownCount >= state.arranged.length;
    button.style.display = completed ? "none" : "";
    if (categoryActions) categoryActions.hidden = !topCategoryButtonsVisible;
    if (button.dataset.bound === "true") return;
    button.dataset.bound = "true";
    button.addEventListener("click", () => {
      const latest = galleryState.get(galleryId);
      if (!latest) return;
      latest.clicks = (latest.clicks || 0) + 1;
      if (latest.clicks >= 2) topCategoryButtonsVisible = true;
      const prevShownCount = latest.shownCount;
      latest.shownCount = Math.min(latest.shownCount + latest.step, latest.arranged.length);
      latest.revealFromIndex = latest.shownCount > prevShownCount ? prevShownCount : null;
      galleryState.set(galleryId, latest);
      renderGallery();
    });
  });
}

function attachCaptionToggles() {
  const captions = document.querySelectorAll(".caption");
  captions.forEach((caption) => {
    const text = caption.querySelector(".caption-text");
    const button = caption.querySelector(".caption-toggle");
    if (!text || !button) return;

    const compactThreshold = 80;
    const isLong = text.scrollHeight > text.clientHeight + 4 || text.textContent.length > compactThreshold;
    if (!isLong) {
      button.hidden = true;
      text.classList.remove("is-collapsed");
      text.classList.remove("is-collapsed-mobile-standard");
      return;
    }

    text.classList.add("is-collapsed");
      text.classList.add("is-collapsed-mobile-standard");
    button.hidden = false;
    button.textContent = uiT("caption_more", "続きを読む");

    if (button.dataset.bound === "true") return;
    button.dataset.bound = "true";
    button.addEventListener("click", () => {
      const expanded = text.classList.toggle("is-collapsed");
      if (expanded) {
        text.classList.add("is-collapsed-mobile-standard");
      } else {
        text.classList.remove("is-collapsed-mobile-standard");
      }
      button.textContent = expanded
        ? uiT("caption_more", "続きを読む")
        : uiT("caption_less", "閉じる");
    });
  });
}

function attachImageProtection() {
  document.addEventListener("contextmenu", (event) => {
    const target = event.target;
    if (!(target instanceof HTMLElement)) return;
    if (target.closest(".work-image-link img, .work-detail-main-image, .work-detail-thumb img, .viewer-image")) {
      event.preventDefault();
    }
  });

  document.addEventListener("dragstart", (event) => {
    const target = event.target;
    if (!(target instanceof HTMLElement)) return;
    if (target.closest(".work-image-link img, .work-detail-main-image, .work-detail-thumb img, .viewer-image")) {
      event.preventDefault();
    }
  });
}

function attachBackToTopButtons() {
  const buttons = document.querySelectorAll("[data-back-to-top]");
  buttons.forEach((button) => {
    if (button.dataset.bound === "true") return;
    button.dataset.bound = "true";
    button.addEventListener("click", () => {
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  });
}

function getMailchimpJsonpUrl(action, email, callbackName) {
  const rawAction = String(action ?? "").trim().replace(/&amp;/g, "&");
  if (!rawAction) return "";
  const jsonpAction = rawAction.includes("/post-json")
    ? rawAction
    : rawAction.replace("/post?", "/post-json?");
  if (!jsonpAction.includes("/post-json")) return "";
  try {
    const url = new URL(jsonpAction);
    url.searchParams.set("EMAIL", email);
    url.searchParams.set("c", callbackName);
    return url.toString();
  } catch (_) {
    return "";
  }
}

function requestMailchimpSubscribe(action, email) {
  return new Promise((resolve, reject) => {
    const callbackName = `mailchimpCallback_${Date.now()}_${Math.random().toString(36).slice(2)}`;
    let script = null;
    let finished = false;
    const cleanup = () => {
      finished = true;
      if (script) script.remove();
      try {
        delete window[callbackName];
      } catch (_) {
        window[callbackName] = undefined;
      }
    };
    const timeout = window.setTimeout(() => {
      if (finished) return;
      cleanup();
      reject(new Error("timeout"));
    }, 10000);

    window[callbackName] = (response) => {
      if (finished) return;
      window.clearTimeout(timeout);
      cleanup();
      if (response?.result === "success") {
        resolve(response);
        return;
      }
      const error = new Error(response?.msg || "mailchimp_error");
      error.name = "MailchimpResponseError";
      reject(error);
    };

    const url = getMailchimpJsonpUrl(action, email, callbackName);
    if (!url) {
      window.clearTimeout(timeout);
      cleanup();
      reject(new Error("missing_mailchimp_action"));
      return;
    }

    script = document.createElement("script");
    script.src = url;
    script.async = true;
    script.onerror = () => {
      if (finished) return;
      window.clearTimeout(timeout);
      cleanup();
      reject(new Error("network_error"));
    };
    document.body.appendChild(script);
  });
}

function setupAccessoryPreview() {
  const rail = document.getElementById('accessory-cards');
  if (!rail) return;
  setupCardRail(rail);
  setupAccessorySwipe(rail);
  const mobile = matchMedia("(max-width: 760px)");
  const cover = rail.querySelector(".accessory-cover");
  const arrange = () => {
    if (mobile.matches) rail.append(cover);
    else rail.prepend(cover);
    rail.scrollLeft = 0;
  };
  arrange();
  mobile.addEventListener("change", arrange);
}

// Include the final right-aligned card as its own stop, even when it is less than a full step away.
function accessoryStops(rail) {
  const limit = rail.scrollWidth - rail.clientWidth;
  const start = rail.children[0].offsetLeft;
  return [...new Set(Array.from(rail.children, card => Math.min(limit, card.offsetLeft - start)))];
}

function setupAccessorySwipe(rail) {
  const mobile = matchMedia("(max-width: 760px)");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const cards = [...rail.children];
  let swipe = null;
  let motion = null;
  let suppressTap = false;

  // Move the cards like the hero. Commit the scroll offset only after the slide.
  const translate = x => `translate3d(${x}px, 0, 0)`;
  function commit() {
    if (!motion) return;
    const { left, animations } = motion;
    motion = null;
    animations.forEach(animation => animation.cancel());
    cards.forEach(card => card.style.removeProperty("transform"));
    rail.scrollLeft = left;
  }

  function finish(event, cancelled = false) {
    if (!swipe || (event && event.pointerId !== swipe.id)) return;
    const { axis, x, stops, index, width, left, offset } = swipe;
    swipe = null;
    if (axis !== "x") return;
    const dx = cancelled ? 0 : x - event.clientX;
    const steps = touchSlideCount(dx, width);
    const target = Math.max(0, Math.min(index + Math.sign(dx) * steps, stops.length - 1));
    const end = left - stops[target];
    const slide = motion = { left: stops[target], animations: [] };
    if (reduced.matches || !rail.animate || Math.abs(offset - end) < 1) return commit();
    const duration = target === index ? 120 : Math.abs(target - index) === 2 ? 340 : 250;
    slide.animations = cards.map(card => card.animate([
      { transform: translate(offset) }, { transform: translate(end) }
    ], { duration, easing: "cubic-bezier(.25,.1,.25,1)", fill: "both" }));
    slide.animations[0].onfinish = () => {
      if (motion === slide) commit();
    };
  }

  rail.addEventListener("pointerdown", event => {
    if (!event.isPrimary) return;
    suppressTap = Boolean(motion);
    commit();
    if (!mobile.matches || event.pointerType !== "touch") return;
    const stops = accessoryStops(rail);
    const left = rail.scrollLeft;
    const index = stops.reduce((best, pos, i) => Math.abs(pos - left) < Math.abs(stops[best] - left) ? i : best, 0);
    const target = event.target.closest("a") || rail;
    swipe = { id: event.pointerId, x: event.clientX, y: event.clientY, stops, index, left,
      axis: null, width: rail.clientWidth, offset: 0, target };
    target.setPointerCapture?.(event.pointerId);
  });
  rail.addEventListener("pointermove", event => {
    if (!swipe || swipe.id !== event.pointerId) return;
    const dx = event.clientX - swipe.x;
    if (!swipe.axis) {
      const dy = Math.abs(swipe.y - event.clientY);
      if (Math.max(Math.abs(dx), dy) < 6) return;
      suppressTap = true;
      swipe.axis = Math.abs(dx) > dy ? "x" : "y";
    }
    if (swipe.axis !== "x") return;
    if (event.cancelable) event.preventDefault();
    swipe.offset = Math.max(swipe.left - swipe.stops[swipe.stops.length - 1], Math.min(swipe.left, dx));
    cards.forEach(card => card.style.transform = translate(swipe.offset));
  });
  rail.addEventListener("touchmove", event => {
    if (swipe?.axis === "x" && event.touches.length === 1 && event.cancelable) event.preventDefault();
  }, { passive: false });
  rail.addEventListener("click", event => {
    if (suppressTap && event.detail) event.preventDefault();
  }, true);
  rail.addEventListener("pointerup", event => finish(event));
  rail.addEventListener("pointercancel", event => finish(event, true));
  rail.addEventListener("lostpointercapture", event => {
    if (event.target === swipe?.target) finish(event, true);
  });
  const reset = () => {
    finish(null, true);
    commit();
  };
  rail.nextElementSibling.addEventListener("click", reset, true);
  rail.addEventListener("wheel", reset, { passive: true });
  window.addEventListener("blur", reset);
  mobile.addEventListener("change", reset);
}

function setupRailDrag(rail, singleStep) {
  let drag = null;
  let dragged = false;
  rail.addEventListener("dragstart", event => event.preventDefault());
  rail.addEventListener("click", event => {
    if (dragged && event.detail) event.preventDefault();
  }, true);
  const endDrag = (event) => {
    if (!drag || (event.pointerId != null && event.pointerId !== drag.id)) return;
    const { id, target, stops, index } = drag;
    drag = null;
    rail.classList.remove('is-dragging');
    if (stops && dragged) {
      const delta = rail.scrollLeft - stops[index];
      const step = Math.abs(delta) >= 30 ? Math.sign(delta) : 0;
      rail.scrollTo({
        left: stops[index + step] ?? stops[index],
        behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'
      });
    }
    if (target.hasPointerCapture(id)) target.releasePointerCapture(id);
  };
  rail.addEventListener('pointerdown', (event) => {
    dragged = false;
    rail.classList.toggle('mouse-scroll', event.pointerType === 'mouse');
    if (event.pointerType !== 'mouse' || event.button !== 0 || drag || rail.scrollWidth <= rail.clientWidth) return;
    event.preventDefault();
    // Capture on the link to preserve an ordinary click, even on its image.
    const target = event.target.closest("a") || rail;
    target.setPointerCapture(event.pointerId);
    drag = { id: event.pointerId, target, x: event.clientX, left: rail.scrollLeft };
    if (singleStep) {
      const stops = accessoryStops(rail);
      drag.stops = stops;
      drag.index = stops.reduce((best, x, i) =>
        Math.abs(x - drag.left) < Math.abs(stops[best] - drag.left) ? i : best, 0);
    }
  });
  rail.addEventListener('pointermove', (event) => {
    if (drag && event.pointerId === drag.id) {
      if (event.buttons === 0) return endDrag(event);
      if (!dragged && Math.abs(event.clientX - drag.x) < 5) return;
      dragged = true;
      rail.classList.add('is-dragging');
      if (singleStep) {
        const { stops, index, x, left } = drag;
        const min = stops[index - 1] ?? stops[index];
        const max = stops[index + 1] ?? stops[index];
        rail.scrollLeft = Math.max(min, Math.min(max, left + (x - event.clientX) * 0.75));
        return;
      }
      const limit = rail.scrollWidth - rail.clientWidth;
      drag.left = Math.max(0, Math.min(limit, drag.left + drag.x - event.clientX));
      drag.x = event.clientX;
      rail.scrollLeft = drag.left;
    }
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    rail.addEventListener(type, endDrag);
  }
  window.addEventListener('blur', endDrag);
}

function setupCardRail(rail) {
  const [prev, next] = rail.nextElementSibling.querySelectorAll("button");
  const sync = () => {
    prev.disabled = rail.scrollLeft <= 1;
    next.disabled = rail.scrollLeft + rail.clientWidth >= rail.scrollWidth - 1;
  };
  const move = (direction) => {
    if (rail.children.length < 2) return;
    if (rail.matches(".related-grid") && matchMedia("(max-width: 760px)").matches) {
      const left = rail.scrollLeft;
      const edge = rail.getBoundingClientRect().left;
      const limit = rail.scrollWidth - rail.clientWidth;
      const stops = Array.from(rail.children, (card, i) =>
        i === 0 ? 0 : Math.min(limit, left + card.getBoundingClientRect().left - edge));
      const target = direction > 0 ? stops.find(x => x > left + 1) : stops.reverse().find(x => x < left - 1);
      if (target != null) rail.scrollTo({ left: target, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
      return;
    }
    const step = rail.children[1].offsetLeft - rail.children[0].offsetLeft;
    const current = rail.scrollLeft / step;
    const target = direction > 0 ? Math.floor(current + .01) + 1 : Math.ceil(current - .01) - 1;
    rail.scrollTo({
      left: step * target,
      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'
    });
  };
  setupRailDrag(rail, rail.id === "accessory-cards");
  prev.addEventListener('click', () => move(-1));
  next.addEventListener('click', () => move(1));
  rail.addEventListener('scroll', sync, { passive: true });
  window.addEventListener('resize', sync);
  sync();
}

// Public Mailchimp embed form action, shared by all signup forms.
const newsletterAction = "";

function setupNewsletterSignup() {
  const forms = document.querySelectorAll("[data-mailchimp-form]");
  forms.forEach((form) => {
    if (!(form instanceof HTMLFormElement) || form.dataset.bound === "true") return;
    form.dataset.bound = "true";
    const input = form.querySelector('input[name="EMAIL"]');
    const button = form.querySelector('button[type="submit"]');
    const status = form.querySelector("[data-newsletter-status]");
    const action = form.dataset.mailchimpAction || newsletterAction;
    if (!action) {
      form.addEventListener("submit", event => event.preventDefault());
      form.classList.add("is-unconfigured");
      input.disabled = true;
      button.disabled = true;
      status.dataset.i18n = "newsletter_pending";
      status.textContent = uiT("newsletter_pending", "登録受付は準備中です。");
      return;
    }
    const setStatus = (key, fallback, type = "") => {
      if (!status) return;
      status.textContent = uiT(key, fallback);
      status.classList.toggle("is-success", type === "success");
      status.classList.toggle("is-error", type === "error");
    };

    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (!(input instanceof HTMLInputElement)) return;
      const email = input.value.trim();
      if (!email || !input.checkValidity()) {
        setStatus("newsletter_invalid", "メールアドレスを確認してください。", "error");
        return;
      }

      if (button instanceof HTMLButtonElement) button.disabled = true;
      setStatus("", "", "");
      try {
        await requestMailchimpSubscribe(action, email);
        form.reset();
        setStatus("newsletter_success", "登録ありがとうございます。", "success");
      } catch (error) {
        const key = error?.name === "MailchimpResponseError" ? "newsletter_invalid" : "newsletter_error";
        const fallback = key === "newsletter_invalid"
          ? "メールアドレスを確認してください。"
          : "登録できませんでした。時間をおいて再度お試しください。";
        setStatus(key, fallback, "error");
      } finally {
        if (button instanceof HTMLButtonElement) button.disabled = false;
      }
    });
  });
}

window.renderWorkDetailPage = renderWorkDetailPage;
window.renderAboutPage = renderAboutPage;
window.setupCopyEmailButtons = setupCopyEmailButtons;
window.renderFeatureImages = renderFeatureImages;
window.renderGallery = renderGallery;
window.renderShopPage = renderShopPage;
window.attachWorkDetailThumbnailControls = attachWorkDetailThumbnailControls;
window.renderTopNews = renderTopNews;
window.renderNewsDetailPage = renderNewsDetailPage;

function runStartupStep(step) {
  try {
    step();
  } catch (error) {
    console.error("Site startup step failed:", error);
  }
}

function initializeSite() {
  [
    normalizeInternalPageLinks,
    setupShopAccess,
    syncNavActiveLinks,
    setupMobileMenu,
    setupWorkDetailBackLink,
    attachImageProtection,
    renderWorkDetailPage,
    attachWorkDetailThumbnailControls,
    attachGalleryViewer,
    renderTopNews,
    renderNewsDetailPage,
    renderFeatureImages,
    renderGallery,
    renderShopPage,
    setupAccessoryPreview,
    setupNewsletterSignup,
    attachBackToTopButtons,
  ].forEach(runStartupStep);
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initializeSite, { once: true });
} else {
  initializeSite();
}
