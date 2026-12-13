// 교인 전용 앨범 사진 불러오기
// 저장소에는 암호화된 사진(album-enc/경로.bin)만 있고, 푸는 열쇠는 Firestore
// albumKeys/current 문서에 있습니다. 이 문서는 firestore.rules 에서 앨범 공개 범위
// (관리자 페이지 설정)에 맞는 사람만 읽을 수 있습니다.
import { db } from "./firebase-init.js";
import { doc, getDoc } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

const MIME = { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", gif: "image/gif" };
let keyPromise = null;

function getKey() {
  if (!keyPromise) {
    keyPromise = getDoc(doc(db, "albumKeys", "current")).then(function (snap) {
      const b64 = snap.exists() && snap.data().key;
      if (!b64) throw new Error("앨범 열쇠가 없습니다");
      const raw = Uint8Array.from(atob(String(b64).trim()), (c) => c.charCodeAt(0));
      return crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["decrypt"]);
    });
    keyPromise.catch(function () { keyPromise = null; });
  }
  return keyPromise;
}

// 동시에 너무 많이 받지 않도록 6개씩만
const MAX_ACTIVE = 6;
let active = 0;
const queue = [];
function limited(fn) {
  return new Promise(function (res, rej) {
    queue.push(function () {
      active++;
      fn().then(res, rej).finally(function () { active--; next(); });
    });
    next();
  });
}
function next() { while (active < MAX_ACTIVE && queue.length) queue.shift()(); }

// path 예: "history/001/01.jpg", "thumbs/history/001/01.webp"
async function fetchBlob(path) {
  const key = await getKey();
  const resp = await fetch("album-enc/" + encodeURI(path) + ".bin");
  if (!resp.ok) throw new Error("사진을 받지 못했습니다: " + path);
  const buf = await resp.arrayBuffer();
  const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: buf.slice(0, 12) }, key, buf.slice(12));
  const ext = (path.split(".").pop() || "").toLowerCase();
  return new Blob([plain], { type: MIME[ext] || "application/octet-stream" });
}

// 썸네일은 화면에 있는 동안 계속 쓰므로 주소를 보관
const thumbUrls = new Map();
// 원본은 최근 것 몇 장만 보관(메모리 절약)
const fullUrls = new Map();
const FULL_KEEP = 12;

function blob(path) { return limited(function () { return fetchBlob(path); }); }

function url(path) {
  const cache = path.startsWith("thumbs/") ? thumbUrls : fullUrls;
  if (cache.has(path)) return cache.get(path);
  const p = blob(path).then(function (b) { return URL.createObjectURL(b); });
  cache.set(path, p);
  p.catch(function () { cache.delete(path); });
  if (cache === fullUrls && fullUrls.size > FULL_KEEP) {
    const oldest = fullUrls.keys().next().value;
    const op = fullUrls.get(oldest);
    fullUrls.delete(oldest);
    op.then(function (u) { setTimeout(function () { URL.revokeObjectURL(u); }, 30000); }, function () {});
  }
  return p;
}

window.albumLoader = { url, blob };

let started = false;
export function startAlbum() {
  if (started) return;
  started = true;
  const imgs = document.querySelectorAll("#albumGrid img[data-thumb]");
  function load(img) {
    if (img.dataset.loaded) return;
    img.dataset.loaded = "1";
    url(img.dataset.thumb).then(function (u) { img.src = u; }, function () {
      img.dataset.loaded = "";
      img.closest(".thumb") && img.closest(".thumb").classList.add("thumb-error");
    });
  }
  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { io.unobserve(e.target); load(e.target); }
      });
    }, { rootMargin: "400px 0px" });
    imgs.forEach(function (img) { io.observe(img); });
  } else {
    imgs.forEach(load);
  }
  // 열쇠를 미리 받아 두기 — 실패하면 안내
  getKey().catch(function () {
    const n = document.getElementById("albumKeyError");
    if (n) n.style.display = "";
  });
}
