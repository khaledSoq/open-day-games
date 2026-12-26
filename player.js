const FACES = ["🦊","🐸","🦁","🐼","🦄","🐙","🐪","🦉","🐧","🦖","🐝","🦈","👻","🤖","👽","🤠","🥷","🧙‍♂️","🍕","🍩","🌮","🥑","🚀","🔥"];
const main = $("main"), body = document.body, wrap = $(".phone");
const pid = store.get("odg_pid") || "p" + rand(10, "abcdefghjkmnpqrstuvwxyz23456789"); store.set("odg_pid", pid);
let room = null, me = store.get("odg_me") || { n: "", e: FACES[Math.floor(Math.random() * FACES.length)] };
let st = null, score = null, joined = false, sent = {}, drawn = "", taps = 0, tick = null, guess = null, refs = [];
showOffline($(".offline"));

function joinForm(err) {
  drawn = "join"; body.dataset.t = ""; body.className = ""; $(".me").hidden = true; wrap.classList.remove("scroll");
  const pre = (params.get("r") || "").toUpperCase().slice(0, 4);
  main.innerHTML = `<h1>Open Day Games</h1>
    <input type="text" id="code" maxlength="4" placeholder="CODE" aria-label="Room code" autocomplete="off" value="${esc(pre)}" ${pre.length === 4 && !err ? "hidden" : ""}>
    <input type="text" id="name" maxlength="12" placeholder="Your nickname" aria-label="Nickname" autocomplete="off" value="${esc(me.n)}">
    <div class="faces">${FACES.map(f => `<button type="button" aria-pressed="${f === me.e}">${f}</button>`).join("")}</div>
    <p role="alert">${err ? `<b>${esc(err)}</b>` : ""}</p><button class="go" id="join">Let me in</button>`;
  main.querySelectorAll(".faces button").forEach(b => b.onclick = () => {
    me.e = b.textContent; main.querySelectorAll(".faces button").forEach(x => x.setAttribute("aria-pressed", x === b));
  });
  $("#join").onclick = join;
  $("#name").onkeydown = e => { if (e.key === "Enter") join(); };
}
const msg = t => { const p = main.querySelector("[role=alert]"); if (p) p.innerHTML = `<b>${esc(t)}</b>`; };

async function join() {
  const code = $("#code").value.trim().toUpperCase(), n = $("#name").value.trim().slice(0, 12);
  if (!/^[A-Z]{4}$/.test(code)) { $("#code").hidden = false; return msg("Type the 4 letter code from the big screen."); }
  if (!n) return msg("Pick a nickname first.");
  $("#join").disabled = true; $("#join").textContent = "Joining...";
  const slow = setTimeout(() => msg("Still trying. If this lasts, switch between Wi-Fi and mobile data."), 7000);
  try {
    const s = await db.ref(`rooms/${code}/state`).get();
    if (!s.exists()) throw Error("No game with that code. Check the big screen.");
    const p = await db.ref(`rooms/${code}/players/${pid}`).get();
    if (p.exists() && p.val().k) throw Error("The host removed you from this game.");
    me.n = n; store.set("odg_me", me);
    await db.ref(`rooms/${code}/players/${pid}`).set({ n, e: me.e });
    store.set("odg_room", code); enter(code);
  } catch (e) {
    const known = /^(No game|The host)/.test(e.message);
    $("#code").hidden = false; $("#join").disabled = false; $("#join").textContent = "Let me in";
    msg(known ? e.message : "Could not connect. Try again, or switch between Wi-Fi and mobile data.");
  } finally { clearTimeout(slow); }
}

function on(path, fn) { const r = db.ref(path); r.on("value", fn); refs.push(r); return r; }
function enter(code) {
  room = code; joined = true; drawn = ""; keepAwake();
  const base = `rooms/${code}/`, online = db.ref(base + "online/" + pid);
  on(".info/connected", s => { if (s.val() && joined) { online.onDisconnect().remove(); online.set(true); } });
  on(base + "scores/" + pid, s => { score = s.val(); draw(); });
  on(base + "players/" + pid, s => { if (!s.exists() || s.val().k) leave("The host removed you from this game."); });
  on(base + "state", s => { st = s.val(); if (!st) return leave("That game has ended."); draw(); });
}
function leave(why) {
  if (!joined) return;
  joined = false; refs.forEach(r => r.off()); refs = []; clearInterval(tick);
  db.ref(`rooms/${room}/online/${pid}`).remove(); store.set("odg_room", null); joinForm(why);
}

