// The big screen runs the whole game: timers, scoring and what phones show.
const main = $("main"), ORDER = ["trivia", "tf", "emoji", "guess", "tap", "vote"], LEAD = 3000, GRACE = 700;
let players = {}, online = {}, answers = {}, taps = {}, G = null, ansRef = null, loop = null, busy = false, lastTick = 0;
showOffline($(".offline"));

/* ---------- sound ---------- */
let ac = null, muted = false;
function tone(f, at = 0, len = .15, type = "triangle", vol = .2) {
  if (muted || !ac || ac.state !== "running") return;
  const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + at;
  o.type = type; o.frequency.value = f; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + len);
  o.connect(g).connect(ac.destination); o.start(t); o.stop(t + len);
}
const sfx = {
  join: () => { tone(520); tone(780, .08); }, tick: () => tone(900, 0, .06, "square", .07), go: () => { tone(440, 0, .1); tone(880, .1, .3); },
  reveal: () => [523, 659, 784].forEach((f, i) => tone(f, i * .09, .3)), intro: () => [392, 523, 659, 784].forEach((f, i) => tone(f, i * .12, .25, "square", .08)),
  win: () => [523, 523, 523, 698, 880, 784, 880, 1047].forEach((f, i) => tone(f, i * .16, .4))
};
const unlock = () => { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); keepAwake(); };
addEventListener("pointerdown", unlock); addEventListener("keydown", unlock);

/* ---------- confetti ---------- */
const cv = $("#fx"), cx = cv.getContext("2d"); let bits = [], fxOn = false;
function confetti(n = 140) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  cv.width = innerWidth; cv.height = innerHeight;
  const cols = ["#ff7a59", "#4cbcff", "#ffd23f", "#3dd598", "#b18cff", "#fff"];
  for (let i = 0; i < n; i++) bits.push({ x: Math.random() * cv.width, y: -20 - Math.random() * cv.height * .6, vx: Math.random() * 3 - 1.5, vy: 3 + Math.random() * 4, r: Math.random() * 6, s: 8 + Math.random() * 10, c: cols[i % 6] });
  if (!fxOn) { fxOn = true; requestAnimationFrame(rain); }
}
function rain() {
  cx.clearRect(0, 0, cv.width, cv.height); bits = bits.filter(b => b.y < cv.height + 30);
  for (const b of bits) { b.x += b.vx; b.y += b.vy; b.r += .1; cx.save(); cx.translate(b.x, b.y); cx.rotate(b.r); cx.fillStyle = b.c; cx.fillRect(-b.s / 2, -b.s / 4, b.s, b.s / 2); cx.restore(); }
  if (bits.length) requestAnimationFrame(rain); else fxOn = false;
}

/* ---------- game state ---------- */
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const BANK = { trivia: TRIVIA, tf: TRUEFALSE, emoji: EMOJI, guess: GUESS, vote: VOTE, tap: [0] };
function fresh(old) {
  return { code: old ? old.code : rand(4, "ABCDEFGHJKLMNPRSTUVWXYZ"), key: old ? old.key : rand(24, "abcdefghjkmnpqrstuvwxyz23456789"),
    gid: rand(5, "abcdefghjkmnpqrstuvwxyz"), rounds: old ? old.rounds : ORDER.slice(), used: old ? old.used : {}, ri: -1, qi: -1, plan: [], sc: {}, state: { ph: "lobby" }, born: Date.now() };
}
const save = () => store.set("odg_screen", G);
const base = () => `rooms/${G.code}/`;
const alive = () => Object.entries(players).filter(([, p]) => !p.k).map(([id, p]) => ({ id, ...p }));
const rec = id => G.sc[id] = G.sc[id] || { s: 0, d: 0, st: 0, ok: 0, bad: 0, fast: 0, taps: 0, votes: 0 };
const type = () => G.rounds[G.ri];
const joinURL = () => new URL("./", location.href).href.split("?")[0] + "?r=" + G.code + (params.has("emu") ? "&emu=1" : "");

function pick(t) {
  const n = Math.min(ROUNDS[t].count, BANK[t].length); let used = G.used[t] || [];
  let pool = BANK[t].map((_, i) => i).filter(i => !used.includes(i));
  if (pool.length < n) { used = []; pool = BANK[t].map((_, i) => i); }
  const got = shuffle(pool).slice(0, n); G.used[t] = used.concat(got); return got;
}

