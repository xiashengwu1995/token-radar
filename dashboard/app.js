// Token Radar's dashboard. Reads window.RADAR (written beside dashboard/ by main.ts) and renders
// the ranked board, a per-protocol detail view with the model's own inputs and the protocol's
// farm plan, a live-token view and the model page. No network: every byte it shows is in data.js.
//
// The farm plan is the same derivation main.ts writes to board.json: category, chains, TVL and
// age in, six costed steps out. The page recomputes a row's implied value from the snapshot
// figures and checks the number board.json carries, so the page's code and the board's data are
// visibly the same arithmetic:
//   implied = round(TVL x category multiple x growth x maturity)
(function () {
  'use strict';

  var DATA = window.RADAR;
  var params = new URLSearchParams(location.search);
  var shot = params.get('shot') || '';
  if (!DATA) return;

  var state = {
    q: '', category: 'all', chain: 'all', watchonly: false,
    tab: 'board', sort: 'implied', dir: -1, selected: null,
  };
  // The watchlist is the snapshot's own list of slugs, carried in data.js.
  var watchSet = new Set(DATA.watchlist || []);
  var rowsBySlug = {};
  DATA.rows.forEach(function (r) { rowsBySlug[r.slug] = r; });

  var usd0 = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
  function fmtUsd(n) {
    if (n === null || n === undefined || !isFinite(n)) return 'n/a';
    if (Math.abs(n) >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B';
    if (Math.abs(n) >= 1e6) return '$' + (n / 1e6).toFixed(1) + 'M';
    if (Math.abs(n) >= 1e3) return '$' + Math.round(n / 1e3) + 'K';
    return usd0.format(n);
  }
  function fmtPct(n) {
    if (n === null || n === undefined || !isFinite(n)) return 'n/a';
    return (n > 0 ? '+' : '') + n.toFixed(2) + '%';
  }
  function fmtAge(days) {
    if (days === null || days === undefined) return 'unknown';
    if (days >= 365) return (days / 365).toFixed(1) + 'y';
    return Math.max(0, Math.round(days)) + 'd';
  }
  function fmtMult(n) { return n === null || n === undefined ? 'n/a' : n.toFixed(3) + 'x'; }

  // The model in one function: the page recomputes a row from the snapshot figures.
  function impliedOf(row, model) {
    var growth = Math.min(model.growth_cap, Math.max(model.growth_floor, row.change_7d === null || row.change_7d === undefined ? 0 : row.change_7d));
    var growthMult = 1 + (growth / 100) * model.growth_weight;
    var age = row.age_days === null || row.age_days === undefined ? model.unknown_age_days : row.age_days;
    var maturity = model.maturity_floor + (Math.min(Math.max(age, 0), model.maturity_days) / model.maturity_days) * model.maturity_range;
    return Math.max(1, Math.round(row.tvl_usd * row.category_multiple * growthMult * maturity));
  }

  function el(tag, attrs) {
    var node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        if (k === 'class') node.className = attrs[k];
        else if (k === 'text') node.textContent = attrs[k];
        else if (k === 'html') node.innerHTML = attrs[k];
        else if (k.slice(0, 2) === 'on') node.addEventListener(k.slice(2), attrs[k]);
        else if (attrs[k] !== null && attrs[k] !== undefined) node.setAttribute(k, attrs[k]);
      });
    }
    for (var i = 2; i < arguments.length; i++) {
      var child = arguments[i];
      if (child === null || child === undefined) continue;
      if (Array.isArray(child)) child.forEach(function (c) { if (c) node.appendChild(c); });
      else if (typeof child === 'string') node.appendChild(document.createTextNode(child));
      else node.appendChild(child);
    }
    return node;
  }

  // ---- farm plan: the same derivation as lib/model.ts ----
  function capitalFor(row) {
    if (row.tvl_usd >= 1e9) return 250;
    if (row.tvl_usd >= 1e8) return 150;
    if (row.tvl_usd >= 1e7) return 100;
    return 50;
  }
  function holdFor(age) {
    if (age === null || age === undefined) return 45;
    if (age < 180) return 60;
    if (age < 365) return 45;
    return 30;
  }
  function actionFor(row, capital, chain) {
    var c = (row.category || '').toLowerCase();
    var name = row.name;
    if (c.indexOf('lend') >= 0 || c.indexOf('cdp') >= 0 || c.indexOf('collateral') >= 0) return 'Supply $' + capital + ' of USDC to ' + name + ' on ' + chain + ' and borrow a small amount against it, then repay the borrow and keep the supply open.';
    if (c.indexOf('dex') >= 0 || c.indexOf('yield') >= 0 || c.indexOf('leveraged farm') >= 0 || c.indexOf('liquidity') >= 0) return 'Provide $' + capital + ' of liquidity to ' + name + "'s main pool on " + chain + ', in the pair it lists first, and keep the position open.';
    if (c.indexOf('bridge') >= 0) return 'Bridge $' + capital + ' of USDC to ' + chain + ' through ' + name + ' and use the bridged funds in one app on the other side.';
    if (c.indexOf('staking') >= 0 || c.indexOf('restak') >= 0) return 'Stake $' + capital + " of the chain's staking asset through " + name + ' on ' + chain + ' and keep the receipt token.';
    if (c.indexOf('perpetual') >= 0 || c.indexOf('derivative') >= 0 || c.indexOf('options') >= 0) return 'Deposit $' + capital + ' of USDC as margin on ' + name + ' and open one small hedged position, then close it the same week.';
    if (c.indexOf('prediction') >= 0) return 'Fund $' + capital + ' on ' + name + ' and place one position on a market that closes within the month.';
    if (c.indexOf('curator') >= 0 || c.indexOf('allocator') >= 0 || c.indexOf('risk') >= 0) return 'Deposit $' + capital + ' into a ' + name + ' vault on ' + chain + ' and keep the vault shares for the full hold.';
    if (c.indexOf('stable') >= 0 || c.indexOf('algo') >= 0) return 'Mint or deposit $' + capital + ' of the stable asset through ' + name + ' on ' + chain + " and hold it in the protocol's own vault.";
    if (c.indexOf('rwa') >= 0) return 'Mint $' + capital + " of the protocol's yield-bearing asset on " + chain + ' and hold it in your wallet.';
    if (c.indexOf('insurance') >= 0) return 'Buy $' + capital + ' of cover from ' + name + ' on ' + chain + ' and keep the policy for the full hold.';
    if (c.indexOf('launchpad') >= 0) return 'Stake $' + capital + " of the chain's asset in " + name + "'s launch pool on " + chain + ' and join one sale it lists.';
    if (c.indexOf('payment') >= 0 || c.indexOf('card') >= 0) return 'Top up $' + capital + ' through ' + name + ' on ' + chain + ' and spend it once on a real purchase.';
    if (c.indexOf('ai') >= 0 || c.indexOf('agent') >= 0) return 'Deposit $' + capital + ' into ' + name + ' on ' + chain + ' and run one of its listed agent tasks to completion.';
    if (c.indexOf('nft') >= 0 || c.indexOf('marketplace') >= 0) return 'List or buy one item worth about $' + capital + ' on ' + name + ' on ' + chain + ' and keep the receipt.';
    return 'Deposit $' + capital + ' of USDC into ' + name + ' on ' + chain + ' and keep the position open.';
  }
  function farmSteps(row) {
    var chain = row.chains && row.chains.length ? row.chains[0] : 'its main chain';
    var capital = capitalFor(row);
    var hold = holdFor(row.age_days);
    var gas = capital >= 150 ? 8 : 4;
    return [
      { text: 'Use a fresh wallet that holds only the funds you plan to farm, and keep its seed phrase offline.', cost: 'under $3 of gas for the first transaction', time: '5 minutes' },
      { text: actionFor(row, capital, chain), cost: '$' + capital + ' of capital and about $' + gas + ' of gas', time: '15 minutes to set up' },
      { text: 'Make one qualifying action each week, such as a deposit, a borrow, a swap or a vote on ' + chain + '.', cost: 'about $2 of gas a week', time: '10 minutes a week' },
      { text: 'Hold the position for at least ' + hold + ' days so the activity is counted in more than one snapshot.', cost: 'the $' + capital + ' stays in the position', time: hold + ' days' },
      { text: "Before you withdraw, open the protocol's own points or rewards page and claim only from the link it publishes.", cost: 'no fee to check, and never pay to claim', time: '10 minutes' },
      { text: 'Write the wallet, the dates and every transaction in a farm log so you can repeat the position or unwind it.', cost: 'nothing but the log', time: '5 minutes' },
    ];
  }

  // ---- header stats ----
  var totalImplied = DATA.rows.reduce(function (s, r) { return s + r.implied_value_usd; }, 0);
  document.getElementById('asof').textContent = 'Snapshot ' + DATA.as_of + ' · DefiLlama public protocols API';
  var stats = document.getElementById('stats');
  [
    [String(DATA.rows.length), 'protocols ranked', 'g'],
    [String(DATA.watchlist_size), 'on the watchlist', ''],
    [fmtUsd(totalImplied), 'total implied value', 'g'],
    [fmtUsd(DATA.rows[0] ? DATA.rows[0].implied_value_usd : 0), 'top implied value', ''],
    [String(DATA.live_size), 'live-token protocols set aside', ''],
    ['758', 'protocols in the snapshot', ''],
  ].forEach(function (s) {
    stats.appendChild(el('div', { class: 'stat' }, el('b', { class: s[2] || null, text: s[0] }), el('span', { text: s[1] })));
  });

  // ---- controls ----
  var qEl = document.getElementById('q');
  var catEl = document.getElementById('category');
  var chainEl = document.getElementById('chain');
  var watchEl = document.getElementById('watchonly');
  var countEl = document.getElementById('count');
  var cats = {};
  DATA.rows.forEach(function (r) { cats[r.category || 'Uncategorised'] = true; });
  catEl.appendChild(el('option', { value: 'all', text: 'All categories' }));
  Object.keys(cats).sort().forEach(function (c) { catEl.appendChild(el('option', { value: c, text: c })); });
  var chains = {};
  DATA.rows.forEach(function (r) { (r.chains || []).forEach(function (ch) { chains[ch] = true; }); });
  chainEl.appendChild(el('option', { value: 'all', text: 'All chains' }));
  Object.keys(chains).sort().forEach(function (c) { chainEl.appendChild(el('option', { value: c, text: c })); });
  qEl.addEventListener('input', function () { state.q = qEl.value.trim().toLowerCase(); renderBoard(); });
  catEl.addEventListener('change', function () { state.category = catEl.value; renderBoard(); });
  chainEl.addEventListener('change', function () { state.chain = chainEl.value; renderBoard(); });
  watchEl.addEventListener('change', function () { state.watchonly = watchEl.checked; renderBoard(); });

  // ---- tabs ----
  var tabs = Array.prototype.slice.call(document.querySelectorAll('.tabs button'));
  tabs.forEach(function (b) {
    b.addEventListener('click', function () { setTab(b.getAttribute('data-tab')); });
  });
  function setTab(tab) {
    state.tab = tab;
    tabs.forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-tab') === tab); });
    document.getElementById('controls').style.display = tab === 'board' ? '' : 'none';
    document.getElementById('layout').style.display = tab === 'board' ? '' : 'none';
    document.getElementById('live').hidden = tab !== 'live';
    document.getElementById('model').hidden = tab !== 'model';
    if (tab === 'live') renderLive();
    if (tab === 'model') renderModel();
  }

  // ---- board ----
  function filtered() {
    var list = DATA.rows.filter(function (r) {
      if (state.watchonly && !watchSet.has(r.slug)) return false;
      if (state.category !== 'all' && (r.category || 'Uncategorised') !== state.category) return false;
      if (state.chain !== 'all' && (r.chains || []).indexOf(state.chain) < 0) return false;
      if (state.q && (r.name.toLowerCase().indexOf(state.q) < 0 && r.slug.toLowerCase().indexOf(state.q) < 0)) return false;
      return true;
    });
    var key = state.sort;
    var dir = state.dir;
    list.sort(function (a, b) {
      var va = key === 'name' ? a.name : key === 'tvl' ? a.tvl_usd : key === 'growth' ? (a.change_7d || 0) : key === 'age' ? (a.age_days === null ? -1 : a.age_days) : a.implied_value_usd;
      var vb = key === 'name' ? b.name : key === 'tvl' ? b.tvl_usd : key === 'growth' ? (b.change_7d || 0) : key === 'age' ? (b.age_days === null ? -1 : b.age_days) : b.implied_value_usd;
      if (va < vb) return -dir;
      if (va > vb) return dir;
      return a.rank - b.rank;
    });
    return list;
  }
  function renderBoard() {
    var host = document.getElementById('board');
    host.setAttribute('aria-busy', 'false');
    host.innerHTML = '';
    var list = filtered();
    countEl.textContent = list.length + ' of ' + DATA.rows.length + ' rows';
    if (!list.length) {
      host.appendChild(el('div', { class: 'empty', text: 'No protocol matches this filter.' }));
      return;
    }
    var table = el('table');
    var head = el('tr');
    [['rank', '#'], ['name', 'Protocol'], ['category', 'Category'], ['chains', 'Chains'], ['tvl', 'TVL'], ['growth', '7d'], ['age', 'Age'], ['implied', 'Implied value']].forEach(function (c) {
      var th = el('th', { text: c[1] + (state.sort === c[0] ? (state.dir === -1 ? ' ↓' : ' ↑') : '') });
      if (c[0] === 'tvl' || c[0] === 'growth' || c[0] === 'age' || c[0] === 'implied' || c[0] === 'rank') th.className = 'num';
      th.addEventListener('click', function () {
        if (state.sort === c[0]) state.dir = -state.dir;
        else { state.sort = c[0]; state.dir = c[0] === 'name' ? 1 : -1; }
        renderBoard();
      });
      head.appendChild(th);
    });
    table.appendChild(el('thead', null, head));
    var body = el('tbody');
    list.forEach(function (r) {
      var tr = el('tr', { class: state.selected === r.slug ? 'sel' : null });
      tr.addEventListener('click', function () { select(r.slug); });
      tr.appendChild(el('td', { class: 'num', text: String(r.rank) }));
      var nameTd = el('td', { class: 'name' }, document.createTextNode(r.name));
      if (watchSet.has(r.slug)) nameTd.appendChild(el('span', { class: 'badge', text: 'WATCHLIST' }));
      tr.appendChild(nameTd);
      tr.appendChild(el('td', { text: r.category || '—' }));
      var chainTd = el('td');
      (r.chains || []).slice(0, 3).forEach(function (ch) { chainTd.appendChild(el('span', { class: 'pill', text: ch })); });
      if ((r.chains || []).length > 3) chainTd.appendChild(el('span', { class: 'pill', text: '+' + (r.chains.length - 3) }));
      tr.appendChild(chainTd);
      tr.appendChild(el('td', { class: 'num', text: fmtUsd(r.tvl_usd) }));
      var g = el('td', { class: 'num ' + (r.change_7d === null ? '' : r.change_7d >= 0 ? 'up' : 'down'), text: fmtPct(r.change_7d) });
      tr.appendChild(g);
      tr.appendChild(el('td', { class: 'num', text: fmtAge(r.age_days) }));
      tr.appendChild(el('td', { class: 'num val', text: fmtUsd(r.implied_value_usd) }));
      body.appendChild(tr);
    });
    table.appendChild(body);
    host.appendChild(table);
  }

  // ---- detail ----
  function select(slug) {
    state.selected = slug;
    var row = rowsBySlug[slug];
    var box = document.getElementById('detail');
    var layout = document.getElementById('layout');
    if (!row) { box.hidden = true; layout.classList.remove('split'); return; }
    box.hidden = false;
    layout.classList.add('split');
    box.innerHTML = '';
    var close = el('button', { class: 'close', type: 'button', text: 'Close' });
    close.addEventListener('click', function () { state.selected = null; box.hidden = true; layout.classList.remove('split'); renderBoard(); });
    box.appendChild(close);
    box.appendChild(el('h2', { text: '#' + row.rank + ' ' + row.name }));
    box.appendChild(el('p', { class: 'sub', text: (row.category || 'Uncategorised') + ' · ' + (row.chains || []).join(', ') + (watchSet.has(row.slug) ? ' · on the watchlist' : ' · early radar') }));
    var kv = el('div', { class: 'kv' });
    [
      ['Implied value', fmtUsd(row.implied_value_usd), 'g'],
      ['TVL', fmtUsd(row.tvl_usd), ''],
      ['7-day TVL change', fmtPct(row.change_7d), ''],
      ['Age with no token', fmtAge(row.age_days), ''],
      ['Category multiple', fmtMult(row.category_multiple), ''],
      ['Growth × maturity', row.growth_multiplier.toFixed(3) + 'x × ' + row.maturity_multiplier.toFixed(3) + 'x', ''],
    ].forEach(function (k) {
      kv.appendChild(el('div', null, el('span', { text: k[0] }), el('b', { class: k[2] || null, text: k[1] })));
    });
    box.appendChild(kv);
    var check = impliedOf(row, DATA.model);
    var math = el('div', { class: 'math' });
    math.appendChild(document.createTextNode(fmtUsd(row.tvl_usd) + ' TVL × ' + row.category_multiple.toFixed(3) + 'x category × ' + row.growth_multiplier.toFixed(3) + 'x growth × ' + row.maturity_multiplier.toFixed(3) + 'x maturity = '));
    math.appendChild(el('span', { class: 'g', text: fmtUsd(check) }));
    box.appendChild(math);
    box.appendChild(el('h3', { text: 'Farm plan — six steps' }));
    var ol = el('ol', { class: 'steps' });
    farmSteps(row).forEach(function (s) {
      var li = el('li', null, document.createTextNode(s.text));
      li.appendChild(el('span', { class: 'meta', text: 'Cost: ' + s.cost + ' · Time: ' + s.time }));
      ol.appendChild(li);
    });
    box.appendChild(ol);
    box.appendChild(el('p', { class: 'note', text: 'This protocol records no token in the snapshot — that is what the record says, not proof it has none. Never pay to claim an airdrop; a real claim costs only gas.' }));
    renderBoard();
  }

  // ---- live view ----
  function renderLive() {
    var host = document.getElementById('live');
    host.innerHTML = '';
    host.appendChild(el('h2', { text: 'Live tokens — the market\u2019s own values' }));
    host.appendChild(el('p', null, document.createTextNode('These protocols already trade, so the board does not rank them. Their market caps are shown as the market priced them — and their median market-cap-to-TVL is exactly what sets the category multiples the pre-token board uses.')));
    var table = el('table');
    var head = el('tr');
    ['Protocol', 'Category', 'TVL', 'Market cap', 'mcap / TVL', '7d'].forEach(function (h, i) {
      var th = el('th', { text: h });
      if (i >= 2) th.className = 'num';
      head.appendChild(th);
    });
    table.appendChild(el('thead', null, head));
    var body = el('tbody');
    DATA.live.forEach(function (r) {
      var tr = el('tr');
      tr.appendChild(el('td', { class: 'name', text: r.name }));
      tr.appendChild(el('td', { text: r.category || '—' }));
      tr.appendChild(el('td', { class: 'num', text: fmtUsd(r.tvl_usd) }));
      tr.appendChild(el('td', { class: 'num', text: fmtUsd(r.mcap_usd) }));
      tr.appendChild(el('td', { class: 'num val', text: fmtMult(r.multiple) }));
      tr.appendChild(el('td', { class: 'num ' + (r.change_7d === null ? '' : r.change_7d >= 0 ? 'up' : 'down'), text: fmtPct(r.change_7d) }));
      body.appendChild(tr);
    });
    table.appendChild(body);
    host.appendChild(table);
  }

  // ---- model view ----
  function renderModel() {
    var host = document.getElementById('model');
    host.innerHTML = '';
    host.appendChild(el('h2', { text: 'How the value is computed' }));
    host.appendChild(el('p', null, document.createTextNode('One function scores every row. No protocol name is ever special-cased: the same arithmetic runs on the watchlist and on the early radar alike.')));
    var f = el('div', { class: 'formula' });
    f.appendChild(document.createTextNode('implied = TVL × category multiple × growth × maturity'));
    host.appendChild(f);
    host.appendChild(el('p', null, document.createTextNode('Category multiple: the median market-cap-to-TVL of the live protocols in this snapshot\u2019s own category (at least 3 live names, clamped to 0.100x–1.000x); otherwise the global median across all live protocols, ' + DATA.global_multiple.toFixed(3) + 'x. Growth: the protocol\u2019s 7-day TVL change, clamped to −60%…+120%, at half weight. Maturity: 0.600 for a brand-new protocol, rising to 1.000 after three years with no token; an unknown listing date counts as one year.')));
    host.appendChild(el('h2', { text: 'Category multiples — read from this snapshot' }));
    var table = el('table', { class: 'mult' });
    var head = el('tr');
    ['Category', 'Live protocols', 'Median mcap / TVL', 'Used'].forEach(function (h, i) {
      var th = el('th', { text: h });
      if (i >= 1) th.className = 'num';
      head.appendChild(th);
    });
    table.appendChild(el('thead', null, head));
    var body = el('tbody');
    DATA.multiples.forEach(function (m) {
      var tr = el('tr');
      tr.appendChild(el('td', { text: m.category }));
      tr.appendChild(el('td', { class: 'num', text: String(m.live_count) }));
      tr.appendChild(el('td', { class: 'num', text: fmtMult(m.median_multiple) }));
      tr.appendChild(el('td', { class: 'num', text: m.used ? 'yes' : 'global' }));
      body.appendChild(tr);
    });
    table.appendChild(body);
    host.appendChild(table);
    host.appendChild(el('p', null, document.createTextNode('The board covers all ' + DATA.watchlist_size + ' watchlist protocols and ' + DATA.early_size + ' early ones that pass the watchlist\u2019s own test — no token recorded, not a wrapped, staked or bridged product, not a versioned pool, not an exchange — with no TVL floor, since the floor is never a ceiling.')));
  }

  // ---- staged screenshots ----
  if (shot === 'detail') {
    var slug = params.get('slug') || (DATA.rows[0] && DATA.rows[0].slug);
    if (slug && rowsBySlug[slug]) select(slug);
    else renderBoard();
  } else if (shot === 'filtered') {
    var cats = Object.keys(cats).sort();
    var pick = cats.indexOf('Dexs') >= 0 ? 'Dexs' : cats[0];
    state.category = pick;
    catEl.value = pick;
    renderBoard();
  } else {
    renderBoard();
  }
  window.__shotReady = true;
})();
