/* Portrait rotate hint — must be an external .js file (小红书小工具禁止内联脚本). */
(function () {
  var el = document.getElementById('rotate');
  var btn = document.getElementById('rotOk');
  if (!el || !btn) return;

  function dismiss() {
    el.classList.add('off');
  }

  /** 小红书小工具容器会注入 window.xhs；内嵌壳常锁竖屏，转手机也改不了网页方向。 */
  function isMiniTool() {
    try {
      if (window.xhs && (window.xhs.miniTool || window.xhs.AI)) return true;
    } catch (e) {}
    try {
      if (window.top !== window.self) return true;
    } catch (e) {
      return true;
    }
    return false;
  }

  btn.addEventListener('click', dismiss);

  if (isMiniTool()) {
    document.documentElement.classList.add('xhs-embed');
    dismiss();
  }
})();
