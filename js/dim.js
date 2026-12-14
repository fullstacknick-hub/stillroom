/* Stillroom · bedside dim — near-black, a red-shifted clock, one control.
   Keeps the screen awake with the Screen Wake Lock API where it exists. */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  let open = false, lock = null, tick = 0, idleT = 0, prevFocus = null, label = () => '';

  async function requestLock() {
    try { if ('wakeLock' in navigator) { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); } }
    catch (e) { lock = null; }
  }
  function releaseLock() { try { lock && lock.release(); } catch (e) { /* ignore */ } lock = null; }

  function paint() {
    $('dimClock').textContent = Store.clock();
    const t = Engine.timer;
    let line;
    if (Engine.playing) line = label() + (t.active ? '  ·  ' + Store.mmss(t.remaining) + ' left' : '');
    else line = 'Sound off';
    $('dimLine').textContent = line;
    $('dimPause').textContent = Engine.playing ? 'Pause sound' : 'Play sound';
  }

  function wakeCursor() {
    const d = $('dim');
    d.classList.remove('hide-cursor');
    clearTimeout(idleT);
    idleT = setTimeout(() => d.classList.add('hide-cursor'), 3000);
  }

  function show() {
    if (open) return;
    open = true; prevFocus = document.activeElement;
    const d = $('dim');
    d.classList.add('on'); d.setAttribute('aria-hidden', 'false');
    document.body.classList.add('dimmed');
    paint(); tick = setInterval(paint, 1000);
    requestLock(); wakeCursor();
    setTimeout(() => $('dimPause').focus({ preventScroll: true }), 50);
  }
  function hide() {
    if (!open) return;
    open = false;
    const d = $('dim');
    d.classList.remove('on', 'hide-cursor'); d.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('dimmed');
    clearInterval(tick); clearTimeout(idleT); releaseLock();
    if (prevFocus && prevFocus.focus) prevFocus.focus({ preventScroll: true });
  }

  function init(getLabel) {
    label = getLabel || label;
    const d = $('dim');
    d.addEventListener('click', e => { if (e.target.closest('#dimPause')) return; hide(); });
    d.addEventListener('pointermove', wakeCursor);
    d.addEventListener('keydown', e => {
      if (e.key === 'Escape') { e.preventDefault(); hide(); }
      if (e.key === 'Tab') { e.preventDefault(); $('dimPause').focus(); } // trap focus on the single control
    });
    $('dimPause').addEventListener('click', () => { Engine.toggle(); paint(); wakeCursor(); });
    document.addEventListener('visibilitychange', () => { if (open && !document.hidden) requestLock(); });
    Engine.on(() => { if (open) paint(); });
  }

  window.Dim = { init, show, hide, toggle: () => (open ? hide() : show()), get open() { return open; } };
})();
