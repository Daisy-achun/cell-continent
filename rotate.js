/* 横屏提示 + 小工具锁竖屏时的「假横屏」布局。
   小红书小工具常锁住网页宽高：手机横了，innerWidth 仍是竖的，所以单靠 CSS orientation 没反应。
   这里用 screen / orientation / getWindowInfo 识别真实朝向；若窗口仍竖，则旋转 #stage 并重映射触点。 */
(function () {
  var el = document.getElementById('rotate');
  var btn = document.getElementById('rotOk');
  var forceBtn = document.getElementById('rotForce');
  var stage = document.getElementById('stage');
  if (!el || !btn || !stage) return;

  var allowPortrait = false;
  var forceManual = false;
  var forced = false;
  var xhsLand = false;

  function viewportLandscape() {
    var w = window.innerWidth || 0;
    var h = window.innerHeight || 0;
    return w > 0 && h > 0 && w > h;
  }

  function deviceLandscape() {
    if (viewportLandscape()) return true;
    if (xhsLand) return true;
    try {
      var t = screen.orientation && screen.orientation.type;
      if (t && String(t).indexOf('landscape') === 0) return true;
    } catch (e) {}
    try {
      var o = window.orientation;
      if (o === 90 || o === -90) return true;
    } catch (e) {}
    try {
      // 弱信号：部分机型 screen 宽高不会随旋转变，仅作兜底
      if (screen.width && screen.height && screen.width > screen.height) return true;
    } catch (e) {}
    return false;
  }

  function isCoarsePointer() {
    try {
      return window.matchMedia('(pointer: coarse)').matches;
    } catch (e) {
      return true;
    }
  }

  function setForced(on) {
    if (forced === on) return;
    forced = on;
    document.body.classList.toggle('force-land', on);
    // 通知游戏按交换后的宽高重设画布
    try {
      window.dispatchEvent(new Event('resize'));
    } catch (e) {}
  }

  function sync() {
    var coarse = isCoarsePointer();
    var vpLand = viewportLandscape();
    var devLand = deviceLandscape();

    if (allowPortrait || !coarse) {
      el.classList.add('off');
      setForced(false);
      return;
    }

    if (vpLand) {
      // 真实横屏视口：正常玩
      el.classList.add('off');
      forceManual = false;
      setForced(false);
      return;
    }

    if (forceManual || devLand) {
      // 手机已横，或用户点了「横屏布局继续」，但网页窗口仍竖 → 假横屏
      el.classList.add('off');
      setForced(true);
      return;
    }

    // 竖着拿手机：显示提示
    el.classList.remove('off');
    setForced(false);
  }

  btn.addEventListener('click', function () {
    allowPortrait = true;
    forceManual = false;
    el.classList.add('off');
    setForced(false);
  });

  if (forceBtn) {
    forceBtn.addEventListener('click', function () {
      allowPortrait = false;
      forceManual = true;
      el.classList.add('off');
      setForced(true);
    });
  }

  // 把竖屏窗口上的触点，映射到旋转后的逻辑横屏坐标（供游戏摇杆 / 拖视使用）
  function remapEvent(e) {
    if (!forced) return;
    var W = window.innerWidth || 0;
    var H = window.innerHeight || 0;
    if (W < 1 || H < 1) return;
    // stage: width=100vh(=H), height=100vw(=W), rotate(90deg) translateY(-100%), origin top left
    // 屏幕 (sx,sy) → 逻辑 (sy, W - sx)
    var sx = e.clientX;
    var sy = e.clientY;
    var lx = sy;
    var ly = W - sx;
    try {
      Object.defineProperty(e, 'clientX', { configurable: true, get: function () { return lx; } });
      Object.defineProperty(e, 'clientY', { configurable: true, get: function () { return ly; } });
      Object.defineProperty(e, 'pageX', { configurable: true, get: function () { return lx; } });
      Object.defineProperty(e, 'pageY', { configurable: true, get: function () { return ly; } });
      Object.defineProperty(e, 'x', { configurable: true, get: function () { return lx; } });
      Object.defineProperty(e, 'y', { configurable: true, get: function () { return ly; } });
    } catch (err) {}
  }

  ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'click'].forEach(function (type) {
    document.addEventListener(type, remapEvent, true);
  });

  window.addEventListener('resize', sync, { passive: true });
  window.addEventListener('orientationchange', function () {
    setTimeout(sync, 50);
    setTimeout(sync, 300);
  });
  try {
    if (screen.orientation && screen.orientation.addEventListener) {
      screen.orientation.addEventListener('change', function () { setTimeout(sync, 50); });
    }
  } catch (e) {}

  // 小红书：用屏幕尺寸 vs 窗口尺寸再确认一次朝向（可开可关）
  function pollXhs() {
    try {
      var mt = window.xhs && window.xhs.miniTool;
      if (!mt || typeof mt.getWindowInfo !== 'function') return;
      Promise.resolve(mt.getWindowInfo()).then(function (info) {
        if (!info) return;
        var sw = info.screenWidth || 0;
        var sh = info.screenHeight || 0;
        xhsLand = !!(sw > 0 && sh > 0 && sw > sh);
        sync();
      }).catch(function () {});
    } catch (e) {}
  }

  sync();
  pollXhs();
  setInterval(function () {
    sync();
    pollXhs();
  }, 800);
})();