function send(v) {
  if (sent[st.key] !== undefined) return;
  const key = st.key; sent[key] = v;
  db.ref(`rooms/${room}/ans/${key}/${pid}`).set({ v, t: firebase.database.ServerValue.TIMESTAMP }).catch(() => {});
  if (navigator.vibrate) navigator.vibrate(30);
  draw();
}
const page = (h, cls = "") => { body.className = cls; main.innerHTML = h; };
const timerBar = () => `<div class="bar"><b></b></div>`;

function draw() {
  if (!joined || !st) return;
  const mine = sent[st.key], open = st.ph === "q" && now() >= st.t0;
  body.dataset.t = st.ph === "lobby" || st.ph === "end" ? "" : st.type || "";
  const m = $(".me"); m.hidden = false;
  m.innerHTML = `<span>${esc(me.e)} ${esc(me.n)}</span><span>${fmt(score ? score.s : 0)} pts</span>`;
  const id = [st.ph, st.key, open, mine !== undefined, ["reveal", "board", "end"].includes(st.ph) ? JSON.stringify(score) : ""].join("|");
  if (id === drawn) return; drawn = id;
  clearInterval(tick); wrap.classList.toggle("scroll", st.ph === "q" && st.type === "vote" && open && mine === undefined);
  const inf = INFO[st.type] || {};
  if (st.ph === "lobby") return page(`<div class="huge pop">${esc(me.e)}</div><h1>You're in!</h1><p>Find yourself on the big screen. The game starts soon.</p>`);
  if (st.ph === "intro") return page(`<div class="huge pop">${inf.icon}</div><h1>${inf.name}</h1><p>${inf.how}</p>`);
  if (st.ph === "q") return question(open, mine);
  if (st.ph === "reveal") return reveal(mine);
  if (st.ph === "board") return page(`<div class="huge pop">${esc(me.e)}</div><h1>${score ? "You're " + ord(score.r) : "Hang tight"}</h1><p>${score ? `${fmt(score.s)} points so far.` : "You'll score in the next round."}</p>`);
  if (st.ph === "end") {
    const r = score ? score.r : 0;
    page(`<div class="huge pop">${r && r <= 3 ? ["🥇", "🥈", "🥉"][r - 1] : esc(me.e)}</div><h1>${r === 1 ? "You won it all!" : r ? "You finished " + ord(r) : "Thanks for playing"}</h1><p>${score ? fmt(score.s) + " points." : ""} ${st.aw && st.aw[pid] ? `<br><b>Your award: ${esc(st.aw[pid])}</b>` : ""}</p>`);
  }
}
const ord = n => n + (["th", "st", "nd", "rd"][(n % 100 >> 3 ^ 1) && n % 10] || "th");