async function put(state, withScores) {
  const up = {}; state.nx = label(state.ph); G.state = state; save();
  up.state = state;
  if (withScores) {
    const rk = ranking(); up.scores = {};
    rk.forEach(p => { const r = rec(p.id), o = { s: r.s, d: r.d, r: p.r, st: r.st, k: state.key || "" }; if (r.x) o.x = r.x; if (r.fame) o.fame = true; up.scores[p.id] = o; });
    if (!rk.length) up.scores = null;
  }
  render();
  try { await db.ref(base()).update(up); $("#hint").textContent = ""; } catch (e) { $("#hint").textContent = "Database refused the update. Check that the rules are published."; }
}
function ranking() {
  const l = alive().map(p => ({ ...p, s: rec(p.id).s, d: rec(p.id).d })).sort((a, b) => b.s - a.s || a.n.localeCompare(b.n));
  l.forEach((p, i) => p.r = i && l[i - 1].s === p.s ? l[i - 1].r : i + 1); return l;
}
const lastQ = () => G.qi >= G.plan.length - 1, lastR = () => G.ri >= G.rounds.length - 1;
function label(ph) {
  return { lobby: "Start game", intro: "Go", q: "Lock answers", reveal: lastQ() ? "Show scores" : "Next question", board: lastR() ? "Show the podium" : "Next round", end: "Play again" }[ph];
}

function next() {
  if (busy) return; busy = true; setTimeout(() => busy = false, 350);
  const ph = G.state.ph;
  if (ph === "lobby") { if (!alive().length || !G.rounds.length) return; startRound(0); }
  else if (ph === "intro") ask();
  else if (ph === "q") finish();
  else if (ph === "reveal") lastQ() ? board() : ask();
  else if (ph === "board") lastR() ? podium() : startRound(G.ri + 1);
  else newGame();
}
function skip() { if (["intro", "q", "reveal"].includes(G.state.ph)) board(); }
function newGame() {
  stopAns(); G = fresh(G); db.ref(base() + "ans").off();
  put({ ph: "lobby" }, false); db.ref(base() + "scores").set(null).catch(() => {});
}
function startRound(i) {
  G.ri = i; G.qi = -1; G.plan = pick(type());
  Object.values(G.sc).forEach(r => { r.st = 0; });
  put({ ph: "intro", type: type(), rn: i + 1 }); sfx.intro();
}
function ask() {
  G.qi++; const t = type(), raw = BANK[t][G.plan[G.qi]], key = `${G.gid}_${G.ri}_${G.qi}`;
  const s = { ph: "q", type: t, key, no: `${G.qi + 1}/${G.plan.length}`, t0: Math.round(now() + (t === "tap" ? 4200 : LEAD)), dur: ROUNDS[t].secs * 1000 };
  if (t === "trivia") { s.q = raw[0]; s.o = shuffle(raw.slice(1)); G.ans = s.o.indexOf(raw[1]); }
  if (t === "tf") { s.q = raw[0]; s.o = ["True", "False"]; G.ans = raw[1] ? 0 : 1; }
  if (t === "emoji") { s.q = `Name the ${raw[0].toLowerCase()}`; s.em = raw[1]; s.o = shuffle(raw.slice(2)); G.ans = s.o.indexOf(raw[2]); }
  if (t === "guess") { [s.q, G.ans, s.lo, s.hi, s.u] = raw; }
  if (t === "vote") {
    s.q = raw; let c = alive().filter(p => online[p.id]); if (c.length < 2) c = alive();
    s.cand = c.map(({ id, n, e }) => ({ id, n, e }));
  }
  if (t === "tap") s.q = "Tap Race";
  listen(key); put(s);
}
function stopAns() { if (ansRef) ansRef.off(); ansRef = null; }
function listen(key) {
  stopAns(); answers = {}; taps = {};
  ansRef = db.ref(base() + (type() === "tap" ? "taps/" : "ans/") + key);
  ansRef.on("value", s => { if (type() === "tap") taps = s.val() || {}; else answers = s.val() || {}; live(); });
}

