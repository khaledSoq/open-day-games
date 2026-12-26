const firebaseConfig = {
  apiKey: "AIzaSyD5mn4NaVJAFrV-LvMksF1gpz7KehGfve4",
  authDomain: "open-day-games.firebaseapp.com",
  databaseURL: "https://open-day-games-default-rtdb.europe-west1.firebasedatabase.app",
  projectId: "open-day-games",
  storageBucket: "open-day-games.firebasestorage.app",
  messagingSenderId: "208571300394",
  appId: "1:208571300394:web:b1b53b9eda48b7ba04a153"
};
firebase.initializeApp(firebaseConfig);
const db = firebase.database();
const params = new URLSearchParams(location.search);
// Local testing only: talk to the emulator instead of the live database.
if (params.has("emu") && location.hostname === "localhost") db.useEmulator("localhost", 9000);

let clockOffset = 0;
db.ref(".info/serverTimeOffset").on("value", s => { clockOffset = s.val() || 0; });
const now = () => Date.now() + clockOffset;

const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const rand = (n, abc) => Array.from(crypto.getRandomValues(new Uint32Array(n)), x => abc[x % abc.length]).join("");
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
};
const fmt = n => Number(n).toLocaleString("en-US");
const SHAPES = ["▲", "◆", "●", "■"];
const INFO = {
  trivia: { name: "Speed Trivia", icon: "⚡", how: "Four answers, one is right. Faster is worth more." },
  tf:     { name: "True or False Blitz", icon: "🤥", how: "Rapid fire. Build a streak for bonus points." },
  emoji:  { name: "Emoji Puzzle", icon: "🧩", how: "Emojis appear one by one. Name the movie, place or phrase." },
  guess:  { name: "Closest Guess", icon: "🎯", how: "Slide to a number and lock it in. Nearest wins." },
  tap:    { name: "Tap Race", icon: "👆", how: "Ten seconds. Tap like your phone owes you money." },
  vote:   { name: "Most Likely To", icon: "👀", how: "Vote for someone in the room. Match the crowd to score." }
};
function showOffline(el) {
  let t;
  db.ref(".info/connected").on("value", s => {
    clearTimeout(t);
    if (s.val()) el.hidden = true; else t = setTimeout(() => { el.hidden = false; }, 3000);
  });
}
async function keepAwake() {
  try { await navigator.wakeLock.request("screen"); } catch (e) {}
}
document.addEventListener("visibilitychange", () => { if (!document.hidden) keepAwake(); });
