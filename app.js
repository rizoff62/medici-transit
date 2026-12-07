const sample = `<[Вп]-9к-10п>

<[Дп]-7с-Дкп>

<[7п]>

<[8п]-8с-[6п]>

<10кп-Пп>

<[10с]>

<Вкр-[Пс]>

<[6с]-[Дкр]-Ап-[Дс]>

<Пкр-[9с]>

<[9п]-6кп-[9кр]>

<[Акр]-Ас-[Пкп]-8кр-[Акп]>

<7кп-8кп>

<[6кр]-[10кр]-Вс-7кр>

<Вкп>`;
const STORAGE_KEY = "medici-transit-demo-v1";
let groups = [];
let completed = new Set();
let currentChain = sample;

const $ = id => document.getElementById(id);
function parseChain(source) {
  const cleaned = source.trim();
  const matches = [...cleaned.matchAll(/<([^<>]+)>/g)];
  if (!matches.length) throw new Error("Не откривам транзити във формат <карта-карта>.");
  return matches.map(m => m[1].split("-").map(x => x.trim()).filter(Boolean));
}
function cardKey(groupIndex, cardIndex, value) { return `${groupIndex}:${cardIndex}:${value}`; }
function render() {
  const root = $("transits");
  root.innerHTML = "";
  let total = 0, done = 0;
  groups.forEach((group, gi) => {
    const row = document.createElement("section");
    row.className = "transit";
    const head = document.createElement("div");
    head.className = "transit-head";
    const label = document.createElement("strong");
    label.textContent = `ТРАНЗИТ ${String(gi + 1).padStart(2, "0")}`;
    const stat = document.createElement("span");
    const rowDone = group.filter((v, ci) => completed.has(cardKey(gi, ci, v))).length;
    stat.textContent = `${rowDone} / ${group.length}`;
    head.append(label, stat);
    const cards = document.createElement("div");
    cards.className = "cards";
    group.forEach((value, ci) => {
      total++;
      const key = cardKey(gi, ci, value);
      const isDone = completed.has(key);
      if (isDone) done++;
      const button = document.createElement("button");
      button.type = "button";
      button.className = "card" + (value.startsWith("[") && value.endsWith("]") ? " static" : "") + (isDone ? " done" : "");
      button.setAttribute("aria-pressed", isDone ? "true" : "false");
      button.title = value.startsWith("[") ? "Статична карта" : "Карта в транзита";
      const face = document.createElement("span");
      face.className = "face";
      face.textContent = value;
      button.append(face);
      button.addEventListener("click", () => {
        if (completed.has(key)) completed.delete(key); else completed.add(key);
        save();
        render();
      });
      cards.append(button);
    });
    row.append(head, cards);
    root.append(row);
  });
  $("count").textContent = `${done} / ${total}`;
  $("bar").style.width = total ? `${done / total * 100}%` : "0%";
}
function save() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ chain: currentChain, completed: [...completed] }));
}
function loadChain(source) {
  const parsed = parseChain(source);
  currentChain = source.trim();
  groups = parsed;
  completed = new Set();
  save();
  render();
  $("chainInput").value = "";
}
function restore() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved && saved.chain) {
      currentChain = saved.chain;
      groups = parseChain(saved.chain);
      completed = new Set(saved.completed || []);
      return;
    }
  } catch (_) {}
  groups = parseChain(sample);
}
$("loadBtn").addEventListener("click", () => {
  try { loadChain($("chainInput").value); }
  catch (e) { alert(e.message); }
});
$("resetBtn").addEventListener("click", () => {
  if (confirm("Да изчистя ли всички отметки, без да променям веригата?")) {
    completed.clear(); save(); render();
  }
});

// QR scanner: uses the browser's native detector when available.
let stream = null, scanTimer = null;
$("scanBtn").addEventListener("click", async () => {
  const panel = $("scanner");
  panel.classList.remove("hidden");
  if (!("BarcodeDetector" in window)) {
    $("scanMessage").textContent = "Този браузър няма вграден QR скенер. Постави текста от QR кода в полето „Или постави верига“.";
    return;
  }
  try {
    const detector = new BarcodeDetector({ formats: ["qr_code"] });
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
    $("video").srcObject = stream;
    await $("video").play();
    $("scanMessage").textContent = "Насочи камерата към QR кода.";
    scanTimer = setInterval(async () => {
      try {
        const codes = await detector.detect($("video"));
        if (codes.length && codes[0].rawValue) {
          stopScanner();
          loadChain(codes[0].rawValue);
          $("scanMessage").textContent = "Веригата е заредена.";
        }
      } catch (_) {}
    }, 350);
  } catch (e) {
    $("scanMessage").textContent = "Не успях да отворя камерата. Провери разрешението за камера и HTTPS връзката.";
  }
});
function stopScanner() {
  if (scanTimer) clearInterval(scanTimer);
  scanTimer = null;
  if (stream) stream.getTracks().forEach(t => t.stop());
  stream = null;
  $("video").srcObject = null;
}
$("stopScan").addEventListener("click", () => { stopScanner(); $("scanner").classList.add("hidden"); });
restore();
render();
if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
  navigator.serviceWorker.register("./service-worker.js").catch(() => {});
}
