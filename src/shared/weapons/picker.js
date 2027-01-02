import { WEAPONS } from './constants.js';
import { drawWeaponIcon } from './hud.js';

const GROUPS = [
  ['rifle', '主武器', ['rifle', 'ak47']],
  ['pistol', '副武器', ['pistol', 'glock', 'deagle']],
  ['knife', '近战武器', ['knife', 'butterfly']],
];

export const PICKER_ORDER = GROUPS.flatMap(([, , ids]) => ids);

const CSS = `
.weapon-picker { position:fixed;inset:0;z-index:1000;display:flex;align-items:center;justify-content:center;padding:20px;box-sizing:border-box;background:rgba(5,8,10,.79);font-family:"Microsoft YaHei",sans-serif;color:#eef0e9;user-select:none; }
.weapon-picker * { box-sizing:border-box; }
.weapon-picker[hidden] { display:none; }
.weapon-picker__panel { width:min(1060px,100%);max-height:calc(100vh - 40px);overflow:auto;background:linear-gradient(145deg,#20272a,#101619 70%);border:1px solid #52605d;box-shadow:0 24px 90px #000b, inset 0 1px #ffffff12; }
.weapon-picker__head { display:flex;align-items:center;justify-content:space-between;gap:16px;padding:15px 27px;border-bottom:1px solid #ffffff1c; }
.weapon-picker__title { margin:0;font-size:22px;letter-spacing:3px; }
.weapon-picker__subtitle { margin:6px 0 0;color:#a5afaa;font-size:12px; }
.weapon-picker__close { flex:none;width:36px;height:36px;background:#ffffff0a;border:1px solid #ffffff2a;color:#e8ede9;font-size:23px;cursor:pointer; }
.weapon-picker__close:hover,.weapon-picker__close:focus-visible { background:#ffffff20;outline:1px solid #d4b77f; }
.weapon-picker__body { display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:20px;padding:16px 27px 18px; }
.weapon-picker__group { display:flex;flex-direction:column;min-width:0; }
.weapon-picker__group-head { display:flex;align-items:baseline;justify-content:space-between;margin-bottom:9px;border-bottom:1px solid #ffffff21;padding-bottom:8px; }
.weapon-picker__group-head strong { font-size:13px;letter-spacing:1px; }
.weapon-picker__cards { display:grid;grid-auto-rows:1fr;gap:8px;flex:1; }
.weapon-picker__card { position:relative;text-align:left;min-width:0;min-height:124px;padding:9px 13px;background:#ffffff08;border:1px solid #ffffff20;color:inherit;font:inherit;cursor:pointer;transition:background .15s,border-color .15s; }
.weapon-picker__card:hover,.weapon-picker__card:focus-visible { background:#ffffff12;border-color:#d7b574;outline:none; }
.weapon-picker__card.is-equipped { border-left:3px solid #c0a66e; }
.weapon-picker__card.is-current { background:#b3955925;border-color:#d7b574; }
.weapon-picker__top { display:flex;align-items:center;justify-content:space-between;gap:8px; }
.weapon-picker__key { display:inline-flex;align-items:center;justify-content:center;width:23px;height:23px;border:1px solid #ffffff38;color:#e7e1d2;font-size:12px;font-weight:bold; }
.weapon-picker__status { font-size:10px;color:#e0c087;letter-spacing:1px; }
.weapon-picker canvas.weapon-picker__icon { position:static !important;display:block !important;width:100% !important;max-width:250px !important;height:clamp(64px,10.5vh,88px) !important;max-height:none !important;margin:0 auto !important;object-fit:contain;transform:none !important;opacity:1;filter:drop-shadow(0 3px 6px rgba(0,0,0,.5)); }
.weapon-picker__bottom { display:flex;align-items:end;justify-content:space-between;gap:6px; }
.weapon-picker__name { font-size:15px;font-weight:700;letter-spacing:.5px; }
.weapon-picker__detail { color:#a6b0aa;font-size:10px;text-align:right;white-space:nowrap; }
.weapon-picker__foot { padding:12px 27px;border-top:1px solid #ffffff1c;color:#9eaaa3;font-size:11px;letter-spacing:.5px; }
@media (max-width:720px) { .weapon-picker { padding:10px; } .weapon-picker__panel { max-height:calc(100vh - 20px); } .weapon-picker__head { padding:16px; } .weapon-picker__title { font-size:20px; } .weapon-picker__body { grid-template-columns:1fr;gap:17px;padding:16px; } .weapon-picker__cards { grid-template-columns:repeat(auto-fit,minmax(135px,1fr)); } .weapon-picker__card { min-height:108px;padding:7px 9px; } .weapon-picker__bottom { flex-wrap:wrap;gap:2px; } .weapon-picker__detail { white-space:normal; } .weapon-picker__name {font-size:13px;} .weapon-picker canvas.weapon-picker__icon { height:50px !important; } .weapon-picker__foot { padding:12px 16px; } }
`;

