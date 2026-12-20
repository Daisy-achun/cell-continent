/* UI chrome helpers — external .js required by 小红书小工具 CSP (no inline scripts). */
(function () {
  function hideChrome() {
    try {
      var q = new URLSearchParams(location.search || '');
      if (q.get('preview') === '1' || q.get('preview') === 'true') return true;
    } catch (e) {}
    var w = window.innerWidth || 0, h = window.innerHeight || 0;
    if (h < 1 || w < 1) return false;
    var ratio = w / h;
    // 仅横屏矮小窗（抖音 AI 16:9 预览条）隐藏 UI；竖屏 / 小工具全屏必须保留文字和按钮
    if (ratio < 1.2) return false;
    if (ratio >= 1.45 && ratio <= 1.95 && h <= 520) return true;
    try {
      if (window.self !== window.top && ratio >= 1.45 && ratio <= 1.95 && h <= 560) return true;
    } catch (e) {
      if (ratio >= 1.45 && ratio <= 1.95 && h <= 560) return true;
    }
    return false;
  }
  function sync() {
    document.body.classList.toggle('preview', hideChrome());
  }
  sync();
  addEventListener('resize', sync, { passive: true });
  addEventListener('orientationchange', function () { setTimeout(sync, 50); });
})();
