/* Goes in front of the game's own scripts in the copy that times itself (see real.js) */
window.Timed = { over: false, away: 0 };
(() => {
  /* every shader gets a comment it never had before, so that none comes ready-made from an earlier visit: this is always a first start */
  const P = WebGL2RenderingContext.prototype, put = P.shaderSource, fresh = '\n// ' + Math.random(); P.shaderSource = function (s, t) { put.call(this, s, t + fresh); };
  /* a game saved on this computer is neither read nor changed */
  Storage.prototype.getItem = () => null; Storage.prototype.setItem = () => {};
  /* the mouse and the keys do not reach the game, and it does not pause when another window gets them */
  for (const t of ['keydown', 'keyup', 'pointermove', 'pointerdown', 'pointerup', 'pointercancel', 'mousemove', 'mousedown', 'mouseup', 'click', 'touchstart', 'touchmove', 'touchend', 'contextmenu', 'blur', 'visibilitychange']) addEventListener(t, e => { if (t === 'visibilitychange') Timed.away++; if (e.isTrusted && !Timed.over) e.stopImmediatePropagation(); }, true);
})();
