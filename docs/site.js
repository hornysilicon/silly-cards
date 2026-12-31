// silly-cards site render helpers — shared by all pages (data lives in data.js)

// Top nav: Index + every section, current page marked active.
function renderTopnav(active) {
  const el = document.getElementById('topnav');
  if (!el) return;
  const items = [{ id: 'home', title: 'Index', href: 'index.html' }].concat(SECTIONS);
  el.innerHTML = items
    .map(s => `<a href="${s.href}"${s.id === active ? ' class="active"' : ''}>${s.title}</a>`)
    .join('<span class="sep"></span>');
}

// Landing directory: one tile per section, with a count line.
function renderDirectory(el) {
  const counts = {
    succubi: CARDS.filter(c => inSection(c, 'succubi')).length,
    cards: CARDS.length,
    lorebooks: LOREBOOKS.length,
    presets: PRESETS.length
  };
  const label = { succubi: 'card', cards: 'card', lorebooks: 'lorebook', presets: 'preset' };
  for (const s of SECTIONS) {
    const n = counts[s.id];
    const a = document.createElement('a');
    a.className = 'dirent';
    a.href = s.href;
    // No count for The Lab — its experiments are cross-listed from the other sections.
    const kicker = s.id === 'lab' ? 'Experiments' : `${n} ${label[s.id]}${n === 1 ? '' : 's'}`;
    a.innerHTML = `
      <div class="kicker">${kicker}</div>
      <h2>${s.title}</h2>
      <p class="dnote">${s.note}</p>
      <div class="go">Browse</div>`;
    el.appendChild(a);
  }
}

// A card counts as "recently updated" while its newest change-log entry
// (data.js `changes`, newest first) is younger than this many days.
const RECENT_DAYS = 60;

function recentlyUpdated(c) {
  if (!Array.isArray(c.changes) || !c.changes.length) return false;
  const at = Date.parse(c.changes[0].date);
  return !Number.isNaN(at) && (Date.now() - at) < RECENT_DAYS * 864e5;
}

// Card tiles (same markup the old landing grid used).
function cardTile(c, from) {
  const a = document.createElement('a');
  a.className = 'gcard';
  a.href = `card.html?id=${c.id}${from ? `&from=${encodeURIComponent(from)}` : ''}`;
  const art = c.poster
    ? `<div class="poster"><img src="${c.poster}" alt="${c.name}" loading="lazy"></div>`
    : `<div class="textonly"><div class="initial">${c.name[0]}</div><div class="hint">no art — deal with that</div></div>`;
  const badges = [
    c.mcp ? '<span class="badge-mcp">Requires MCP</span>' : '',
    recentlyUpdated(c) ? '<span class="badge-updated">Recently updated</span>' : ''
  ].filter(Boolean).join('');
  const kickerHtml = badges
    ? `<div class="kicker-row"><div class="kicker">${c.kicker}</div><div class="badge-set">${badges}</div></div>`
    : `<div class="kicker">${c.kicker}</div>`;
  a.innerHTML = `
    ${art}
    <div class="body">
      ${kickerHtml}
      <h2>${c.name}</h2>
      <p class="tagline">${c.tagline}</p>
      <ul class="chips">${c.tags.slice(0, 4).map(t => `<li>${t}</li>`).join('')}</ul>
      <div class="meta">
        <span>${c.greetings} greeting${c.greetings > 1 ? 's' : ''}</span>
        <span>${c.date}</span>
      </div>
    </div>`;
  return a;
}

function renderGrid(el, cards, from) {
  for (const c of cards) el.appendChild(cardTile(c, from));
}

function renderPresetList(el, list) {
  for (const p of list) {
    const div = document.createElement('div');
    div.className = 'preset';
    div.innerHTML = `
      <div>
        <div class="pname">${p.name}</div>
        <div class="pblurb">${p.blurb}</div>
      </div>
      <div class="actions">
        <a class="src" href="${blobURL(p.file)}" target="_blank" rel="noopener">source</a>
        <a class="dl" href="${rawURL(p.file)}" download>Download</a>
      </div>`;
    el.appendChild(div);
  }
}

function renderLorebookList(el, list) {
  for (const b of list) {
    const div = document.createElement('div');
    div.className = 'preset lorebook';
    div.innerHTML = `
      <div>
        <div class="pname">${b.name} <span class="pdate">${b.date}</span></div>
        <div class="pblurb">${b.blurb}</div>
        <div class="phint">World Info JSON — import via SillyTavern's World Info panel, then attach it to any character.</div>
      </div>
      <div class="actions">
        <a class="src" href="${blobURL(b.file)}" target="_blank" rel="noopener">source</a>
        <a class="dl" href="${rawURL(b.file)}" download>Download</a>
      </div>`;
    el.appendChild(div);
  }
}
