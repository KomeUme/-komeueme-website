const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const home = read('index.html');
const translations = read('i18n.js').split('function updateProfileNavDate')[0];
const ja = vm.runInNewContext(translations + '\nI18N.ja');
const header = home.match(/<button class="lang-switch"[^]*?<\/header>/)[0].replace('class="active" ', '');
const footer = home.slice(home.indexOf('  <footer>')).replace(/  <script src="news-data[^\n]+\n/, '');
const link = key => 'accessory-' + key + '.html';
const kinds = ['pendant', 'clip', 'pierced'];
const pendantPhotos = [
  '黄色と深緑の木版画をあしらったペンダント',
  '革紐と黄色の柄が見えるペンダント',
  '横向きに置いたペンダントの側面と紐の留め具',
  '斜めから見たペンダントの厚みと和紙の柄',
  '木版画の刷毛とペンダント'
];
const t = (tag, key) => {
  if (!ja[key]) throw Error('Missing key: ' + key);
  return `<${tag} data-i18n="${key}">${ja[key]}</${tag}>`;
};

for (const kind of kinds) {
  const pendant = kind === 'pendant';
  const card = home.split('class="accessory-card accessory-' + kind + '"')[1].split('</li>')[0];
  const mock = pendant ? `<div class="accessory-mock" data-reveal-image aria-hidden="true">
            <span><img src="assets/works/list/work-26-01.jpg" alt="" loading="lazy" draggable="false"></span>
          </div>` : card.slice(card.indexOf('<div class="accessory-mock"')).trim();
  const slides = Array.from({ length: 5 }, (_, i) => {
    const photo = 'assets/accessories/' + kind + '-' + (i + 1) + '.jpg';
    const src = pendant && i === 0 ? photo + '?v=9950' : photo;
    const content = fs.existsSync(path.join(root, photo))
      ? `<img class="piece-photo" src="${src}" alt="${pendant ? pendantPhotos[i] : ja[kind] + " " + (i + 1)}"${i ? ' loading="lazy"' : ''}>`
      : mock;
    return `<div class="piece-slide accessory-${kind}">${content}</div>`;
  });
  const dots = slides.map((_, i) => `<button type="button" aria-label="${i + 1} / ${slides.length}" aria-current="${i === 0}"></button>`).join('');
  const arrow = (key, symbol) => `<button type="button" class="piece-arrow" data-i18n-aria-label="${key}" aria-label="${ja[key]}">${symbol}</button>`;
  const tabs = kinds.map(key => `<a href="${link(key)}"${key === kind ? ' aria-current="page"' : ''} data-i18n="${key}">${ja[key]}</a>`).join('\n        ');
  const source = 'assets/videos/accessory-' + kind + '.mp4';
  const poster = mock.match(/src="([^"]+)"/)[1];
  const hasVideo = fs.existsSync(path.join(root, source));
  const openLabel = hasVideo ? 'acc_play' : 'acc_preview';
  const preview = `<img src="${poster}" alt="">`;
  const video = hasVideo
    ? `<video controls playsinline preload="none" aria-labelledby="making" poster="${poster}" src="${source}"></video>`
    : preview + t('p', 'acc_pending');
  const html = `<!doctype html>
<html lang="ja">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  ${t('title', 'page_title_accessory_' + kind)}
  <script defer src="accessory-gallery.js?v=20261229z"></script>
  ${home.match(/<link rel="stylesheet"[^]*?<\/head>/)[0]}
<body>
  ${header}
  <main class="accessory-detail" data-reveal-group>
    <nav class="piece-tabs" aria-label="木版画アクセサリー" data-i18n-aria-label="accessories">
        ${tabs}
    </nav>
    <section class="piece-intro">
      <figure>
        <div class="piece-art" data-reveal-image>
          <div class="piece-track">${slides.join('\n          ')}</div>
          ${arrow('acc_prev', '‹')}
          ${arrow('acc_next', '›')}
          <div class="piece-dots">${dots}</div>
        </div>
        <figcaption data-reveal-text data-i18n="preview_note">${ja.preview_note}</figcaption>
      </figure>
      <div>
        ${t('p', 'accessories')}
        ${t('h1', kind)}
        ${t('p', 'acc_origin')}
        ${t('p', 'acc_concept')}
        <div class="piece-purchase">
          ${t('p', 'accessories_launch')}
          <a href="https://komeume1121.base.shop/" data-reveal-text data-i18n="acc_shop">${ja.acc_shop}</a>
        </div>
      </div>
    </section>
    <div class="piece-craft">
      <div>
        <section class="piece-row">
          ${t('h2', pendant ? 'acc_pendant_specs' : 'acc_materials')}
          ${pendant ? [t('p', 'acc_pendant_wood'), t('p', 'acc_cord')].join('\n          ') : t('p', 'acc_intro')}
        </section>
        <section class="piece-row">
          ${t('h2', pendant ? 'acc_pendant_metals' : 'acc_fittings')}
          ${t('p', 'acc_' + kind + '_parts')}
          ${t('p', pendant ? 'acc_pendant_allergy' : 'acc_allergy')}
        </section>
      </div>
      <section class="piece-film">
        <h2 id="making" data-i18n="acc_process">${ja.acc_process}</h2>
        <button class="piece-portrait" type="button" data-reveal-image aria-haspopup="dialog" aria-controls="piece-player" data-i18n-aria-label="${openLabel}" aria-label="${ja[openLabel]}">
          ${preview}
          <span class="piece-play" aria-hidden="true"></span>
          ${hasVideo ? '' : t('span', 'acc_pending')}
        </button>
      </section>
    </div>
    <section class="piece-row">
      ${t('h2', 'acc_care')}
      <div>
        ${t('p', 'acc_store')}
        ${t('p', 'acc_clean')}
      </div>
    </section>
    <section class="piece-row">
      ${t('h2', 'acc_repair')}
      <div>
        ${t('p', 'acc_warranty')}
        ${t('p', pendant ? 'acc_cord_service' : 'acc_service')}
        <a data-reveal-text href="https://forms.gle/iZknXdwi54VeKm268" target="_blank" rel="noopener noreferrer" data-i18n="acc_ask">${ja.acc_ask}</a>
      </div>
    </section>
    <a class="gallery-home-return" href="index.html" data-reveal-text data-i18n="gallery_back_home">${ja.gallery_back_home}</a>
  </main>
  <dialog id="piece-player" aria-labelledby="making">
    <button type="button" class="piece-close" data-i18n-aria-label="acc_close" aria-label="${ja.acc_close}" autofocus>×</button>
    ${video}
  </dialog>
${footer}`;
  fs.writeFileSync(path.join(root, link(kind)), html);
}
