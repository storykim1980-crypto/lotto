'use strict';
(function initSubpageUX() {
  document.addEventListener('DOMContentLoaded', function () {
    // 1. Subtle Top Gold Reading Progress Bar
    var bar = document.createElement('div');
    bar.className = 'reading-progress';
    bar.setAttribute('aria-hidden', 'true');
    document.body.appendChild(bar);

    // 2. Floating Back-to-Top Button
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'sub-scroll-top';
    btn.setAttribute('aria-label', 'ページ上部へ戻る');
    btn.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 15l-6-6-6 6"/></svg>';
    document.body.appendChild(btn);

    btn.addEventListener('click', function () {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });

    function onScroll() {
      var doc = document.documentElement;
      var max = Math.max(1, doc.scrollHeight - window.innerHeight);
      var pct = Math.min(100, Math.max(0, (window.scrollY / max) * 100));
      bar.style.width = pct.toFixed(1) + '%';
      btn.classList.toggle('show', window.scrollY > 320);
    }

    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  });
})();
