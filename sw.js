// 김천침례교회 — 앱(홈 화면) 설치용 서비스 워커
// 페이지는 항상 인터넷에서 새로 받아옵니다(네트워크 우선). 인터넷이 끊겼을 때만
// 마지막으로 본 화면을 보여줍니다. 사진·Firebase 등 다른 요청에는 관여하지 않습니다.
// 내용을 바꾸면 CACHE 이름의 숫자를 올려 주세요.
var CACHE = 'gbc-pages-v1';

self.addEventListener('install', function(e){ self.skipWaiting(); });

self.addEventListener('activate', function(e){
  e.waitUntil(caches.keys().then(function(keys){
    return Promise.all(keys.filter(function(k){ return k !== CACHE; }).map(function(k){ return caches.delete(k); }));
  }).then(function(){ return self.clients.claim(); }));
});

self.addEventListener('fetch', function(e){
  var req = e.request;
  if (req.method !== 'GET' || req.mode !== 'navigate') return;
  if (new URL(req.url).origin !== self.location.origin) return;
  e.respondWith(
    fetch(req).then(function(res){
      if (res.ok) { var copy = res.clone(); caches.open(CACHE).then(function(c){ c.put(req, copy); }); }
      return res;
    }).catch(function(){
      return caches.match(req, { ignoreSearch: true }).then(function(hit){
        return hit || caches.match('index.html', { ignoreSearch: true });
      }).then(function(hit){
        return hit || new Response('<meta charset="utf-8"><p style="font-family:sans-serif;padding:40px;text-align:center">인터넷에 연결되어 있지 않습니다. 연결 후 다시 열어 주세요.</p>',
            { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
      });
    })
  );
});
