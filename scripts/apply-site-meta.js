#!/usr/bin/env node
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const root = path.resolve(__dirname, "..");
const siteUrl = "https://komeueme-website.pages.dev";
const siteName = "米鵜めえ | Kome Ume";
const defaultImage = "assets/works/work-12-01.jpg";
const privacyVersion = "20260704a";

const pageMeta = {
  "accessory-pendant.html": ["ペンダント | 木版画アクセサリー | Kome Ume", "米鵜めえの木版画を使ったペンダントの素材、お取り扱い、保証・修理と販売のご案内。", "assets/accessories/pendant-1.jpg"],
  "accessory-clip.html": ["イヤリング | 木版画アクセサリー | Kome Ume", "米鵜めえの木版画を使ったイヤリングの素材、お取り扱い、保証・修理と販売のご案内。", "assets/works/list/work-01-01.jpg"],
  "accessory-pierced.html": ["ピアス | 木版画アクセサリー | Kome Ume", "米鵜めえの木版画を使ったピアスの素材、お取り扱い、保証・修理と販売のご案内。", "assets/works/list/work-13-01.jpg"],
  "index.html": ["米鵜めえ｜木版画作家・公式ポートフォリオ", "木版画作家・米鵜めえの公式ポートフォリオ。木版画を中心とした作品、展示情報、受賞歴・略歴を掲載しています。", defaultImage],
  "about.html": ["About | Kome Ume", "米鵜めえのSNSと仕事に関する連絡先。", defaultImage],
  "exhibition-2024-01-nichigei.html": ["2023年度 卒業制作展 第2期 | Kome Ume","2024年01月　『2023年度 日本大学芸術学部美術学科卒業制作展（絵画コース絵画・版画専攻）』2期（学内展示）の展示風景。","assets/exhibitions/2024-01-nichigei-1-1600.jpg"],
  "exhibition-2024-03-nobiyuru.html": ["のびゆる | Kome Ume","2024年03-04月　二人展『のびゆる』（Gallery TK2）の展示風景。","assets/exhibitions/2024-03-nobiyuru-1-1600.jpg"],
  "exhibition-2024-09-gobidai.html": ["版画五美大2024 | Kome Ume","2024年09-10月　『版画五美大2024 ポートフォリオ版画集とアートブック展』（女子美術大学美術館）の展示風景。","assets/exhibitions/2024-09-gobidai-1-1600.jpg"],
  "exhibition-2025-09-utsukushii.html": ["美しい時間 Part 3 | Kome Ume","2025年09月　グループ展『美しい時間 Part 3』（ギャラリイK）の展示風景。","assets/exhibitions/2025-09-utsukushii-1-1600.jpg"],
  "exhibition-2025-10-cwaj.html": ["第68回 CWAJ現代版画展 | Kome Ume","2025年10月　『第68回 CWAJ現代版画展』（代官山ヒルサイドフォーラム）の展示風景。","assets/exhibitions/2025-10-cwaj-1-1600.jpg"],
  "exhibition-2026-01-nichigei.html": ["日本大学芸術学部美術学科 卒業制作展 第2期 | Kome Ume","2026年1月　日本大学芸術学部美術学科卒業制作展 第2期の展示風景。","assets/exhibitions/2026-01-nichigei-room-1440.jpg"],
  "exhibitions.html": ["展示アーカイブ | Kome Ume", "米鵜めえの個展・グループ展・公募展の記録。", defaultImage],
  "profile.html": ["Profile | Kome Ume", "米鵜めえの略歴、受賞歴、展示歴、学歴。", defaultImage],
  "privacy.html": ["プライバシーポリシー | Kome Ume", "Kome Umeウェブサイトにおける個人情報の取り扱いについて。", defaultImage],
  "404.html": ["ページが見つかりません | Kome Ume", "指定されたページは見つかりませんでした。", defaultImage],
  "news.html": ["お知らせ | Kome Ume", "米鵜めえの展示などに関するお知らせ。", defaultImage],
  "hanga.html": ["版画 | Kome Ume", "米鵜めえの版画作品一覧。", "assets/works/work-12-01.jpg"],
  "hanga-wood.html": ["木版画 | Kome Ume", "米鵜めえの木版画作品一覧。", "assets/works/work-12-01.jpg"],
  "hanga-copper.html": ["銅版画 | Kome Ume", "米鵜めえの銅版画作品一覧。", "assets/works/work-16-01.jpg"],
  "digital-illustration.html": ["デジタル（イラスト） | Kome Ume", "米鵜めえのデジタルイラスト作品一覧。", "assets/works/work-23-01.jpg"],
  "digital-mini-chara.html": ["デジタル（ミニキャラ） | Kome Ume", "米鵜めえのミニキャラ作品一覧。", "assets/works/work-49-01.png"],
  "manga.html": ["漫画 | Kome Ume", "米鵜めえの漫画作品一覧。", "assets/works/work-53-01.jpg"],
  "manga-4koma.html": ["四コマ | Kome Ume", "米鵜めえの四コマ漫画作品一覧。", "assets/works/work-53-01.jpg"],
  "manga-story.html": ["ストーリー | Kome Ume", "米鵜めえのストーリー漫画作品一覧。", "assets/works/work-41-01.jpg"],
  "shop.html": ["販売 | Kome Ume", "米鵜めえの版画作品販売ページ。", "assets/works/work-12-01.jpg"],
  "shop-print.html": ["版画販売 | Kome Ume", "米鵜めえの版画作品販売ページ。", "assets/works/work-12-01.jpg"],
  "shop-digital.html": ["デジタル販売 | Kome Ume", "米鵜めえのデジタル作品販売ページ。", "assets/works/work-23-01.jpg"],
};