// DOM 延迟到首次打开时创建，供不具备交互 DOM 的测试环境使用。
export function createWeaponPicker({ root, onSelect = () => {}, onClose = () => {} } = {}) {
  let overlay = null;
  const cards = new Map();
  let disposed = false;

  function build() {
    if (typeof document === 'undefined' || !document.createElement) return false;
    const host = root || document.body;
    if (!host || typeof host.appendChild !== 'function') return false;
    const el = document.createElement('div');
    if (typeof el.addEventListener !== 'function' || typeof el.querySelector !== 'function') return false;
    el.className = 'weapon-picker';
    el.hidden = true;
    el.innerHTML = `<style>${CSS}</style>
      <div class="weapon-picker__panel" role="dialog" aria-modal="true" aria-label="选择武器">
        <header class="weapon-picker__head">
          <div>
            <h2 class="weapon-picker__title">选择武器</h2>
            <p class="weapon-picker__subtitle">选中后立即装备，战斗中按 1 / 2 / 3 切换槽位</p>
          </div>
          <button class="weapon-picker__close" type="button" aria-label="关闭">×</button>
        </header>
        <div class="weapon-picker__body"></div>
        <footer class="weapon-picker__foot">点击卡片或按 1–7 选择　·　B / Esc 关闭</footer>
      </div>`;
    const body = el.querySelector('.weapon-picker__body');
    const closeButton = el.querySelector('.weapon-picker__close');
    el.addEventListener('click', event => { if (event.target === el) onClose(); });
    closeButton.addEventListener('click', () => onClose());
    el.addEventListener('keydown', event => {
      if (event.code !== 'Tab') return;
      const last = cards.get(PICKER_ORDER.at(-1)).button;
      if (event.shiftKey && event.target === closeButton) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && event.target === last) {
        event.preventDefault();
        closeButton.focus();
      }
    });
    for (const [slot, title, ids] of GROUPS) {
      const section = document.createElement('section');
      section.className = 'weapon-picker__group';
      section.innerHTML = `<div class="weapon-picker__group-head"><strong>${title}</strong></div><div class="weapon-picker__cards"></div>`;
      const container = section.querySelector('.weapon-picker__cards');
      for (const id of ids) {
        const weapon = WEAPONS[id];
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'weapon-picker__card';
        button.dataset.weapon = id;
        const detail = slot === 'knife' ? '轻击 / 重击' : `${weapon.mag} / ${weapon.reserve}　·　${weapon.auto ? '自动' : '半自动'}`;
        button.innerHTML = `<div class="weapon-picker__top"><span class="weapon-picker__key">${PICKER_ORDER.indexOf(id) + 1}</span><span class="weapon-picker__status"></span></div><canvas class="weapon-picker__icon" width="672" height="288" aria-hidden="true"></canvas><div class="weapon-picker__bottom"><span class="weapon-picker__name"></span><span class="weapon-picker__detail"></span></div>`;
        button.querySelector('.weapon-picker__name').textContent = weapon.label;
        button.querySelector('.weapon-picker__detail').textContent = detail;
        drawWeaponIcon(button.querySelector('canvas'), id);
        button.addEventListener('click', () => onSelect(id));
        container.appendChild(button);
        cards.set(id, { button, slot, status: button.querySelector('.weapon-picker__status') });
      }
      body.appendChild(section);
    }
    host.appendChild(el);
    overlay = el;
    return true;
  }

  function open(current, loadout = {}) {
    if (disposed || (!overlay && !build())) return;
    for (const [id, card] of cards) {
      const equipped = loadout[card.slot] === id;
      const selected = current === id;
      card.button.classList.toggle('is-equipped', equipped);
      card.button.classList.toggle('is-current', selected);
      card.button.setAttribute('aria-pressed', String(selected));
      card.status.textContent = selected ? '当前' : (equipped ? '已装备' : '');
    }
    overlay.hidden = false;
    cards.get(current)?.button.focus();
  }

  function close() { if (overlay) overlay.hidden = true; }
  function dispose() {
    if (overlay) overlay.remove();
    overlay = null;
    cards.clear();
    disposed = true;
  }
  return { open, close, dispose };
}
