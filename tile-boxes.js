/* tile-boxes.js: the idea tabs become side-by-side boxes.
   They stay visible above the open section, and the open one is highlighted. */
(function () {
  var css = [
    '#ideaBody #hvHome{display:block!important}',
    '#ideaBody #hvHome .hv-tiles{display:grid!important;grid-template-columns:repeat(3,1fr)!important;gap:10px!important;margin-top:14px!important}',
    '#ideaBody .hv-tile{min-height:96px!important;padding:10px 6px!important;border-radius:16px!important;border:1px solid var(--line,#22304a)!important;background:#111b2e!important;color:var(--text,#eef2ff)!important;transition:transform .15s,border-color .2s,background .2s!important}',
    '#ideaBody .hv-tile:hover{transform:translateY(-2px)!important;border-color:rgba(255,184,0,.5)!important}',
    '#ideaBody .hv-tile.on{border-color:var(--accent,#ffb800)!important;background:rgba(255,184,0,.16)!important;box-shadow:0 0 0 2px rgba(255,184,0,.3)!important}',
    '#ideaBody .hv-tile .ic{font-size:24px!important}',
    '#ideaBody .hv-tile .t{font-size:13px!important;margin-top:2px!important;font-weight:700!important}',
    '#ideaBody .hv-tile .s{font-size:11px!important;opacity:.75!important;line-height:1.3!important}',
    '@media (max-width:420px){#ideaBody #hvHome .hv-tiles{grid-template-columns:repeat(2,1fr)!important}}'
  ].join('\n');
  var st = document.createElement('style');
  st.id = 'hvTileBoxes';
  st.textContent = css;
  document.head.appendChild(st);

  // Highlights the open tab. Runs first, so the app's own click handlers can't block it.
  document.addEventListener('click', function (e) {
    var tile = e.target.closest && e.target.closest('#ideaBody [data-tile]');
    var back = e.target.closest && e.target.closest('#ideaBody [data-back]');
    if (!tile && !back) return;
    document.querySelectorAll('#ideaBody .hv-tile').forEach(function (t) { t.classList.remove('on'); });
    if (tile) tile.classList.add('on');
  }, true);
})();