function escapeAttribute(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function loadWorks() {
  const source = fs.readFileSync(path.join(root, "data.js"), "utf8");
  const sandbox = {};
  vm.createContext(sandbox);
  vm.runInContext(`${source}\nthis.__works = works;`, sandbox);
  return new Map(sandbox.__works.map((work) => [String(work.id), work]));
}

function getMeta(file, works) {
  const workMatch = file.match(/^work-(.+)\.html$/);
  if (!workMatch) return pageMeta[file] || [pageMeta["index.html"][0], pageMeta["index.html"][1], defaultImage];

  const work = works.get(workMatch[1].replace(/^0+(?=\d)/, "")) || works.get(workMatch[1]);
  if (!work) return [`作品 | Kome Ume`, "米鵜めえの作品詳細。", defaultImage];
  const title = String(work.title || "作品");
  const details = [work.technique, work.year, work.caption]
    .map((value) => String(value || "").trim())
    .filter(Boolean)
    .join("。");
  const description = details ? `${title}。${details}`.slice(0, 150) : `${title}。米鵜めえの作品詳細。`;
  const image = String(work.image || work.images?.[0] || defaultImage);
  return [`${title} | Kome Ume`, description, image];
}

function buildMeta(file, title, description, image) {
  const pagePath = file === "index.html" ? "/" : `/${file}`;
  const canonical = `${siteUrl}${pagePath}`;
  const imageUrl = `${siteUrl}/${encodeURI(image)}`;
  const type = file.startsWith("work-") ? "article" : "website";
  const structuredData = file === "index.html"
    ? `
  <script type="application/ld+json">${JSON.stringify({
      "@context": "https://schema.org",
      "@type": "WebSite",
      name: "米鵜めえ",
      alternateName: "Kome Ume",
      url: `${siteUrl}/`,
      inLanguage: ["ja", "en"],
      publisher: {
        "@type": "Person",
        name: "米鵜めえ",
        alternateName: "Kome Ume",
        url: `${siteUrl}/profile.html`,
        sameAs: ["https://www.instagram.com/komeume1121/"],
      },
    })}</script>`
    : "";
  return `  <!-- site-meta:start -->
  <link rel="icon" href="favicon.png" type="image/png" sizes="192x192">
  <meta name="description" content="${escapeAttribute(description)}">
  <link rel="canonical" href="${escapeAttribute(canonical)}">
  <meta property="og:locale" content="ja_JP">
  <meta property="og:type" content="${type}">
  <meta property="og:site_name" content="${escapeAttribute(siteName)}">
  <meta property="og:title" content="${escapeAttribute(title)}">
  <meta property="og:description" content="${escapeAttribute(description)}">
  <meta property="og:url" content="${escapeAttribute(canonical)}">
  <meta property="og:image" content="${escapeAttribute(imageUrl)}">
  <meta property="og:image:alt" content="${escapeAttribute(title)}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${escapeAttribute(title)}">
  <meta name="twitter:description" content="${escapeAttribute(description)}">
  <meta name="twitter:image" content="${escapeAttribute(imageUrl)}">
${structuredData}
  <!-- site-meta:end -->`;
}

function applyMeta(html, meta) {
  const markerPattern = /  <!-- site-meta:start -->[\s\S]*?  <!-- site-meta:end -->/;
  if (markerPattern.test(html)) return html.replace(markerPattern, meta);
  return html.replace(
    /(<meta name="viewport"[^>]*>)/,
    `$1\n${meta}`
  );
}

function applyFooter(html) {
  const footer = `<footer><span>© Kome Ume</span><a class="footer-privacy-link" href="privacy.html?v=${privacyVersion}" data-i18n="footer_privacy">プライバシー</a></footer>`;
  return html.replace(/<footer>(?:<span>© Kome Ume<\/span><a class="footer-privacy-link"[\s\S]*?<\/a>|© Kome Ume)<\/footer>/, footer);
}

function applyProfileExhibitions(html, exhibitions) {
  const block = /(<summary><h2 data-i18n="profile_exhibition_title">[^<]*<\/h2><\/summary>\s*<div class="profile-accordion-body">)[\s\S]*?\n      <\/div>/;
  if (!block.test(html)) throw new Error("Profile exhibition section missing");
  const rows = exhibitions.map(({ date, text }) =>
    `        <p class="profile-history-entry"><span class="profile-history-date">${escapeAttribute(date)}</span><span class="profile-history-text">${escapeAttribute(text).replace(/'/g, "&#x27;")}</span></p>`);
  return html.replace(block, (_, start) => [start, ...rows, "      </div>"].join("\n"));
}

function applyArchive(html, exhibitions) {
  if (!/<!-- archive:start -->[\s\S]*?<!-- archive:end -->/.test(html)) throw new Error("Archive markers missing");
  const years = new Map();
  for (const { date, text, archive } of exhibitions) {
    if (!/^\d{4}年\d{1,2}(?:-\d{1,2})?月$/.test(date) || !text) throw new Error("Invalid exhibition: " + date);
    const year = date.slice(0, 4);
    if (!years.has(year)) years.set(year, []);
    const month = date.slice(5, -1);
    const content = `<span>${escapeAttribute(month)}<span lang="ja">月</span></span><span lang="ja">${escapeAttribute(text)}</span>`;
    if (archive && (!/^exhibition-[a-z0-9-]+\.html$/.test(archive) || !fs.existsSync(path.join(root, archive)))) {
      throw new Error(`Invalid exhibition archive: ${archive}`);
    }
    const row = archive ? `<a class="archive-entry" href="${archive}">${content}</a>` : `<div class="archive-entry">${content}</div>`;
    years.get(year).push(`        <li>${row}</li>`);
  }
  const sections = [...years].map(([year, rows]) => `    <section class="archive-year" data-reveal-group>
      <h2>${escapeAttribute(year)}</h2>
      <ul>
${rows.join("\n")}
      </ul>
    </section>`);
  return html.replace(/<!-- archive:start -->[\s\S]*?<!-- archive:end -->/, () =>
    ["<!-- archive:start -->", ...sections, "    <!-- archive:end -->"].join("\n"));
}

function main() {
  const { exhibitions } = JSON.parse(fs.readFileSync(path.join(root, "profile-data.json"), "utf8"));
  const outputs = [
    ["exhibitions.html", applyArchive],
    ["profile.html", applyProfileExhibitions],
  ].map(([name, render]) => {
    const file = path.join(root, name);
    return [file, render(fs.readFileSync(file, "utf8"), exhibitions)];
  });
  for (const [file, html] of outputs) fs.writeFileSync(file, html);
  console.log(`synced ${exhibitions.length} exhibitions to profile and archive`);
  if (process.argv.includes("--exhibitions-only")) return;
  const works = loadWorks();
  const files = fs.readdirSync(root).filter((file) => file.endsWith(".html"));
  for (const file of files) {
    if (["shop.html", "shop-print.html", "shop-digital.html"].includes(file)) continue;
    const filePath = path.join(root, file);
    const [title, description, image] = getMeta(file, works);
    let html = fs.readFileSync(filePath, "utf8");
    if (/<meta name="robots" content="noindex, follow">/.test(html)) continue;
    html = applyMeta(html, buildMeta(file, title, description, image));
    html = applyFooter(html);
    fs.writeFileSync(filePath, html);
  }
  console.log(`updated metadata and footer in ${files.length} HTML files`);
}

main();