/* ---------- scoring ---------- */
const byRank = r => Math.max(100, 1000 - (r - 1) * 80);
function finish() {
  const s = G.state; if (s.ph !== "q") return;
  if (now() < s.t0) return;                       // nothing to lock yet
  stopAns(); const t = s.type, ids = alive().map(p => p.id), out = { ...s, ph: "reveal" };
  ids.forEach(id => { const r = rec(id); r.d = 0; delete r.x; delete r.fame; });
  const good = ids.filter(id => answers[id] && answers[id].t <= s.t0 + s.dur + GRACE + 500);
  const speed = id => Math.max(0, Math.min(1, 1 - (answers[id].t - s.t0) / s.dur));
  if (s.o) {
    out.a = G.ans; out.n = s.o.map((_, i) => good.filter(id => answers[id].v === i).length);
    ids.forEach(id => {
      const r = rec(id), a = good.includes(id);
      if (a && answers[id].v === G.ans) {
        r.st++; r.ok++; r.fast += speed(id);
        r.d = t === "tf" ? Math.round(300 + 200 * speed(id)) + Math.min(5, r.st - 1) * 100 : Math.round(500 + 500 * speed(id));
      } else { r.st = 0; if (a) r.bad++; }
    });
  } else if (t === "guess") {
    out.a = G.ans; const l = good.filter(id => typeof answers[id].v === "number").map(id => ({ id, v: answers[id].v, off: Math.abs(answers[id].v - G.ans) })).sort((a, b) => a.off - b.off);
    l.forEach((p, i) => { p.r = i && l[i - 1].off === p.off ? l[i - 1].r : i + 1; const r = rec(p.id); r.x = p.r; r.d = byRank(p.r) + (p.off ? 0 : 300); });
    G.gs = l.map(p => ({ id: p.id, v: p.v, r: p.r }));
  } else if (t === "tap") {
    const l = ids.map(id => ({ id, n: Math.min(300, taps[id] || 0) })).filter(p => p.n).sort((a, b) => b.n - a.n);
    l.forEach((p, i) => { p.r = i && l[i - 1].n === p.n ? l[i - 1].r : i + 1; const r = rec(p.id); r.x = p.n; r.taps = Math.max(r.taps, p.n); r.d = byRank(p.r); });
    G.tr = l;
  } else if (t === "vote") {
    const c = {}; good.forEach(id => { const v = answers[id].v; if (v !== id && s.cand.some(x => x.id === v)) c[v] = (c[v] || 0) + 1; });
    const top = Math.max(0, ...Object.values(c)), w = top ? Object.keys(c).filter(k => c[k] === top) : [];
    good.forEach(id => { if (w.includes(answers[id].v)) rec(id).d = 500; });
    Object.entries(c).forEach(([id, n]) => { if (ids.includes(id)) rec(id).votes += n; });
    w.forEach(id => { if (ids.includes(id)) { const r = rec(id); r.d += 300; r.fame = true; } });
    out.wn = w.map(id => s.cand.find(x => x.id === id).n).join(" and ");
    G.vt = Object.entries(c).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([id, n]) => ({ ...s.cand.find(x => x.id === id), v: n, w: n === top }));
    delete out.cand; out.cand = s.cand;
  }
  ids.forEach(id => { const r = rec(id); r.s += r.d; });
  put(out, true); sfx.reveal(); if (t === "tap") confetti(90);
}
function board() { stopAns(); put({ ph: "board", type: type(), rn: G.ri + 1 }, true); }
function podium() {
  const l = alive().map(p => ({ ...p, ...rec(p.id) })), aw = {}, list = [];
  const give = (title, icon, f, why) => {
    const c = l.filter(p => !aw[p.id] && f(p) > 0).sort((a, b) => f(b) - f(a))[0];
    if (c) { aw[c.id] = title; list.push({ title, icon, n: c.n, e: c.e, why: why(c) }); }
  };
  give("Fastest Thumb", "👆", p => p.taps, p => `${p.taps} taps in 10 seconds`);
  give("Room Celebrity", "👑", p => p.votes, p => `${p.votes} votes from the crowd`);
  give("Confidently Wrong", "🙈", p => p.bad, p => `${p.bad} wrong answers, zero doubt`);
  give("Quick Draw", "⚡", p => p.ok >= 3 ? p.fast / p.ok : 0, () => "fastest correct answers");
  G.aw = list; put({ ph: "end", aw }, true); sfx.win(); setTimeout(() => confetti(260), 1800);
}

