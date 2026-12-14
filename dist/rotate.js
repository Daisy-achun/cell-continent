/* Portrait rotate hint — external .js (小红书小工具禁止内联脚本).
   保留「请把手机横过来」：竖屏提示横屏操作；横过来后自动收起；仍可选「仍然竖屏玩」。 */
(function () {
  var el = document.getElementById('rotate');
  var btn = document.getElementById('rotOk');
  if (!el || !btn) return;

  var allowPortrait = false;

  function isLandscape() {
    // 用实际视口宽高，比单纯 orientation 媒体查询更稳（部分 WebView 转屏后更准）
    var w = window.innerWidth || 0;
    var h = window.innerHeight || 0;
    if (w > 0 && h > 0) return w > h;
    try {
      return window.matchMedia('(orientation: landscape)').matches;
    } catch (e) {
      return false;
    }
  }

  function isCoarsePointer() {
    try {
      return window.matchMedia('(pointer: coarse)').matches;
    } catch (e) {
      return true;
    }
  }

  function sync() {
    // 横屏：收起提示，支持横屏操作
    // 竖屏触屏：未选「仍然竖屏玩」时显示提示
    if (isLandscape() || allowPortrait || !isCoarsePointer()) {
      el.classList.add('off');
    } else {
      el.classList.remove('off');
    }
  }

  btn.addEventListener('click', function () {
    allowPortrait = true;
    el.classList.add('off');
  });

  window.addEventListener('resize', sync, { passive: true });
  window.addEventListener('orientationchange', function () {
    setTimeout(sync, 50);
    setTimeout(sync, 300);
  });
  if (screen.orientation && screen.orientation.addEventListener) {
    try {
      screen.orientation.addEventListener('change', function () {
        setTimeout(sync, 50);
      });
    } catch (e) {}
  }

  sync();
})();
