/* 横屏提示 + 小工具锁竖屏时的「假横屏」。
   小红书禁用了网页 DeviceOrientation / DeviceMotion，screen.orientation 也常被锁成竖屏，
   所以不能靠浏览器接口判断“手机已经横过来”。
   这里改用：
   1) miniTool.getWindowInfo 的 screen 宽高（若会随旋转变）
   2) miniTool 陀螺仪角速度：用户转手机约 90° 后视为已横屏
   3) 点主提示「请把手机横过来」也可确认进入（不是额外选择按钮） */
(function () {
  var el = document.getElementById('rotate');
  var btn = document.getElementById('rotOk');
  var stage = document.getElementById('stage');
  var main = el && el.querySelector('[data-rot-main]');
  if (!el || !btn || !stage) return;

  var allowPortrait = false;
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
    // 注意：小工具里 screen.orientation 经常一直是 portrait，不能当成“一定竖着”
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
    try {
      window.dispatchEvent(new Event('resize'));
    } catch (e) {}
  }

  function sync() {
    var coarse = isCoarsePointer();

    if (allowPortrait || !coarse) {
      el.classList.add('off');
      setForced(false);
      stopGyro();
      return;
    }

    if (viewportLandscape()) {
      el.classList.add('off');
      setForced(false);
      stopGyro();
      return;
    }

    if (deviceLandscape()) {
      el.classList.add('off');
      setForced(true);
      // 假横屏时继续听陀螺仪，方便转回竖屏时退出
      startGyro();
      return;
    }

    el.classList.remove('off');
    setForced(false);
    startGyro();
  }

  function enterLandscape() {
    if (allowPortrait) return;
    userConfirmLand = true;
    gyroLand = true;
    sync();
  }

  function enterPortraitPlay() {
    allowPortrait = true;
    userConfirmLand = false;
    gyroLand = false;
    el.classList.add('off');
    setForced(false);
    stopGyro();
  }

  btn.addEventListener('click', function (e) {
    e.preventDefault();
    e.stopPropagation();
    enterPortraitPlay();
  });

  // 点主文案 / 图标 = 我已经横过来了（确认进入），不是额外的“选择按钮”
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
        if (!forced && !allowPortrait) {
          gyroLand = true;
        } else if (forced && !allowPortrait) {
          // 再转回来 → 退出假横屏，重新提示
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

  function readXhsInfo(info) {
    if (!info) return;
    var sw = Number(info.screenWidth) || 0;
    var sh = Number(info.screenHeight) || 0;
    if (sw > 0 && sh > 0) xhsLand = sw > sh;
    sync();
  }

  function pollXhs() {
    var mt = miniTool();
    if (!mt || typeof mt.getWindowInfo !== 'function') return;
    Promise.resolve(mt.getWindowInfo()).then(readXhsInfo).catch(function () {});
  }

  // 非小红书环境：网页 DeviceOrientation 仍可用作兜底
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