/* ---------- drawing ---------- */
const qr = u => { const q = qrcode(0, "M"); q.addData(u); q.make(); return q.createSvgTag({ cellSize: 4, margin: 2, scalable: true }); };
const who = id => players[id] || { n: "?", e: "👻" };
function render() {
  const s = G.state, inf = INFO[s.type] || {};
  document.body.dataset.t = s.ph === "lobby" || s.ph === "end" ? "" : s.type || "";
  $("#tl").textContent = s.ph === "lobby" || s.ph === "end" ? "Open Day Games" : `${inf.icon} ${inf.name} ${s.no || ""}`;
  $("#tr").innerHTML = s.ph === "lobby" ? "" : `<span class="tag">Join late? Code ${G.code}</span>`;
  $("#next").textContent = s.nx || label(s.ph); $("#skip").hidden = !["intro", "q", "reveal"].includes(s.ph);
  cancelAnimationFrame(loop);
  if (s.ph === "lobby") {
    main.innerHTML = `<div class="lobby"><div class="join card"><div class="qr">${qr(joinURL())}</div><div class="big">${G.code}</div><div class="url">${esc(joinURL().replace(/^https?:\/\//, "").split("?")[0])}</div></div>
      <div><h1>Scan, pick a face, play</h1><div class="picks">${ORDER.map(t => `<button data-r="${t}" aria-pressed="${G.rounds.includes(t)}">${INFO[t].icon} ${INFO[t].name}</button>`).join("")}</div><h2 id="cnt" style="margin-top:.7em"></h2><div class="crowd"></div></div></div>`;
    main.querySelectorAll("[data-r]").forEach(b => b.onclick = () => { const t = b.dataset.r; G.rounds = ORDER.filter(x => x === t ? !G.rounds.includes(t) : G.rounds.includes(x)); save(); b.setAttribute("aria-pressed", G.rounds.includes(t)); });
    crowd();
  } else if (s.ph === "intro") main.innerHTML = `<div class="tag big">Round ${s.rn} of ${G.rounds.length}</div><div class="icon pop">${inf.icon}</div><h1>${inf.name}</h1><h2 style="font-size:2em">${inf.how}</h2>`;
  else if (s.ph === "q") drawQ(s);
  else if (s.ph === "reveal") drawReveal(s);
  else if (s.ph === "board") {
    const l = ranking();
    main.innerHTML = `<h1 style="font-size:3.6em">Leaderboard</h1><div class="board">${l.slice(0, 7).map((p, i) => `<div class="row card pop" style="animation-delay:${i * .07}s"><span class="big">${p.r}</span><span>${esc(p.e)} ${esc(p.n)}</span><em>${fmt(p.s)}</em></div>`).join("")}</div>${l.length > 7 ? `<div class="names">Everyone else: check your phone for your rank</div>` : ""}`;
  } else {
    const l = ranking(), slot = [[1, "9em", 1.0], [0, "13em", 1.8], [2, "6.5em", .3]];
    main.innerHTML = `<div class="podium">${slot.map(([i, hgt, dl]) => l[i] ? `<div class="pop" style="animation-delay:${dl}s"><span class="face">${esc(l[i].e)}</span><b>${esc(l[i].n)}</b><section class="blk" style="height:calc(${hgt} / 3)">${["🥇", "🥈", "🥉"][i]}<small>${fmt(l[i].s)}</small></section></div>` : "").join("")}</div>
      <div class="awards">${(G.aw || []).map((a, i) => `<div class="card pop" style="animation-delay:${2.6 + i * .4}s"><b>${a.icon} ${a.title}</b>${esc(a.e)} ${esc(a.n)}: ${esc(a.why)}</div>`).join("")}</div>`;
  }
}
function crowd() {
  const l = alive(), c = $(".crowd"); if (!c) return;
  $("#cnt").textContent = l.length ? `${l.length} ${l.length === 1 ? "player" : "players"} in` : "Waiting for the first player";
  c.innerHTML = l.map(p => `<button class="chip" data-id="${esc(p.id)}" title="Remove player">${esc(p.e)} ${esc(p.n)}</button>`).join("");
  c.querySelectorAll("button").forEach(b => b.onclick = () => { if (confirm("Remove " + b.textContent + "?")) kick(b.dataset.id); });
}
const tiles = (s, done) => `<div class="grid">${s.o.map((o, i) => `<div class="a${s.type === "tf" ? (i ? 0 : 3) : i} ${done ? (i === s.a ? "yes" : "no") : ""}"><i>${s.type === "tf" ? "" : SHAPES[i]}</i><span>${esc(o)}</span>${done ? `<em>${i === s.a ? "✓ " : ""}${s.n[i]}</em>` : ""}</div>`).join("")}</div>`;
const clock = `<div class="clock"><span class="big" id="sec"></span><div class="bar"><b></b></div><span class="cnt" id="got"></span></div>`;
const title = s => `<h2>${s.type === "vote" ? "Who is most likely to " + esc(s.q) + "?" : esc(s.q)}</h2>`;

