// 홈 화면·바탕화면에 추가(앱 설치)와 즐겨찾기 안내
// - 크롬·엣지·삼성인터넷처럼 바로 설치를 지원하는 브라우저에서는 [설치] 버튼으로 바로 설치
// - 아이폰·아이패드·맥 사파리·파이어폭스처럼 바로 설치가 안 되는 곳은 기기별 순서를 안내
// - 카카오톡 등 앱 안의 브라우저에서는 기본 브라우저로 열도록 안내
// 이미 앱으로 실행 중이면 버튼·배너를 모두 숨깁니다.
(function(){
  var ua = navigator.userAgent || '';
  var isIPad = /iPad/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  var isIOS = /iPhone|iPod/.test(ua) || isIPad;
  var isAndroid = /Android/i.test(ua);
  var isMac = !isIOS && /Macintosh|Mac OS X/.test(ua);
  var isWindows = /Windows/.test(ua);
  var isKakao = /KAKAOTALK/i.test(ua);
  var isInApp = isKakao || /NAVER\(inapp|Instagram|FBAN|FBAV|FB_IAB|Line\/|BAND\/|DaumApps|everytimeApp|; wv\)/i.test(ua);
  var isSamsung = /SamsungBrowser/i.test(ua);
  var isEdge = /Edg(e|A|iOS)?\//.test(ua);
  var isFirefox = /Firefox|FxiOS/.test(ua);
  var isWhale = /Whale/.test(ua);
  var isIOSOtherBrowser = isIOS && /CriOS|EdgiOS|FxiOS|Whale/.test(ua);
  var isSafari = /Safari/.test(ua) && !/Chrome|Chromium|CriOS|EdgiOS|FxiOS|Edg|Whale|SamsungBrowser/.test(ua);
  var isStandalone = (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true;

  var deferredPrompt = null;
  var installed = isStandalone;

  // 서비스 워커 등록 (크롬·엣지에서 앱 설치가 가능해지고, 인터넷이 끊겨도 본 화면은 열림)
  if ('serviceWorker' in navigator && window.isSecureContext) {
    window.addEventListener('load', function(){
      navigator.serviceWorker.register('sw.js').catch(function(){});
    });
  }

  window.addEventListener('beforeinstallprompt', function(e){
    e.preventDefault();
    deferredPrompt = e;
    refresh();
  });
  window.addEventListener('appinstalled', function(){
    installed = true;
    deferredPrompt = null;
    refresh();
    closeModal();
  });

  function siteUrl(){
    return location.origin + location.pathname.replace(/[^/]*$/, '') + 'index.html';
  }
  function shortcutKey(){ return isMac ? '⌘(Command) + D' : 'Ctrl + D'; }

  // ---- 기기별 안내 문구 ----
  var GUIDES = {
    ios: {
      label: '아이폰·아이패드',
      html:
        '<ol class="ins-steps">' +
          '<li><b>사파리(Safari)</b>로 이 페이지를 엽니다.</li>' +
          '<li>화면 아래(아이패드는 위)의 <b>공유 버튼</b> <span class="ins-ico">' + shareIcon() + '</span>을 누릅니다.</li>' +
          '<li>목록을 아래로 내려 <b>‘홈 화면에 추가’</b>를 누릅니다.</li>' +
          '<li>오른쪽 위 <b>‘추가’</b>를 누르면 홈 화면에 교회 아이콘이 생깁니다.</li>' +
        '</ol>' +
        '<p class="ins-tip">크롬 앱에서는 주소창 오른쪽의 공유 버튼 <span class="ins-ico">' + shareIcon() + '</span> → ‘홈 화면에 추가’를 누르세요.</p>'
    },
    android: {
      label: '안드로이드',
      html:
        '<p class="ins-sub">크롬(Chrome)</p>' +
        '<ol class="ins-steps">' +
          '<li>오른쪽 위 <b>⋮</b>(점 세 개) 메뉴를 누릅니다.</li>' +
          '<li><b>‘홈 화면에 추가’</b> 또는 <b>‘앱 설치’</b>를 누릅니다.</li>' +
          '<li><b>‘설치’</b>(또는 ‘추가’)를 누르면 홈 화면에 교회 아이콘이 생깁니다.</li>' +
        '</ol>' +
        '<p class="ins-sub">삼성 인터넷</p>' +
        '<ol class="ins-steps">' +
          '<li>아래쪽 <b>≡</b>(메뉴) 버튼을 누릅니다.</li>' +
          '<li><b>‘현재 페이지 추가’</b> → <b>‘홈 화면’</b>을 누릅니다.</li>' +
        '</ol>'
    },
    windows: {
      label: 'Windows PC',
      html:
        '<p class="ins-sub">크롬 · 엣지 · 웨일 — 앱으로 설치</p>' +
        '<ol class="ins-steps">' +
          '<li>주소창 오른쪽 끝의 <b>설치 아이콘</b> <span class="ins-ico">⊕</span>을 누르거나,</li>' +
          '<li>크롬: <b>⋮</b> → <b>‘전송, 저장, 공유’</b> → <b>‘페이지를 앱으로 설치’</b><br>엣지: <b>⋯</b> → <b>‘앱’</b> → <b>‘이 사이트를 앱으로 설치’</b></li>' +
          '<li>설치하면 바탕화면과 시작 메뉴에 교회 아이콘이 생깁니다. 작업 표시줄에 고정해 두면 더 편합니다.</li>' +
        '</ol>' +
        '<p class="ins-sub">즐겨찾기(북마크)에 추가</p>' +
        '<p class="ins-p">키보드에서 <kbd>Ctrl</kbd> + <kbd>D</kbd>를 누르고 <b>‘완료’</b>를 누르세요.</p>'
    },
    mac: {
      label: 'Mac',
      html:
        '<p class="ins-sub">사파리(Safari) — Dock에 추가</p>' +
        '<ol class="ins-steps">' +
          '<li>위쪽 메뉴 막대의 <b>‘파일’</b> → <b>‘Dock에 추가…’</b>를 누릅니다. (macOS Sonoma 이상)</li>' +
          '<li><b>‘추가’</b>를 누르면 Dock과 응용 프로그램 폴더에 교회 아이콘이 생깁니다.</li>' +
        '</ol>' +
        '<p class="ins-sub">크롬 · 엣지 — 앱으로 설치</p>' +
        '<p class="ins-p">주소창 오른쪽 끝의 <b>설치 아이콘</b> <span class="ins-ico">⊕</span>을 누르거나, 크롬 <b>⋮</b> → <b>‘전송, 저장, 공유’</b> → <b>‘페이지를 앱으로 설치’</b>를 누르세요.</p>' +
        '<p class="ins-sub">즐겨찾기(북마크)에 추가</p>' +
        '<p class="ins-p">키보드에서 <kbd>⌘</kbd> + <kbd>D</kbd>를 누르고 <b>‘추가’</b>를 누르세요.</p>'
    }
  };

  function shareIcon(){
    return '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="M12 3v12M8 7l4-4 4 4M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1"/></svg>';
  }

  function currentKey(){
    if (isIOS) return 'ios';
    if (isAndroid) return 'android';
    if (isMac) return 'mac';
    return 'windows';
  }

  // 지금 쓰는 기기·브라우저에 맞춘 맨 위 안내
  function topNotice(){
    if (isInApp) {
      var btn = '';
      if (isKakao) {
        btn = '<button type="button" class="btn-install" data-act="external">기본 브라우저로 열기</button>';
      } else if (isAndroid) {
        btn = '<button type="button" class="btn-install" data-act="chrome">크롬으로 열기</button>';
      }
      return '<div class="ins-now warn"><strong>지금은 앱 안의 브라우저(카카오톡·밴드·네이버 등)로 보고 계십니다.</strong>' +
        '<p>이 화면에서는 홈 화면에 추가할 수 없습니다. ' +
        (isIOS ? '오른쪽 아래(또는 위)의 <b>⋯</b> / <b>공유</b> 메뉴에서 <b>‘Safari로 열기’</b>(다른 브라우저로 열기)를 누른 뒤 아래 순서대로 추가해 주세요.'
               : '오른쪽 위 <b>⋮</b> 메뉴에서 <b>‘다른 브라우저로 열기’</b>를 누른 뒤 아래 순서대로 추가해 주세요.') +
        '</p>' + btn +
        '<button type="button" class="btn-copy" data-act="copy">주소 복사</button></div>';
    }
    if (deferredPrompt) {
      return '<div class="ins-now ok"><strong>이 브라우저에서 바로 설치할 수 있습니다.</strong>' +
        '<p>' + (isAndroid || isIOS ? '홈 화면' : '바탕화면·시작 메뉴') + '에 교회 아이콘이 생기고, 누르면 앱처럼 바로 열립니다.</p>' +
        '<button type="button" class="btn-install" data-act="prompt">지금 설치하기</button></div>';
    }
    if (isIOS && isIOSOtherBrowser && /FxiOS|Whale/.test(ua)) {
      return '<div class="ins-now warn"><strong>이 브라우저에서는 홈 화면 추가가 어려울 수 있습니다.</strong><p>주소를 복사해 <b>사파리</b>에서 연 뒤 아래 순서대로 추가해 주세요.</p>' +
        '<button type="button" class="btn-copy" data-act="copy">주소 복사</button></div>';
    }
    if (!isIOS && !isAndroid && isFirefox) {
      return '<div class="ins-now"><strong>파이어폭스는 앱 설치를 지원하지 않습니다.</strong><p>' +
        '<kbd>' + shortcutKey() + '</kbd>를 눌러 즐겨찾기에 추가하거나, 크롬·엣지에서 열어 앱으로 설치해 주세요.</p></div>';
    }
    if (!isIOS && !isAndroid && !(isMac && isSafari)) {
      return '<div class="ins-now"><strong>즐겨찾기에 추가하려면 <kbd>' + shortcutKey() + '</kbd></strong>' +
        '<p>앱으로 설치하려면 아래 순서를 따라 주세요. 설치 아이콘이 보이지 않으면 페이지를 새로고침한 뒤 잠시 후 다시 확인해 주세요.</p></div>';
    }
    return '';
  }

  // ---- 안내 창 ----
  var modal = null;
  function buildModal(){
    modal = document.createElement('div');
    modal.className = 'ins-modal';
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('aria-labelledby', 'insTitle');
    modal.innerHTML =
      '<div class="ins-box">' +
        '<button type="button" class="ins-close" aria-label="닫기">✕</button>' +
        '<div class="ins-head"><img src="images/icons/icon-192.png" alt="" width="56" height="56">' +
          '<div><h3 id="insTitle">김천침례교회 앱으로 추가</h3>' +
          '<p>주소를 입력하지 않고 아이콘 한 번으로 바로 열 수 있습니다.</p></div></div>' +
        '<div class="ins-now-slot"></div>' +
        '<div class="ins-tabs" role="tablist"></div>' +
        '<div class="ins-body"></div>' +
        '<div class="ins-foot"><span class="ins-url"></span><button type="button" class="btn-copy" data-act="copy">주소 복사</button></div>' +
      '</div>';
    document.body.appendChild(modal);
    modal.querySelector('.ins-url').textContent = siteUrl().replace(/^https?:\/\//, '');

    var tabs = modal.querySelector('.ins-tabs');
    Object.keys(GUIDES).forEach(function(key){
      var b = document.createElement('button');
      b.type = 'button';
      b.setAttribute('role', 'tab');
      b.dataset.key = key;
      b.textContent = GUIDES[key].label;
      b.addEventListener('click', function(){ showTab(key); });
      tabs.appendChild(b);
    });

    modal.addEventListener('click', function(e){
      if (e.target === modal || e.target.closest('.ins-close')) { closeModal(); return; }
      var act = e.target.closest('[data-act]');
      if (!act) return;
      var a = act.dataset.act;
      if (a === 'prompt') doPrompt();
      else if (a === 'copy') copyUrl(act);
      else if (a === 'external') location.href = 'kakaotalk://web/openExternal?url=' + encodeURIComponent(location.href);
      else if (a === 'chrome') location.href = 'intent://' + location.href.replace(/^https?:\/\//, '') + '#Intent;scheme=https;package=com.android.chrome;end';
    });
    document.addEventListener('keydown', function(e){
      if (e.key === 'Escape' && modal.classList.contains('open')) closeModal();
    });
  }
  function showTab(key){
    modal.querySelectorAll('.ins-tabs button').forEach(function(b){
      var on = b.dataset.key === key;
      b.classList.toggle('active', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    modal.querySelector('.ins-body').innerHTML = GUIDES[key].html;
  }
  function openModal(){
    if (!modal) buildModal();
    modal.querySelector('.ins-now-slot').innerHTML = topNotice();
    showTab(currentKey());
    modal.classList.add('open');
    document.body.style.overflow = 'hidden';
    var c = modal.querySelector('.ins-close'); if (c) c.focus();
  }
  function closeModal(){
    if (!modal) return;
    modal.classList.remove('open');
    document.body.style.overflow = '';
  }

  function doPrompt(){
    if (!deferredPrompt) { openModal(); return; }
    var p = deferredPrompt;
    deferredPrompt = null;
    p.prompt();
    if (p.userChoice) p.userChoice.then(function(){ refresh(); });
    closeModal();
  }

  function copyUrl(btn){
    var url = siteUrl();
    function done(){ var t = btn.textContent; btn.textContent = '복사했습니다 ✓'; setTimeout(function(){ btn.textContent = t; }, 1800); }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(done, function(){ prompt('아래 주소를 복사해 주세요.', url); });
    } else {
      prompt('아래 주소를 복사해 주세요.', url);
    }
  }

  // 버튼 문구: 바로 설치가 되면 "설치", 아니면 "추가 방법"
  function refresh(){
    document.querySelectorAll('[data-install]').forEach(function(el){
      var wrap = el.closest('[data-install-wrap]') || el;
      wrap.hidden = installed;
      if (el.dataset.install === 'btn') el.textContent = deferredPrompt ? '지금 설치하기' : '추가 방법 보기';
    });
  }

  function onClick(e){
    var el = e.target.closest('[data-install]');
    if (!el) return;
    e.preventDefault();
    if (deferredPrompt && el.dataset.install === 'btn' && !isInApp) doPrompt();
    else openModal();
  }

  document.addEventListener('DOMContentLoaded', function(){
    // 모든 페이지 아래쪽(푸터)에 "앱으로 추가" 링크
    var copy = document.querySelector('footer.site .copy');
    if (copy && !document.querySelector('.footer-install')) {
      var p = document.createElement('p');
      p.className = 'footer-install';
      p.setAttribute('data-install-wrap', '');
      p.innerHTML = '<a href="#" data-install="link">📲 휴대폰 홈 화면 · 컴퓨터 바탕화면에 추가 / 즐겨찾기</a>';
      copy.parentNode.insertBefore(p, copy);
    }
    document.addEventListener('click', onClick);
    refresh();
  });

  window.gbcInstall = { open: openModal };
})();
