/* 横屏提示 + 小工具锁竖屏时的「假横屏」。
   小红书禁用了网页 DeviceOrientation / DeviceMotion，screen.orientation 也常被锁成竖屏，
   所以不能靠浏览器接口判断“手机已经横过来”。
   这里改用：
   1) miniTool.getWindowInfo 的 screen 宽高（若会随旋转变）
   2) miniTool 陀螺仪角速度：用户转手机约 90° 后视为已横屏
   3) 点主提示「请把手机横过来」也可确认进入（不是额外选择按钮）

   进门规则：
   - 横屏提示只在进游戏前出现一次；确认横屏 / 点「仍然竖屏玩」后永久关掉
   - 进门后：手机横着 → 横屏操作（必要时假横屏）；竖着 → 竖屏操作 */
(function () {
  var el = document.getElementById('rotate');
  var btn = document.getElementById('rotOk');
  var stage = document.getElementById('stage');
  var main = el && el.querySelector('[data-rot-main]');
  if (!el || !btn || !stage) return;

  var gateDone = false;
  var forced = false;
  var xhsLand = false;
  var gyroLand = false;
  var userConfirmLand = false;
  var gyroOn = false;
  var accum = 0;
  var moving = false;
  var lastGyroT = 0;
  var gyroHandler = null;

  function inXhs() {
    try {
      return !!(window.xhs && (window.xhs.miniTool || window.xhs.AI));
    } catch (e) {
      return false;
    }
  }

  if (inXhs()) {
    try { document.documentElement.classList.add('xhs-embed'); } catch (e) {}
  }

  function viewportLandscape() {
    var w = window.innerWidth || 0;
    var h = window.innerHeight || 0;
    return w > 0 && h > 0 && w > h;
  }

  function deviceLandscape() {
    if (viewportLandscape()) return true;
    if (xhsLand || gyroLand || userConfirmLand) return true;
    try {
      var t = screen.orientation && screen.orientation.type;
      if (t && String(t).indexOf('landscape') === 0) return true;
    } catch (e) {}
    try {
      var o = window.orientation;
      if (o === 90 || o === -90 || o === 270) return true;
    } catch (e) {}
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
    if (on) pollXhs();
    try {
      window.dispatchEvent(new Event('resize'));
    } catch (e) {}
  }

  function finishGate() {
    if (gateDone) return;
    gateDone = true;
    el.classList.add('off');
  }

  function sync() {
    var coarse = isCoarsePointer();
    if (!coarse) {
      el.classList.add('off');
      setForced(false);
      stopGyro();
      return;
    }

    var land = deviceLandscape();

    // 进游戏前：只挡一次；横过来或主动进门后不再出现
    if (!gateDone) {
      if (land) {
        finishGate();
        setForced(!viewportLandscape());
        startGyro();
        return;
      }
      el.classList.remove('off');
      setForced(false);
      startGyro();
      return;
    }

    // 已进门：永远隐藏提示；横屏横操作，竖屏竖操作
    el.classList.add('off');
    if (land) {
      setForced(!viewportLandscape());
      startGyro();
    } else {
      // 转回竖屏：清掉“点确认横屏”的粘性，避免一直锁在假横屏
      userConfirmLand = false;
      setForced(false);
      startGyro();
    }
  }

  function enterLandscape() {
    userConfirmLand = true;
    gyroLand = true;
    finishGate();
    sync();
  }

  function enterPortraitPlay() {
    userConfirmLand = false;
    gyroLand = false;
    finishGate();
    setForced(false);
    sync();
  }

  btn.addEventListener('click', function (e) {
    e.preventDefault();
    e.stopPropagation();
    enterPortraitPlay();
  });

  function bindMainConfirm(node) {
    if (!node) return;
    node.addEventListener('click', function (e) {
      e.preventDefault();
      enterLandscape();
    });
  }
  bindMainConfirm(main);
  bindMainConfirm(el.querySelector('svg'));

  function miniTool() {
    try {
      return window.xhs && window.xhs.miniTool;
    } catch (e) {
      return null;
    }
  }

  function hasGyroApi(mt) {
    return !!(mt &&
      typeof mt.startGyroscope === 'function' &&
      typeof mt.stopGyroscope === 'function' &&
      typeof mt.onGyroscopeChange === 'function' &&
      typeof mt.offGyroscopeChange === 'function');
  }

  function onGyroFrame(frame) {
    if (!frame) return;
    var x = frame.x || 0, y = frame.y || 0, z = frame.z || 0;
    var rate = Math.sqrt(x * x + y * y + z * z);
    var now = Date.now();
    var dt = lastGyroT ? Math.min(0.25, (now - lastGyroT) / 1000) : 0.06;
    lastGyroT = now;

    // 角速度积分：转手机约 50°+ 后，在动作停稳时判定朝向切换
    if (rate > 0.7) {
      accum += rate * dt;
      moving = true;
    } else if (moving && rate < 0.28) {
      moving = false;
      if (accum > 0.85) {
        if (!forced) {
          gyroLand = true;
        } else {
          gyroLand = false;
          userConfirmLand = false;
        }
        sync();
      }
      accum = 0;
    } else if (!moving) {
      accum *= 0.9;
    }
  }

  function startGyro() {
    var mt = miniTool();
    if (!hasGyroApi(mt) || gyroOn) return;
    gyroHandler = onGyroFrame;
    try {
      mt.onGyroscopeChange(gyroHandler);
      Promise.resolve(mt.startGyroscope({ interval: 'ui' })).then(function () {
        gyroOn = true;
      }).catch(function () {
        try { mt.offGyroscopeChange(gyroHandler); } catch (e) {}
        gyroHandler = null;
      });
    } catch (e) {
      gyroHandler = null;
    }
  }

  function stopGyro() {
    var mt = miniTool();
    if (!mt || !gyroOn && !gyroHandler) return;
    try {
      if (typeof mt.stopGyroscope === 'function') {
        Promise.resolve(mt.stopGyroscope()).catch(function () {});
      }
    } catch (e) {}
    try {
      if (gyroHandler && typeof mt.offGyroscopeChange === 'function') {
        mt.offGyroscopeChange(gyroHandler);
      }
    } catch (e) {}
    gyroOn = false;
    gyroHandler = null;
    accum = 0;
    moving = false;
    lastGyroT = 0;
  }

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
    setTimeout(sync, 300);
  });
  try {
    if (screen.orientation && screen.orientation.addEventListener) {
      screen.orientation.addEventListener('change', function () { setTimeout(sync, 50); });
    }
  } catch (e) {}

  // force-land 的 rotate(90deg) 把「逻辑左」映到原视口 top，需把安全区/胶囊换算成 --fl-*
  function applyForceLandInsets(info) {
    var root = document.documentElement;
    var ww = Number(info && info.windowWidth) || window.innerWidth || 0;
    var wh = Number(info && info.windowHeight) || window.innerHeight || 0;
    var sa = (info && info.safeArea) || {};
    var insetTop = Number(sa.top) || 0;
    var insetLeft = Number(sa.left) || 0;
    var insetRight = sa.right != null ? Math.max(0, ww - Number(sa.right)) : 0;
    var insetBottom = sa.bottom != null ? Math.max(0, wh - Number(sa.bottom)) : 0;
    var padTop = insetTop;
    var padRight = insetRight;
    try {
      var mb = (info && info.menuButtons) || {};
      var caps = [mb.capsule, mb.back, mb.me, mb.share];
      for (var i = 0; i < caps.length; i++) {
        var r = caps[i];
        if (!r || !(r.width > 0) || !(r.height > 0)) continue;
        if (r.bottom != null) padTop = Math.max(padTop, Number(r.bottom) || 0);
        // 胶囊多在右上：逻辑顶≈原右，用窗口右缘到胶囊左缘的空隙
        if (r.left != null && ww > 0) {
          padRight = Math.max(padRight, Math.max(0, ww - Number(r.left)));
        }
      }
    } catch (e) {}
    // 逻辑左←原 top（含胶囊）；逻辑上←原 right；逻辑右←原 bottom；逻辑下←原 left
    root.style.setProperty('--fl-left', Math.max(72, padTop + 12) + 'px');
    root.style.setProperty('--fl-top', Math.max(14, padRight + 10) + 'px');
    root.style.setProperty('--fl-right', Math.max(14, insetBottom + 10) + 'px');
    root.style.setProperty('--fl-bottom', Math.max(14, insetLeft + 10) + 'px');
  }

  function readXhsInfo(info) {
    if (!info) return;
    var sw = Number(info.screenWidth) || 0;
    var sh = Number(info.screenHeight) || 0;
    if (sw > 0 && sh > 0) xhsLand = sw > sh;
    applyForceLandInsets(info);
    sync();
  }

  function pollXhs() {
    var mt = miniTool();
    if (!mt || typeof mt.getWindowInfo !== 'function') return;
    Promise.resolve(mt.getWindowInfo()).then(readXhsInfo).catch(function () {});
  }

  if (!inXhs()) {
    try {
      window.addEventListener('deviceorientation', function (e) {
        if (e.beta == null || e.gamma == null) return;
        var land = Math.abs(e.gamma) > 40 && Math.abs(e.gamma) > Math.abs(e.beta) + 5;
        if (land !== gyroLand) {
          gyroLand = land;
          sync();
        }
      }, true);
    } catch (e) {}
  }

  sync();
  pollXhs();
  setInterval(function () {
    sync();
    pollXhs();
  }, 500);

  document.addEventListener('visibilitychange', function () {
    if (document.hidden) stopGyro();
    else sync();
  });
})();
