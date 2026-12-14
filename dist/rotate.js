/* 横屏提示 + 小工具锁竖屏时的「假横屏」布局。
   小红书常锁住网页宽高：手机横了，CSS orientation / screen 宽高仍可能是竖的。
   因此用：屏幕方向 API + 设备倾角 + 小红书 getWindowInfo，横过来后自动 force-land。 */
(function () {
  var el = document.getElementById('rotate');
  var btn = document.getElementById('rotOk');
  var stage = document.getElementById('stage');
  if (!el || !btn || !stage) return;

  var allowPortrait = false;
  var forced = false;
  var xhsLand = false;
  var tiltLand = false;
  var tiltSeen = false;

  function viewportLandscape() {
    var w = window.innerWidth || 0;
    var h = window.innerHeight || 0;
    return w > 0 && h > 0 && w > h;
  }

  function orientationApiLandscape() {
    try {
      var t = screen.orientation && screen.orientation.type;
      if (t && String(t).indexOf('landscape') === 0) return true;
      if (t && String(t).indexOf('portrait') === 0) return false;
    } catch (e) {}
    try {
      var o = window.orientation;
      if (o === 90 || o === -90 || o === 270) return true;
      if (o === 0 || o === 180) return false;
    } catch (e) {}
    return null; // unknown
  }

  function deviceLandscape() {
    if (viewportLandscape()) return true;
    if (xhsLand) return true;
    var api = orientationApiLandscape();
    if (api === true) return true;
    if (api === false && !tiltLand) return false;
    // 视口仍竖、API 不可靠时：用陀螺仪倾角判断是否已经横握
    if (tiltSeen && tiltLand) return true;
    return false;
  }

  function isCoarsePointer() {
    try {
      if (navigator.maxTouchPoints > 0) return true;
      return window.matchMedia('(pointer: coarse)').matches;
    } catch (e) {
      return true;
    }
  }

  function setForced(on) {
    if (forced === on) return;
    forced = on;
    document.body.classList.toggle('force-land', on);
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
      el.classList.add('off');
      setForced(false);
      return;
    }

    if (devLand) {
      el.classList.add('off');
      setForced(true);
      return;
    }

    el.classList.remove('off');
    setForced(false);
  }

  btn.addEventListener('click', function (e) {
    e.preventDefault();
    allowPortrait = true;
    el.classList.add('off');
    setForced(false);
  });

  function onTilt(e) {
    if (e.beta == null || e.gamma == null) return;
    var b = e.beta;
    var g = e.gamma;
    // 竖握：|beta| 大、|gamma| 小；横握：|gamma| 明显更大
    tiltLand = Math.abs(g) > 40 && Math.abs(g) > Math.abs(b) + 5;
    tiltSeen = true;
    sync();
  }

  function bindTilt() {
    try {
      if (window.DeviceOrientationEvent && typeof DeviceOrientationEvent.requestPermission === 'function') {
        DeviceOrientationEvent.requestPermission().then(function (r) {
          if (r === 'granted') window.addEventListener('deviceorientation', onTilt, true);
        }).catch(function () {});
      } else {
        window.addEventListener('deviceorientation', onTilt, true);
      }
    } catch (e) {}
  }
  bindTilt();
  // iOS 等需要手势才能授权：点提示层时再试一次
  el.addEventListener('pointerdown', function () {
    try {
      if (window.DeviceOrientationEvent && typeof DeviceOrientationEvent.requestPermission === 'function' && !tiltSeen) {
        bindTilt();
      }
    } catch (e) {}
  }, { passive: true });

  function remapEvent(e) {
    if (!forced) return;
    var W = window.innerWidth || 0;
    if (W < 1) return;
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
    setTimeout(sync, 200);
    setTimeout(sync, 500);
  });
  try {
    if (screen.orientation && screen.orientation.addEventListener) {
      screen.orientation.addEventListener('change', function () {
        setTimeout(sync, 50);
        setTimeout(sync, 300);
      });
    }
  } catch (e) {}

  function readXhsInfo(info) {
    if (!info) return;
    var sw = info.screenWidth || info.windowWidth || 0;
    var sh = info.screenHeight || info.windowHeight || 0;
    // 有的实现返回的是锁竖后的窗口；优先用 screen*，否则看 deviceOrientation 字段
    if (sw > 0 && sh > 0) xhsLand = sw > sh;
    try {
      var d = info.deviceOrientation || info.orientation || '';
      if (/landscape/i.test(String(d))) xhsLand = true;
      if (/portrait/i.test(String(d))) xhsLand = false;
    } catch (e) {}
    sync();
  }

  function pollXhs() {
    try {
      var mt = window.xhs && window.xhs.miniTool;
      if (!mt) return;
      if (typeof mt.getWindowInfo === 'function') {
        Promise.resolve(mt.getWindowInfo()).then(readXhsInfo).catch(function () {});
      } else if (typeof mt.getSystemInfo === 'function') {
        Promise.resolve(mt.getSystemInfo()).then(readXhsInfo).catch(function () {});
      }
    } catch (e) {}
  }

  sync();
  pollXhs();
  setInterval(function () {
    sync();
    pollXhs();
  }, 400);
})();
