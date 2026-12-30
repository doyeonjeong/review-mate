(() => {
  const { $, $$, el } = RM;
  const app = $('.app'), stage = $('.stage'), backdrop = $('.backdrop'), cam = $('.cam'), marks = $('.marks'), tag = $('.tag');
  const form = $('.ask'), input = $('#ans'), setup = $('.setup'), waiting = $('.wait'), oops = $('.oops');
  const said = $('.said'), sheet = $('.sheet'), text = $('.text'), paid = $('.paid input'), count = $('.count');
  const picks = $('.picks'), files = $('#files'), shop = $('#shop'), problem = $('.problem');
  const NS = 'http://www.w3.org/2000/svg';
  const wide = matchMedia('(min-width: 900px)');
  const api = window.RM_CONFIG?.api || (location.protocol.startsWith('http') ? new URL('api/review', location.href).href : '');

  // phase: ask | wait | oops | setup | done
  let story, step = 0, sel = null, phase = 'ask', answers = [], seal = '', picked = [], written = '';
  let online = false, busy = false, timer = 0, run = 0, imgs = [], again = null;

  /* ---------- 이야기 ---------- */

  // 예시 이야기를 지금 언어로 만든다
  function sample() {
    const spot = (k) => STORY.spots[k];
    return {
      own: false,
      photos: STORY.photos.map((p) => ({ ...p, alt: RM.t(p.alt) })),
      questions: STORY.questions.map((q) => ({ p: spot(q.spot).p, spot: spot(q.spot), q: RM.t(q.q), a: RM.t(q.a) })),
      sentences: STORY.sentences.map((s) => ({ after: s.after, text: RM.t(s.t), photos: s.photos, answers: s.answers,
        p: spot(s.spots[0]).p, spots: s.spots.map(spot) })),
    };
  }

  const toSpot = (b) => b && {
    x: (b[0] + b[2]) / 2000, y: (b[1] + b[3]) / 2000,
    rx: Math.max(.05, (b[2] - b[0]) / 2000 * 1.1), ry: Math.max(.04, (b[3] - b[1]) / 2000 * 1.1),
  };

  function setStory(next) {
    story = next;
    imgs = story.photos.map((p) => { const i = el('img'); i.src = p.src; i.alt = p.alt || ''; return i; });
    cam.replaceChildren(...imgs);
    app.classList.toggle('own', story.own);
  }

  /* ---------- 카메라 ---------- */

  // 사진 p의 그 자리들이 화면에서 잘 보이게 옮긴다. 자리가 없으면 사진 전체를 보여 준다.
  function frame(p, spots, { tx = .5, ty = .45, zoom = 1 } = {}) {
    const W = stage.offsetWidth, SH = stage.offsetHeight;
    const ph = story.photos[p];
    // 가리는 것들 사이의 빈 곳. H는 사진이 채워야 하는 아래 끝이다.
    let top = wide.matches ? 16 : tag.offsetTop + tag.offsetHeight + 8, bottom = SH - 16, H = SH;
    if (!sheet.hidden && !wide.matches) { H = sheet.offsetTop + 24; bottom = sheet.offsetTop - 8; }
    else if (sheet.hidden && !wide.matches) {
      const cover_ = [form, setup, waiting, oops].find((n) => !n.hidden);
      if (cover_) bottom = cover_.offsetTop - 8;
    }
    const base = Math.max(W / ph.w, SH / ph.h), bw = ph.w * base, bh = ph.h * base;
    const cover = Math.max(W / bw, H / bh), contain = Math.min(W / bw, (bottom - top) / bh);
    let z, x, y;
    const clamp = (v, size, view) => (size <= view ? (view - size) / 2 : Math.max(view - size, Math.min(0, v)));
    if (!spots.length) {
      z = contain;
      x = (W - bw * z) / 2; y = top + (bottom - top - bh * z) / 2;
    } else {
      const x1 = Math.min(...spots.map((s) => s.x - s.rx)), x2 = Math.max(...spots.map((s) => s.x + s.rx));
      const y1 = Math.min(...spots.map((s) => s.y - s.ry)), y2 = Math.max(...spots.map((s) => s.y + s.ry));
      // 고리가 빈 곳 밖으로 나가지 않는 만큼만 다가간다
      const fit = Math.min(W * .9 / ((x2 - x1) * bw), (bottom - top) * .9 / ((y2 - y1) * bh));
      z = Math.min(zoom * cover, Math.max(fit, contain));
      x = clamp(W * tx - (x1 + x2) / 2 * bw * z, bw * z, W);
      y = clamp(H * ty - (y1 + y2) / 2 * bh * z, bh * z, H);
      const low = y + y2 * bh * z - bottom;
      if (low > 0) y -= low;
      const high = top - (y + y1 * bh * z);
      if (high > 0) y += high;
    }
    imgs.forEach((i, k) => {
      if (k !== p) { i.classList.remove('on'); return; }
      i.style.width = bw + 'px'; i.style.height = bh + 'px';
      i.style.transform = `translate(${x}px, ${y}px) scale(${z})`;
      i.classList.add('on');
    });
    backdrop.src = ph.src;
    const w = bw * z, h = bh * z;
    return { W, top, bottom, rings: spots.map((s) => ({ cx: x + s.x * w, cy: y + s.y * h, rx: s.rx * w, ry: s.ry * h })) };
  }

  function path(d, cls, delay) {
    const n = document.createElementNS(NS, 'path');
    n.setAttribute('d', d); n.setAttribute('class', cls); n.setAttribute('pathLength', 1);
    n.style.animationDelay = delay + 's';
    return n;
  }

  function ring(f, delay, stemTo) {
    marks.replaceChildren();
    f.rings.forEach((r, i) => {
      const d = RM.loop(r.cx, r.cy, Math.min(r.rx, f.W / 2 - 6), r.ry, i + 2);
      marks.append(path(d, 'halo draw', delay + i * .2), path(d, 'ring draw', delay + i * .2));
    });
    if (stemTo && f.rings.length) {
      const r = f.rings[0];
      const x1 = r.cx + Math.min(r.rx, f.W / 2 - 6) * .5, y1 = r.cy + r.ry * .9;
      const d = `M${x1} ${y1} Q${x1 + 24} ${(y1 + stemTo.y) / 2} ${stemTo.x} ${stemTo.y}`;
      marks.append(path(d, 'halo draw', delay + .25), path(d, 'ring draw', delay + .25));
      const c = document.createElementNS(NS, 'circle');
      c.setAttribute('cx', x1); c.setAttribute('cy', y1); c.setAttribute('r', 6); c.setAttribute('class', 'pin fade');
      c.style.animationDelay = delay + .25 + 's';
      marks.append(c);
    }
  }

  function askShot(delay) {
    const q = story.questions[step];
    const f = frame(q.p, q.spot ? [q.spot] : [], wide.matches ? { tx: .42, ty: .52, zoom: 1.05 } : { tx: .46, ty: .47, zoom: 1.04 });
    // 쪽지가 그 자리를 덮지 않게, 끈은 쪽지 위쪽이나 왼쪽에 닿는다
    const to = wide.matches ? { x: form.offsetLeft, y: form.offsetTop + 50 } : { x: f.W * .72, y: form.offsetTop };
    ring(f, delay, to);
  }

  function sourceShot(delay) {
    const s = story.sentences[sel];
    const f = frame(s.p, s.spots, wide.matches ? { tx: .5, ty: .46, zoom: 1.35 } : { tx: .5, ty: .4, zoom: 1.3 });
    ring(f, delay);
    said.hidden = false;
    said.replaceChildren(el('b', '', tags(s).join(' · ')));
    s.answers.forEach((n) => said.append(el('span', '', '“' + (story.own ? answers[n - 1] : story.questions[n - 1].a) + '”')));
    if (!s.answers.length) said.append(el('span', '', story.own ? RM.ui('seen') : story.photos[s.p].alt));
    said.style.animation = 'none'; void said.offsetWidth; said.style.animation = '';
    // 답 쪽지는 고리 아래, 자리가 없으면 위, 그것도 없으면 빈 곳 맨 아래
    const low = f.rings.length ? Math.max(...f.rings.map((r) => r.cy + r.ry)) : f.bottom;
    const high = f.rings.length ? Math.min(...f.rings.map((r) => r.cy - r.ry)) : f.bottom;
    const h = said.offsetHeight, w = said.offsetWidth;
    const y = low + 14 + h < f.bottom ? low + 14 : high - h - 14 > f.top ? high - h - 14 : f.bottom - h - 4;
    said.style.left = (wide.matches && f.rings.length ? Math.max(18, Math.min(f.W - w - 18, f.rings[0].cx - w / 2)) : 18) + 'px';
    said.style.top = y + 'px';
  }

  function reshoot(delay = 0) {
    if (phase === 'ask') askShot(delay);
    else if (phase === 'done') sourceShot(delay || .1);
    else if (story.photos.length) { marks.replaceChildren(); frame(0, []); }
  }

  /* ---------- 단계 ---------- */

  function show(next) {
    phase = next;
    app.dataset.phase = next;
    form.hidden = next !== 'ask';
    setup.hidden = next !== 'setup';
    waiting.hidden = next !== 'wait';
    oops.hidden = next !== 'oops';
    sheet.hidden = next !== 'done';
    if (next !== 'done') said.hidden = true;
    if (next !== 'ask') count.hidden = true;
  }

  const grow = () => { input.style.height = 'auto'; input.style.height = input.scrollHeight + 'px'; };
  const sendLabel = () => { $('.send').textContent = RM.ui(story.own && !input.value.trim() ? 'skip' : 'send'); };

  function fillAsk() {
    const q = story.questions[step];
    $('.q', form).textContent = q.q;
    input.readOnly = !story.own;
    input.placeholder = story.own ? RM.ui('hintAns') : '';
    $('.sample').textContent = story.own ? `${step + 1} / ${story.questions.length}` : RM.ui('sample');
    sendLabel();
  }

  const askParts = [...form.children];
  function ask() {
    show('ask');
    form.classList.remove('gone', 'in'); void form.offsetWidth; form.classList.add('in');
    form.replaceChildren(...askParts);
    fillAsk();
    input.value = '';
    grow();
    if (!story.own) RM.type(input, story.questions[step].a, 600, grow);
    askShot(.45);
  }

  function counter() {
    const n = story.own ? 0 : story.sentences.filter((s) => s.after < step).length;
    count.hidden = !n || phase === 'done';
    count.textContent = RM.lang === 'ko' ? `쓴 문장 ${n}개` : `${n} sentences written`;
  }

  function tags(s) {
    return [...s.photos.map((n) => RM.ui('photo') + ' ' + n), ...s.answers.map((n) => RM.ui('answer') + ' ' + n)];
  }

  function select(i) {
    sel = i;
    $$('.s', text).forEach((b, k) => b.setAttribute('aria-pressed', k === i));
    marks.replaceChildren();
    sourceShot(.55);
  }

  function renderText() {
    $('.hint').textContent = RM.ui('tapHint') + (story.own ? '' : ' ' + RM.ui('sample'));
    text.replaceChildren();
    story.sentences.forEach((s, i) => {
      const b = el('span', 's'); b.tabIndex = 0; b.setAttribute('role', 'button');
      b.append(s.text + '\u2060', el('sup', '', tags(s).join(' · ')));
      b.setAttribute('aria-pressed', i === sel);
      b.onclick = () => select(i);
      b.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); select(i); } };
      text.append(b, ' ');
    });
  }

  function finish() {
    show('done');
    marks.replaceChildren();
    $('.copy').textContent = RM.ui('copy');
    renderText();
    // 시트 높이를 잰 다음에 카메라를 옮긴다
    select(Math.min(1, story.sentences.length - 1));
  }

  form.onsubmit = (e) => {
    e.preventDefault();
    if (phase !== 'ask' || busy) return;
    RM.stopTyping();
    input.blur();
    marks.replaceChildren();
    const mine = input.value.trim();
    if (story.own) answers[step] = mine;
    busy = true;
    // 예시에서는 내 말이 글 속 문장으로 바뀐 뒤 아래로 들어간다
    const made = story.own ? [] : story.sentences.filter((s) => s.after === step).map((s) => el('p', 'became', s.text));
    if (made.length) form.replaceChildren(...made);
    step++;
    timer = setTimeout(() => {
      form.classList.remove('in'); form.classList.add('gone');
      timer = setTimeout(() => {
        busy = false;
        if (step < story.questions.length) { ask(); counter(); }
        else if (story.own) write();
        else finish();
      }, RM.reduced ? 10 : 300);
    }, RM.reduced || story.own ? 10 : 540);
  };
  input.addEventListener('input', () => { grow(); sendLabel(); });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); form.requestSubmit(); }
  });

  /* ---------- 내 사진 ---------- */

  async function call(body) {
    let r;
    try {
      r = await fetch(api, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(65_000) });
    } catch (e) { throw 'network'; }
    const j = await r.json().catch(() => null);
    if (!r.ok || !j?.ok) throw ['budget', 'busy', 'photo', 'ai', 'network'].includes(j?.error) ? j.error : 'network';
    return j;
  }

  // 긴 변 1024로 줄여 다시 저장한다. 위치 정보 같은 것은 이때 지워진다.
  async function shrink(file) {
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      const k = Math.min(1, 1024 / Math.max(img.naturalWidth, img.naturalHeight));
      const c = el('canvas');
      c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
      const g = c.getContext('2d');
      g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
      g.drawImage(img, 0, 0, c.width, c.height);
      for (const q of [.85, .7, .55, .4]) {
        const src = c.toDataURL('image/jpeg', q);
        if ((src.length - 23) * .75 <= 1_000_000) return { src, w: c.width, h: c.height };
      }
      throw new Error('big');
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  function renderPicks() {
    const shots = picked.map((p, i) => {
      const b = el('button', 'thumb'); b.type = 'button';
      b.setAttribute('aria-label', `${RM.ui('remove')} ${i + 1}`);
      const t = el('img'); t.src = p.src; t.alt = '';
      b.append(t, el('i', '', '×'));
      b.onclick = () => { picked.splice(i, 1); problem.hidden = true; renderPicks(); };
      return b;
    });
    if (picked.length < 3) {
      const add = el('button', 'add', RM.ui('pick')); add.type = 'button';
      add.onclick = () => files.click();
      shots.push(add);
    }
    picks.replaceChildren(...shots);
    $('.go').disabled = !picked.length;
    if (phase !== 'setup') return;
    const from = picked.length ? picked : [{ ...STORY.photos[0], alt: RM.t(STORY.photos[0].alt) }];
    setStory({ own: true, photos: from, questions: [], sentences: [] });
    frame(picked.length ? picked.length - 1 : 0, []);
  }

  files.onchange = async () => {
    const chosen = [...files.files];
    files.value = '';
    problem.hidden = true;
    const room = 3 - picked.length;
    if (chosen.length > room) { problem.textContent = RM.ui('many'); problem.hidden = false; }
    for (const f of chosen.slice(0, room)) {
      try { picked.push(await shrink(f)); }
      catch (e) { problem.textContent = RM.ui('badPhoto'); problem.hidden = false; }
    }
    renderPicks();
  };

  function reset() {
    clearTimeout(timer); RM.stopTyping(); run++;
    step = 0; sel = null; busy = false; answers = []; written = '';
    paid.checked = false; $('.paidline').hidden = true;
    marks.replaceChildren();
  }

  function openSetup() {
    reset();
    show('setup');
    problem.hidden = true;
    renderPicks();
  }

  function openSample() {
    reset();
    setStory(sample());
    ask();
    counter();
  }

  // 함수에 일을 맡기고 기다린다. 실패하면 다시 하기를 보여 준다.
  async function work(label, job, done) {
    const mine = ++run;
    again = () => work(label, job, done);
    show('wait');
    waiting.dataset.label = label;
    $('p', waiting).textContent = RM.ui(label);
    marks.replaceChildren();
    frame(0, []);
    try {
      const out = await job();
      if (mine === run) done(out);
    } catch (code) {
      if (mine !== run) return;
      if (typeof code !== 'string') { console.error(code); code = 'ai'; }
      fail(code);
    }
  }

  function fail(code) {
    show('oops');
    oops.dataset.code = code === 'photo' ? 'badPhoto' : code;
    $('p', oops).textContent = RM.ui(oops.dataset.code);
    $('.retry').hidden = code === 'budget';
    frame(0, []);
  }

  setup.onsubmit = (e) => {
    e.preventDefault();
    if (!picked.length) return;
    shop.blur();
    written = RM.lang;
    const body = { task: 'ask', lang: RM.lang, shop: shop.value.trim(), photos: picked.map((p) => p.src) };
    work('looking', () => call(body), (out) => {
      seal = out.seal;
      setStory({ own: true, photos: [...picked], sentences: [],
        questions: out.questions.map((q) => ({ p: q.photo - 1, spot: toSpot(q.box), q: q.q })) });
      step = 0; answers = [];
      ask();
    });
  };

  function write() {
    const questions = story.questions.map((q) => ({ photo: q.p + 1, q: q.q }));
    const body = { task: 'write', lang: written, shop: shop.value.trim(), photos: story.photos.map((p) => p.src), questions, answers, seal };
    work('writing', () => call(body), (out) => {
      story.sentences = out.sentences.map((s) => {
        // 자리: 문장이 말한 사진의 자리, 없으면 그 답을 물었던 자리, 그것도 없으면 사진 전체
        const q = story.questions[(s.answers[0] || 0) - 1];
        const p = s.photo ? s.photo - 1 : q ? q.p : 0;
        const spot = toSpot(s.box) || (q && q.p === p ? q.spot : null);
        return { text: s.text, photos: s.photos, answers: s.answers, p, spots: spot ? [spot] : [] };
      });
      if (!story.sentences.length) return fail('empty');
      finish();
    });
  }

  $('.retry').onclick = () => {
    // 근거가 있는 문장이 없었으면 마지막 질문부터 다시 적는다
    if (oops.dataset.code === 'empty') { step = 0; answers = []; ask(); }
    else if (oops.dataset.code === 'badPhoto') openSetup();
    else again?.();
  };
  $$('.back').forEach((b) => (b.onclick = openSample));
  $$('.start').forEach((b) => (b.onclick = () => { picked = story.own ? picked : []; openSetup(); }));

  /* ---------- 글, 언어, 그 밖 ---------- */

  function texts() {
    $('.brand').textContent = RM.ui('brand');
    $('.lang').textContent = RM.ui('other');
    RM.chunks($('h1'), RM.ui('title'));
    RM.chunks($('.sub'), RM.ui('sub'));
    $$('.start').forEach((b) => (b.textContent = RM.ui('mine')));
    $('.off').textContent = online ? '' : RM.ui('off');
    $('.q', setup).textContent = RM.ui('setup');
    $('.field span').textContent = RM.ui('shop');
    RM.chunks($('.privacy'), RM.ui('privacy'));
    $('.go').textContent = RM.ui('go');
    $$('.back').forEach((b) => (b.textContent = RM.ui('back')));
    $('.retry').textContent = RM.ui('retry');
    $('.paid span').textContent = RM.ui('paid');
    $('.paidline').textContent = RM.ui('paidLine');
    $('.copy').textContent = RM.ui('copy');
    $('.restart').textContent = RM.ui('restart');
    if (waiting.dataset.label) $('p', waiting).textContent = RM.ui(waiting.dataset.label);
    if (oops.dataset.code) $('p', oops).textContent = RM.ui(oops.dataset.code);
  }

  $('.lang').onclick = () => { if (!busy) RM.toggleLang(); };
  RM.onLang(() => {
    // 예시는 새 언어로 바꾸고, 내 글은 쓴 그대로 둔다
    if (!story.own) setStory(sample());
    texts();
    if (phase === 'ask') {
      if (!story.own) RM.stopTyping();
      fillAsk();
      if (!story.own) input.value = story.questions[step].a;
      grow();
    }
    if (phase === 'done') renderText();
    if (phase === 'setup') renderPicks();
    else reshoot();
    counter();
  });
  paid.onchange = () => { $('.paidline').hidden = !paid.checked; sourceShot(.1); };
  $('.copy').onclick = async () => {
    const lines = story.sentences.map((s) => s.text);
    if (paid.checked) lines.unshift(RM.ui('paidLine'));
    if (await RM.copy(lines.join(' '))) $('.copy').textContent = RM.ui('copied');
  };
  $('.restart').onclick = () => { if (story.own) { picked = []; openSetup(); } else openSample(); };

  let rz;
  addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => reshoot(), 120); });
  // 휴대폰 자판이 올라오면 쪽지를 자판 위로 올린다
  window.visualViewport?.addEventListener('resize', () => {
    const vv = window.visualViewport;
    app.style.setProperty('--kb', Math.max(0, window.innerHeight - vv.height - vv.offsetTop) + 'px');
  });

  // 함수가 살아 있을 때만 '내 사진으로 쓰기'를 켠다
  function health() {
    const set = (ok) => {
      online = ok;
      $$('.start').forEach((b) => (b.disabled = !ok));
      $('.off').textContent = ok ? '' : RM.ui('off');
    };
    set(false);
    $('.off').textContent = '';
    if (api) fetch(api, { signal: AbortSignal.timeout(8000) }).then((r) => r.json()).then((j) => set(Boolean(j.ok)), () => set(false));
    else set(false);
  }

  setStory(sample());
  texts();
  health();
  document.fonts.ready.then(() => { ask(); });
})();