function drawQ(s) {
  let mid = "";
  if (s.type === "tap") {
    const l = alive(), rows = l.length > 36 ? Math.ceil(l.length / 4) : l.length > 16 ? Math.ceil(l.length / 3) : l.length > 8 ? Math.ceil(l.length / 2) : l.length;
    mid = `<h1 id="cd" style="font-size:3.4em">Thumbs ready</h1><div class="lanes" style="grid-template-rows:repeat(${rows},auto)">${l.map(p => `<div class="lane" data-id="${esc(p.id)}"><b></b><span>${esc(p.e)} ${esc(p.n)}</span><em>0</em></div>`).join("")}</div>`;
  } else {
    mid = title(s) + (s.em ? `<div class="emo"></div>` : "") + (s.o ? `<div id="late" style="width:100%"></div>` : s.type === "guess" ? `<div class="icon">🎯</div><div class="names">Slide on your phone, then lock it in</div>` : `<div class="icon">👀</div><div class="names">Vote on your phone. No voting for yourself.</div>`);
  }
  main.innerHTML = clock + mid; lastTick = 0; let opened = false, shown = 0;
  const step = () => {
    if (G.state !== s) return;
    const n = now(), el = n - s.t0, left = s.dur - el;
    if (el >= 0 && !opened) { opened = true; sfx.go(); const x = $("#late"); if (x) x.innerHTML = tiles(s); }
    $("#sec").textContent = el < 0 ? "" : Math.max(0, Math.ceil(left / 1000));
    $(".bar b").style.transform = `scaleX(${el < 0 ? 1 : Math.max(0, left / s.dur)})`;
    if (s.type === "tap") {
      const t = el < 0 ? (el > -3000 ? Math.ceil(-el / 1000) : "Thumbs ready") : left > 0 ? "TAP!" : "Stop!";
      if ($("#cd").textContent !== String(t)) { $("#cd").textContent = t; if (el < 0 && el > -3000) sfx.tick(); }
    }
    if (s.em && el > -1500) {
      const want = Math.min(s.em.length, 1 + Math.floor((el + 1500) / 2000));
      while (shown < want) { $(".emo").insertAdjacentHTML("beforeend", `<span class="pop">${s.em[shown++]}</span>`); sfx.join(); }
    }
    const sec = Math.ceil(left / 1000); if (el > 0 && sec <= 5 && sec > 0 && sec !== lastTick) { lastTick = sec; sfx.tick(); }
    if (left < -GRACE) return finish();
    loop = requestAnimationFrame(step);
  };
  live(); step();
}
// Browsers pause animation in background tabs, so a plain timer backs up the clock.
setInterval(() => { const s = G && G.state; if (s && s.ph === "q" && now() > s.t0 + s.dur + GRACE + 300) finish(); }, 500);

function live() {
  const s = G.state; if (s.ph !== "q") return;
  if (s.type === "tap") {
    const top = Math.max(60, ...Object.values(taps));
    document.querySelectorAll(".lane").forEach(l => { const n = taps[l.dataset.id] || 0; l.querySelector("b").style.width = n / top * 100 + "%"; l.querySelector("em").textContent = n; });
    $("#got").textContent = ""; return;
  }
  const on = alive().filter(p => online[p.id]), got = Object.keys(answers).length;
  const g = $("#got"); if (g) g.textContent = `${got} of ${Math.max(on.length, got)} in`;
  if (on.length && on.every(p => answers[p.id]) && now() > s.t0) setTimeout(() => { if (G.state === s) finish(); }, 600);
}

