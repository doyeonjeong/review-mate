// 화면이 같이 쓰는 도우미: 언어, 답 치는 움직임, 손으로 두른 고리
(() => {
  const params = new URLSearchParams(location.search);
  let stored = null;
  try { stored = localStorage.getItem('rm-lang'); } catch (e) {}
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const listeners = [];
  let typing = 0;

  const RM = window.RM = {
    lang: (params.get('lang') || stored) === 'ko' ? 'ko' : 'en',
    get reduced() { return reduced.matches; },
    t: (o) => o[RM.lang],
    ui: (k) => STORY.ui[k][RM.lang],
    $: (s, el = document) => el.querySelector(s),
    $$: (s, el = document) => [...el.querySelectorAll(s)],
    el(tag, cls, text) {
      const n = document.createElement(tag);
      if (cls) n.className = cls;
      if (text != null) n.textContent = text;
      return n;
    },
    // 뜻이 나뉘는 자리에서만 줄이 바뀌게 덩어리로 넣는다
    chunks(node, parts) {
      node.replaceChildren();
      parts.forEach((p, i) => {
        if (i) node.append(' ');
        node.append(RM.el('span', 'chunk', p));
      });
    },
    onLang(fn) { listeners.push(fn); },
    toggleLang() {
      RM.lang = RM.lang === 'ko' ? 'en' : 'ko';
      try { localStorage.setItem('rm-lang', RM.lang); } catch (e) {}
      document.documentElement.lang = RM.lang;
      listeners.forEach((fn) => fn());
    },
    // 사람이 치는 것처럼 답을 채운다 (예시에서만)
    type(input, text, delay, step) {
      const run = ++typing;
      input.value = '';
      if (RM.reduced) { input.value = text; step?.(); return; }
      let i = 0;
      const tick = () => {
        if (run !== typing) return;
        input.value = text.slice(0, ++i);
        step?.();
        if (i < text.length) setTimeout(tick, 22);
      };
      setTimeout(tick, delay);
    },
    stopTyping() { typing++; },
    async copy(text) {
      try { await navigator.clipboard.writeText(text); return true; } catch (e) {}
      const t = RM.el('textarea');
      t.value = text; document.body.append(t); t.select();
      let ok = false;
      try { ok = document.execCommand('copy'); } catch (e) {}
      t.remove();
      return ok;
    },
    // 손으로 두른 듯한 고리 (살짝 비뚤고 끝이 겹친다)
    loop(cx, cy, rx, ry, seed = 1) {
      const pts = [], turns = 1.12, n = 56, start = -2.5 + seed * .3;
      for (let i = 0; i <= n; i++) {
        const k = i / n, a = start + k * turns * Math.PI * 2;
        const w = 1 + .035 * Math.sin(a * 2 + seed * 1.7) + .02 * Math.sin(a * 5 + seed) + (k - .5) * .07;
        pts.push([cx + Math.cos(a) * rx * w, cy + Math.sin(a) * ry * w]);
      }
      let d = `M${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
      for (let i = 1; i < pts.length - 1; i++) {
        const mx = (pts[i][0] + pts[i + 1][0]) / 2, my = (pts[i][1] + pts[i + 1][1]) / 2;
        d += ` Q${pts[i][0].toFixed(1)} ${pts[i][1].toFixed(1)} ${mx.toFixed(1)} ${my.toFixed(1)}`;
      }
      return d;
    },
  };
  document.documentElement.lang = RM.lang;
})();