function question(open, mine) {
  if (!open) {
    page(`${st.type === "tap" ? `<div class="huge">👆</div><h1 id="cd">Get ready</h1><p>Tap as fast as you can when the button appears.</p>` : `<h2>${esc(st.q)}</h2><p>Get ready...</p>`}`);
    tick = setInterval(() => {
      const l = st.t0 - now(); if (l <= 0) { clearInterval(tick); draw(); }
      else if (st.type === "tap" && l < 3000) $("#cd").textContent = Math.ceil(l / 1000);
    }, 50);
    return;
  }
  if (st.type === "tap") return tapper();
  if (mine !== undefined) {
    const said = st.type === "vote" ? (st.cand.find(c => c.id === mine) || {}).n : st.type === "guess" ? fmtG(mine) : st.o[mine];
    return page(`<div class="huge pop">🔒</div><h1>Locked in</h1><p>You said <b>${esc(said)}</b>.</p>`);
  }
  if (st.type === "guess") {
    if (!guess || guess.k !== st.key) guess = { k: st.key, v: Math.round((st.lo + st.hi) / 2), touched: false };
    page(`${timerBar()}<h2>${esc(st.q)}</h2><div class="val big"></div>
      <input type="range" aria-label="Your guess" min="${st.lo}" max="${st.hi}" value="${guess.v}">
      <div class="nudge"><button aria-label="One less">- 1</button><button aria-label="One more">+ 1</button></div><button class="go">Lock it in</button>`);
    const show = () => { $(".val").innerHTML = `${fmtG(guess.v, 1)}<small>${esc(st.u || "")}</small>`; $("input").value = guess.v; };
    $("input").oninput = e => { guess.v = +e.target.value; guess.touched = true; show(); };
    main.querySelectorAll(".nudge button").forEach((b, i) => b.onclick = () => { guess.v = Math.min(st.hi, Math.max(st.lo, guess.v + (i ? 1 : -1))); guess.touched = true; show(); });
    $(".go").onclick = () => send(guess.v); show();
  } else if (st.type === "vote") {
    page(`${timerBar()}<h2>Most likely to ${esc(st.q)}?</h2><div class="ppl">${st.cand.filter(c => c.id !== pid).map(c => `<button data-v="${esc(c.id)}">${esc(c.e)} ${esc(c.n)}</button>`).join("")}</div>`);
    main.querySelectorAll(".ppl button").forEach(b => b.onclick = () => send(b.dataset.v));
  } else {
    const tf = st.type === "tf";
    page(`${timerBar()}<h2>${esc(st.q)}</h2><div class="${tf ? "tf" : "opts"}">${st.o.map((o, i) => `<button class="a${tf ? (i ? 0 : 3) : i}">${tf ? "" : `<i>${SHAPES[i]}</i>`}<span>${esc(o)}</span></button>`).join("")}</div>`);
    main.querySelectorAll(".tf button, .opts button").forEach((b, i) => b.onclick = () => send(i));
  }
  const s = st, bar = $(".bar b");
  tick = setInterval(() => {
    const l = s.t0 + s.dur - now(); bar.style.transform = `scaleX(${Math.max(0, l / s.dur)})`;
    if (l < 250 && s.type === "guess" && guess.touched && sent[s.key] === undefined) send(guess.v);
    if (l <= 0) { clearInterval(tick); main.querySelectorAll("button").forEach(b => b.disabled = true); }
  }, 100);
}
const fmtG = n => st.u ? fmt(n) : String(n);

function tapper() {
  taps = 0; let last = -1; const s = st, ref = db.ref(`rooms/${room}/taps/${s.key}/${pid}`);
  page(`<button id="tapper">0<span>TAP TAP TAP</span></button>`);
  const b = $("#tapper"), live = () => now() < s.t0 + s.dur;
  b.addEventListener("pointerdown", e => { e.preventDefault(); if (!live()) return; taps++; b.firstChild.data = taps; if (navigator.vibrate) navigator.vibrate(8); });
  b.addEventListener("contextmenu", e => e.preventDefault());
  tick = setInterval(() => {
    if (taps !== last) { last = taps; ref.set(taps).catch(() => {}); }
    if (!live()) { clearInterval(tick); page(`<div class="huge pop">😮‍💨</div><h1>${taps} taps</h1><p>Shake out that thumb.</p>`); }
  }, 250);
}

function reveal(mine) {
  const sc = score && score.k === st.key ? score : null, d = sc ? sc.d : 0;
  let h, cls = d > 0 ? "good" : "bad", icon = d > 0 ? "🎉" : "🙈";
  if (st.type === "tap") h = sc && sc.x ? `${sc.x} taps` : "No taps?";
  else if (mine === undefined) { h = "Too slow!"; icon = "🐌"; }
  else if (st.type === "guess") h = sc && sc.x ? `${ord(sc.x)} closest` : "Counting...";
  else if (st.type === "vote") h = d > 0 ? "You read the room" : "Nobody agrees with you";
  else h = d > 0 ? "Correct!" : "Nope!";
  let sub = "";
  if (st.type === "guess") sub = `The answer was <b>${fmtG(st.a)} ${esc(st.u || "")}</b>.`;
  else if (st.type === "vote") sub = `The crowd picked <b>${esc(st.wn || "nobody")}</b>.`;
  else if (st.o) sub = `It was <b>${esc(st.o[st.a])}</b>.`;
  page(`<div class="huge pop">${icon}</div><h1>${h}</h1><p>${sub}</p><h2>+${fmt(d)}</h2>${sc && sc.st > 1 ? `<p>🔥 ${sc.st} in a row</p>` : ""}${sc && sc.fame ? `<p>👑 The room chose you!</p>` : ""}`, cls);
}

const prev = store.get("odg_room"), want = (params.get("r") || "").toUpperCase();
joinForm();
if (prev && (!want || want === prev) && me.n) {
  Promise.all([db.ref(`rooms/${prev}/players/${pid}`).get(), db.ref(`rooms/${prev}/state`).get()])
    .then(([p, s]) => { if (!joined && p.exists() && !p.val().k && s.exists()) enter(prev); }).catch(() => {});
}