function drawReveal(s) {
  const top = l => l.length ? `<div class="names">${l.join(" &nbsp; ")}</div>` : "";
  if (s.o) {
    const fast = alive().filter(p => rec(p.id).d > 0).sort((a, b) => rec(b.id).d - rec(a.id).d).slice(0, 3);
    main.innerHTML = title(s) + (s.em ? `<div class="emo" style="font-size:5em">${s.em.map(e => `<span>${e}</span>`).join("")}</div>` : "") + tiles(s, true) + (fast.length ? top(["Best:"].concat(fast.map(p => `${esc(p.e)} ${esc(p.n)} +${rec(p.id).d}`))) : `<div class="names">Nobody got it. Impressive.</div>`);
  } else if (s.type === "guess") {
    const pos = v => (v - s.lo) / (s.hi - s.lo) * 100, l = G.gs || [], cols = {}, u = s.u ? " " + esc(s.u) : "", f = v => s.u ? fmt(v) : v;
    main.innerHTML = title(s) + `<h1 class="pop">${f(s.a)}${u}</h1><div class="line"><div class="ans" style="left:${pos(s.a)}%"></div>${l.map(p => { const b = Math.round(pos(p.v) / 2.6), y = cols[b] = (cols[b] || 0) + 1; return `<span class="p pop" style="left:${pos(p.v)}%;bottom:${(y - 1) * 1.25}em">${esc(who(p.id).e)}</span>`; }).join("")}<span class="lab" style="left:0">${f(s.lo)}</span><span class="lab" style="left:100%">${f(s.hi)}</span></div>` +
      (l.length ? top(l.slice(0, 3).map((p, i) => `${["🥇", "🥈", "🥉"][i]} ${esc(who(p.id).n)} (${f(p.v)})`)) : `<div class="names">No guesses this time</div>`);
  } else if (s.type === "tap") {
    main.innerHTML = `<h1>Thumb of the day</h1><div class="board">${(G.tr || []).slice(0, 6).map((p, i) => `<div class="row card pop" style="animation-delay:${i * .1}s"><span class="big">${p.r}</span><span>${esc(who(p.id).e)} ${esc(who(p.id).n)}</span><em>${p.n} taps</em></div>`).join("") || "<h2>Nobody tapped?</h2>"}</div>`;
  } else {
    main.innerHTML = title(s) + `<div class="board">${(G.vt || []).map((p, i) => `<div class="row card pop" style="animation-delay:${i * .12}s"><span class="big">${p.w ? "👑" : ""}</span><span>${esc(p.e)} ${esc(p.n)}</span><em>${p.v} ${p.v === 1 ? "vote" : "votes"}</em></div>`).join("") || "<h2>No votes. Very diplomatic.</h2>"}</div>`;
  }
}

/* ---------- controls ---------- */
function kick(id) { const p = players[id]; if (p) db.ref(base() + "players/" + id).set({ n: p.n, e: p.e, k: true }); }
$("#next").onclick = e => { e.target.blur(); next(); }; $("#skip").onclick = skip;
$("#mute").onclick = () => { muted = !muted; $("#mute").textContent = muted ? "Sound off" : "Sound on"; };
$("#full").onclick = () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
$("#newg").onclick = () => { if (confirm("Start over? Scores reset, players stay in.")) newGame(); };
$("#remote").onclick = () => {
  const u = new URL("host.html" + (params.has("emu") ? "?emu=1" : ""), location.href).href + `#r=${G.code}&k=${G.key}`, m = $(".modal");
  m.innerHTML = `<div class="card"><h2>Host remote</h2><p>Scan with your phone to control the game. Do this before guests arrive: anyone who scans it can control the game too.</p><div class="qr">${qr(u)}</div><button>Close</button></div>`;
  m.dataset.u = u; m.hidden = false; m.querySelector("button").onclick = () => { m.hidden = true; m.innerHTML = ""; };
};
addEventListener("keydown", e => {
  if (e.target.tagName === "BUTTON" && (e.key === " " || e.key === "Enter")) return;
  if ([" ", "ArrowRight", "PageDown", "Enter"].includes(e.key) && !e.repeat) { e.preventDefault(); next(); }
});

/* ---------- start ---------- */
function boot() {
  const old = store.get("odg_screen"); G = old && Date.now() - old.born < 12 * 3600e3 ? old : fresh();
  let first = true, count = 0;
  db.ref(base() + "players").on("value", s => {
    players = s.val() || {}; const n = alive().length; if (!first && n > count && G.state.ph === "lobby") sfx.join(); count = n;
    if (first) { first = false; render(); if (G.state.ph === "q") listen(G.state.key); }
    if (G.state.ph === "lobby") crowd();
  }, () => { $("#hint").textContent = "Database is locked. Publish the rules in Firebase, then refresh."; });
  db.ref(base() + "online").on("value", s => { online = s.val() || {}; live(); });
  let seen = null, init = true;
  db.ref("cmd/" + G.key).on("value", s => {
    const c = s.val(); if (init) { init = false; seen = c && c.id; return; }
    if (!c || c.id === seen) return; seen = c.id;
    if (c.a === "next") next(); if (c.a === "skip") skip(); if (c.a === "kick") kick(c.x);
  });
  put(G.state);
}
boot();
