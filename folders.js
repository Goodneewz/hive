/* folders.js: the ⋮ options on each idea box.
   Ideas start as files. Turn into folder keeps the idea as the first section ("Ideas").
   Rename and Delete ask first in a small dialog. */
(() => {
  'use strict';

  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const uid = () => Math.random().toString(36).slice(2, 10);
  const say = (message, kind = 'ok', icon = '🐝') => { if (window.hiveToast) window.hiveToast(message, { kind, icon }); };

  const ideas = () => (window.hiveLatest && window.hiveLatest.ideas) || [];
  const findIdea = (id) => ideas().find((i) => i.id === id) || null;

  // Saves the idea list, then redraws the boxes.
  function persist() {
    const state = window.hiveLatest;
    if (!state) return;
    const req = indexedDB.open('hive', 1);
    req.onsuccess = () => {
      const db = req.result;
      const tx = db.transaction('kv', 'readwrite');
      tx.objectStore('kv').put(state, 'state');
      tx.oncomplete = () => db.close();
    };
  }

  function commit() {
    if (typeof save === 'function') save(); else persist();
    if (typeof renderIdeas === 'function') renderIdeas();
    if (typeof renderAll === 'function') renderAll();
  }

  // Friendly dialog: a title, a short note, an optional text box, and two buttons.
  function dialog({ title, text = '', value = null, okText = 'OK', danger = false, onOk }) {
    const wrap = document.createElement('div');
    wrap.className = 'hv-dlg-wrap';
    wrap.innerHTML = `
      <div class="hv-dlg" role="dialog" aria-modal="true">
        <h3>${esc(title)}</h3>
        ${text ? `<p>${esc(text)}</p>` : ''}
        ${value !== null ? `<input id="hvDlgIn" maxlength="60" value="${esc(value)}">` : ''}
        <div class="hv-dlg-row">
          <button class="btn ghost" data-d="cancel">Not now</button>
          <button class="btn ${danger ? 'hv-danger' : ''}" data-d="ok">${esc(okText)}</button>
        </div>
      </div>`;
    const close = () => wrap.remove();
    wrap.addEventListener('click', (e) => {
      if (e.target === wrap) return close();
      const b = e.target.closest('[data-d]');
      if (!b) return;
      if (b.dataset.d === 'cancel') return close();
      const input = wrap.querySelector('#hvDlgIn');
      const v = input ? input.value.trim() : null;
      close();
      onOk(v);
    });
    wrap.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') close();
      if (e.key === 'Enter' && e.target.tagName === 'INPUT') wrap.querySelector('[data-d="ok"]').click();
    });
    document.body.appendChild(wrap);
    const inp = wrap.querySelector('#hvDlgIn');
    if (inp) { inp.focus(); inp.select(); } else wrap.querySelector('[data-d="ok"]').focus();
  }

  function toFolder(idea) {
    if (idea.kind === 'folder') return say('This is already a folder.', 'info', '📁');
    dialog({
      title: '📁 Turn this into a folder?',
      text: 'Your idea becomes the first section, called "Ideas". Nothing is lost, and you can add more sections later.',
      okText: 'Make folder',
      onOk: () => {
        idea.kind = 'folder';
        idea.sections = [{ id: uid(), name: 'Ideas', body: idea.body || '' }];
        commit();
        say(`"${idea.title || 'This box'}" is now a folder.`, 'ok', '📁');
      }
    });
  }

  function rename(idea) {
    dialog({
      title: '✏️ Rename',
      value: idea.title || '',
      okText: 'Save name',
      onOk: (v) => {
        if (!v) return say('Type a name first.', 'info', '💭');
        idea.title = v.slice(0, 60);
        commit();
        say('Renamed.', 'ok', '✏️');
      }
    });
  }

  function remove(idea) {
    dialog({
      title: '🗑️ Delete this box?',
      text: 'It and everything inside it will be removed. This cannot be undone.',
      okText: 'Delete',
      danger: true,
      onOk: () => {
        const list = ideas();
        const k = list.indexOf(idea);
        if (k > -1) list.splice(k, 1);
        commit();
        say('Deleted.', 'ok', '🗑️');
      }
    });
  }

    // ---------- moving a file into a folder ----------
  function moveInto(idea) {
    if (idea.kind === 'folder') return say("Folders can't go inside other folders yet.", 'info', '📁');
    const folders = ideas().filter((f) => f.kind === 'folder' && f.id !== idea.id);
    if (!folders.length) return say('Make a folder first: tap ⋮ on a box and choose Turn into folder.', 'info', '📁');

    const wrap = document.createElement('div');
    wrap.className = 'hv-dlg-wrap';
    wrap.innerHTML = `
      <div class="hv-dlg" role="dialog" aria-modal="true">
        <h3>📂 Move into which folder?</h3>
        <p>"${esc(idea.title || 'This idea')}" will sit inside the folder you pick. Nothing is lost.</p>
        ${folders.map((f) => `<button class="btn ghost" data-f="${esc(f.id)}" style="width:100%;margin-bottom:6px">📁 ${esc(f.title || 'Folder')}</button>`).join('')}
        <div class="hv-dlg-row"><button class="btn ghost" data-f="">Not now</button></div>
      </div>`;
    wrap.addEventListener('click', (e) => {
      if (e.target === wrap) return wrap.remove();
      const b = e.target.closest('[data-f]');
      if (!b) return;
      wrap.remove();
      if (!b.dataset.f) return;
      const folder = findIdea(b.dataset.f);
      if (!folder) return;
      folder.sections = folder.sections || [];
      folder.sections.push({ id: idea.id, name: idea.title || 'Untitled' });
      idea.folderId = folder.id;
      commit();
      say(`Moved into "${folder.title || 'folder'}".`, 'ok', '📂');
    });
    document.body.appendChild(wrap);
  }

  // ---------- the ⋮ menu ----------
  let menu = null;
  function closeMenu() { if (menu) { menu.remove(); menu = null; } }

  function openMenu(btn, id) {
    closeMenu();
    const idea = findIdea(id);
    if (!idea) return;
    menu = document.createElement('div');
    menu.className = 'hv-menu';
    menu.dataset.id = id;
    menu.innerHTML = `
      <button data-m="folder">${idea.kind === 'folder' ? '📁 Already a folder' : '📁 Turn into folder'}</button>
      <button data-m="move">📂 Move into a folder</button>
      <button data-m="rename">✏️ Rename</button>      <button data-m="delete" class="hv-menu-danger">🗑️ Delete</button>`;
    const r = btn.getBoundingClientRect();
    menu.style.top = (r.bottom + window.scrollY + 6) + 'px';
    menu.style.left = Math.max(8, Math.min(r.left + window.scrollX, window.scrollX + window.innerWidth - 210)) + 'px';
    menu.addEventListener('click', (e) => {
      const b = e.target.closest('[data-m]');
      if (!b) return;
      closeMenu();
      if (b.dataset.m === 'folder') toFolder(idea);
      if (b.dataset.m === 'move') moveInto(idea);
      if (b.dataset.m === 'rename') rename(idea);      if (b.dataset.m === 'delete') remove(idea);
    });
    document.body.appendChild(menu);
  }

  // Window capture runs before the box's own click, so ⋮ does not open the idea.
  window.addEventListener('click', (e) => {
    const dots = e.target.closest && e.target.closest('.hv-dots');
    if (dots) {
      e.preventDefault();
      e.stopPropagation();
      if (menu && menu.dataset.id === dots.dataset.id) closeMenu();
      else openMenu(dots, dots.dataset.id);
      return;
    }
    if (menu && !(e.target.closest && e.target.closest('.hv-menu'))) closeMenu();
  }, true);

  // ---------- adding the ⋮ button and folder tag to each box ----------
    // ---------- section list inside each folder box ----------
  function sectionsInner(idea) {
    const rows = (idea.sections || []).map((s) => {
      const real = findIdea(s.id);
      const target = real ? s.id : idea.id;
      const label = real ? (real.title || 'Untitled') : (s.name || 'Ideas');
      return `<button type="button" class="hv-sec-btn" data-sec="${esc(target)}">📄 ${esc(label)}</button>`;
    }).join('');
    return rows || '<span class="hv-sec-empty">Nothing inside yet. Use ⋮ on a box and choose Move into a folder.</span>';
  }

  // Opens an idea the same way a box does, even when its box is hidden in the list.
  function openIdea(id, from) {
    const tmp = document.createElement('div');
    tmp.dataset.open = id;
    tmp.hidden = true;
    const card = from.closest('.card') || document.body;
    card.appendChild(tmp);
    tmp.click();
    tmp.remove();
  }

  function decorate() {
    const list = document.getElementById('ideaList');
    if (!list) return;
    list.querySelectorAll('.card[data-open]').forEach((card) => {
      const idea = findIdea(card.dataset.open);
      if (!idea) return;
      if (idea.folderId) { card.remove(); return; }
      let dots = card.querySelector('.hv-dots');
      if (!dots) {
        dots = document.createElement('button');
        dots.type = 'button';
        dots.className = 'hv-dots';
        dots.textContent = '⋮ Options';
        card.appendChild(dots);
      }
      dots.dataset.id = idea.id;
      let tag = card.querySelector('.hv-folder-tag');
      let box = card.querySelector('.hv-sections');
      if (idea.kind === 'folder') {
        const secs = idea.sections || [];
        const text = `📁 Folder · ${secs.length} section${secs.length === 1 ? '' : 's'}`;
        if (!tag) {
          tag = document.createElement('span');
          tag.className = 'badge hv-folder-tag';
          card.insertBefore(tag, card.firstChild);
        }
        if (tag.textContent !== text) tag.textContent = text;
        if (!box) {
          box = document.createElement('div');
          box.className = 'hv-sections';
          card.appendChild(box);
        }
        const sig = secs.map((s) => s.id + ':' + ((findIdea(s.id) || {}).title || s.name || '')).join('|');
        if (box.dataset.sig !== sig) {
          box.dataset.sig = sig;
          box.innerHTML = sectionsInner(idea);
        }
      } else {
        if (tag) tag.remove();
        if (box) box.remove();
      }
    });
  }

  // Clicking a file name inside a folder opens that file.
  window.addEventListener('click', (e) => {
    const sec = e.target.closest && e.target.closest('.hv-sec-btn');
    if (!sec) return;
    e.preventDefault();
    e.stopPropagation();
    openIdea(sec.dataset.sec, sec);
  }, true);

    // ---------- Capture page: choose one idea or a folder before saving ----------
  let wantFolder = false;
  function captureChoice() {
    const save = document.getElementById('saveIdea');
    if (!save || document.getElementById('hvKindRow')) return;
    const row = document.createElement('div');
    row.id = 'hvKindRow';
    row.className = 'hv-kind';
    row.innerHTML = `
      <span class="hv-kind-label">Save as:</span>
      <button type="button" class="hv-kind-btn on" data-k="file">📄 One idea (file)</button>
      <button type="button" class="hv-kind-btn" data-k="folder">📁 Folder with sections</button>`;
    row.addEventListener('click', (e) => {
      const b = e.target.closest('[data-k]');
      if (!b) return;
      wantFolder = b.dataset.k === 'folder';
      row.querySelectorAll('[data-k]').forEach((x) => x.classList.toggle('on', x === b));
    });
    save.parentNode.insertBefore(row, save);
    save.addEventListener('click', () => {
      if (!wantFolder) return;
      const before = ideas().length;
      setTimeout(() => {
        const list = ideas();
        if (list.length <= before) return;
        const newest = list.reduce((a, b) => ((+new Date(b.createdAt) || 0) > (+new Date(a.createdAt) || 0) ? b : a));
        newest.kind = 'folder';
        newest.sections = [{ id: uid(), name: 'Ideas', body: newest.body || '' }];
        wantFolder = false;
        row.querySelectorAll('[data-k]').forEach((x) => x.classList.toggle('on', x.dataset.k === 'file'));
        commit();
        say(`"${newest.title || 'New idea'}" was saved as a folder.`, 'ok', '📁');
      }, 400);
    });
  }
  setTimeout(captureChoice, 800);
  setTimeout(captureChoice, 2000);

  // A solid, easy-to-see options button for each box.
  const style2 = document.createElement('style');
  style2.textContent = `
.hv-dots{display:block;width:100%;margin-top:12px;padding:10px;background:var(--accent,#ffb800);color:#1a1200;border:0;border-radius:12px;font:inherit;font-size:14px;font-weight:700;cursor:pointer}
.hv-dots:hover{filter:brightness(1.08)}
.hv-kind{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:12px 0}
.hv-kind-label{font-size:13px;color:var(--muted,#8b97b5)}
.hv-kind-btn{background:var(--chip,#1d2a45);border:1px solid var(--line,#22304a);color:var(--text,#eef2ff);border-radius:999px;padding:7px 14px;font:inherit;font-size:13px;cursor:pointer}
.hv-kind-btn.on{background:var(--accent,#ffb800);color:#1a1200;border-color:var(--accent,#ffb800);font-weight:700}
`;
  document.head.appendChild(style2);

  function watch() {
    const list = document.getElementById('ideaList');
    if (!list) return setTimeout(watch, 500);
    let queued = false;
    new MutationObserver(() => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(() => { queued = false; decorate(); });
    }).observe(list, { childList: true, subtree: true });
    decorate();
  }

  // ---------- style ----------
  const CSS = `
.hv-dots{display:block;margin-top:8px;background:none;border:1px dashed var(--line,#22304a);border-radius:999px;padding:3px 10px;color:var(--muted,#8b97b5);font:inherit;font-size:12px;cursor:pointer}
.hv-sections{display:grid;gap:6px;margin-top:10px}
.hv-sec-btn{text-align:left;background:var(--chip,#1d2a45);border:0;border-radius:10px;padding:8px 10px;color:var(--text,#eef2ff);font:inherit;font-size:13px;cursor:pointer}
.hv-sec-btn:hover{outline:1px solid var(--accent,#ffb800)}
.hv-sec-empty{font-size:12px;color:var(--muted,#8b97b5)}
.hv-dots:hover{color:var(--text,#eef2ff);border-color:var(--accent,#ffb800)}
.hv-menu{position:absolute;z-index:9999;background:var(--panel,#111b2e);border:1px solid var(--line,#22304a);border-radius:12px;padding:6px;display:grid;gap:4px;min-width:190px;box-shadow:0 10px 30px rgba(0,0,0,.4);animation:hvPop .18s ease both}
.hv-menu button{text-align:left;background:none;border:0;color:var(--text,#eef2ff);padding:9px 10px;border-radius:8px;font:inherit;cursor:pointer}
.hv-menu button:hover{background:var(--chip,#1d2a45)}
.hv-menu .hv-menu-danger{color:#ff8a8a}
.hv-dlg-wrap{position:fixed;inset:0;background:rgba(5,10,20,.6);display:grid;place-items:center;z-index:10000;padding:16px;animation:hvFade .2s ease both}
.hv-dlg{background:var(--panel,#111b2e);border:1px solid var(--line,#22304a);border-radius:18px;padding:18px;width:min(92vw,360px);box-shadow:0 20px 50px rgba(0,0,0,.5);animation:hvPop .25s ease both}
.hv-dlg h3{margin:0 0 6px}
.hv-dlg p{margin:0 0 10px;color:var(--muted,#8b97b5);font-size:14px;line-height:1.5}
.hv-dlg input{width:100%;box-sizing:border-box;padding:10px 12px;border-radius:10px;border:1px solid var(--line,#22304a);background:#0b1424;color:var(--text,#eef2ff);font:inherit;margin-bottom:10px}
.hv-dlg-row{display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap}
.hv-dlg .hv-danger{background:#ff6b6b;color:#1a0000}
@keyframes hvPop{from{opacity:0;transform:translateY(6px) scale(.98)}to{opacity:1;transform:none}}
@keyframes hvFade{from{opacity:0}to{opacity:1}}
@media (prefers-reduced-motion: reduce){.hv-menu,.hv-dlg,.hv-dlg-wrap{animation:none!important}}
`;
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);

  watch();
  setTimeout(decorate, 800);
  window.hiveFolders = { decorate };
})();