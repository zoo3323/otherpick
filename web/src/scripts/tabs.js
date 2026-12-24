// 탭. 고른 것 하나만 보여주고, 주소 끝에 이름이 있으면 그것을 연다. 한 화면에 탭 묶음이 여럿일 수 있고, 탭 안에 탭이 있을 수도 있다.
const tabs = [...document.querySelectorAll('[data-tab]')], panel = (b) => document.querySelector(`[data-panel="${CSS.escape(b.dataset.tab)}"]`);
export function openTab(id, focus = false) {
  const hit = tabs.find((b) => b.dataset.tab === id); if (!hit) return false;
  for (const b of tabs.filter((x) => x.parentElement === hit.parentElement)) {
    const on = b === hit; b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1; if (on && focus) b.focus();
    panel(b)?.classList.toggle('on', on);
  }
  const out = panel(hit)?.parentElement?.closest('[data-panel]'); if (out) openTab(out.dataset.panel);
  return true;
}
for (const b of tabs) {
  b.addEventListener('click', () => openTab(b.dataset.tab));
  b.addEventListener('keydown', (e) => { const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key], row = tabs.filter((x) => x.parentElement === b.parentElement); if (step) { e.preventDefault(); openTab(row[(row.indexOf(b) + step + row.length) % row.length].dataset.tab, true); } });
}
/** 이 요소가 들어 있는 탭을 연다 */
export function openFor(el) { const p = el.closest('[data-panel]'); if (p) openTab(p.dataset.panel); }
const follow = () => openTab(decodeURIComponent(location.hash.slice(1)));
addEventListener('hashchange', follow); follow();
