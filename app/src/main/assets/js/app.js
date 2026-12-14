const $ = s => document.querySelector(s), root = $('#main');
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// ---------- sidik jari (jembatan native SidraBio; hanya ada di APK, di browser semua fungsi ini no-op) ----------
// PIN dibungkus kunci Android Keystore yang hanya terbuka oleh sidik jari. Salah sidik jari TIDAK dihitung sebagai PIN salah.
const Bio = (() => {
  const nat = window.SidraBio, wait = {};
  window.__bio = (id, ok, data) => { const w = wait[id]; if (!w) return; delete wait[id]; ok ? w.res(data) : w.rej(new Error(data)); };
  const call = (act, arg = '') => new Promise((res, rej) => {
    if (!nat) return rej(new Error('UNAVAILABLE'));
    const id = [...crypto.getRandomValues(new Uint8Array(8))].map(b => (b % 36).toString(36)).join('');
    wait[id] = { res, rej };
    try { act === 'enroll' ? nat.enroll(id, arg) : nat[act](id); } catch (e) { delete wait[id]; rej(new Error('UNAVAILABLE')); }
  });
  const sync = f => { try { return !!nat && !!f(); } catch (e) { return false; } };
  return {
    supported: () => sync(() => nat.supported()), enabled: () => sync(() => nat.enabled()),
    enroll: pin => call('enroll', pin), unlock: () => call('unlock'),
    disable: () => { try { nat && nat.disable(); } catch (e) {} }
  };
})();
const bioMsg = e => ({ CANCEL: '', LOCKOUT: 'Terlalu banyak percobaan. Coba lagi nanti atau pakai PIN', INVALIDATED: 'Sidik jari berubah. Aktifkan ulang di Settings', NOT_ENABLED: 'Sidik jari berubah. Aktifkan ulang di Settings',
  UNAVAILABLE: 'Sidik jari belum didaftarkan di HP atau tidak didukung' }[e.message] ?? ('Sidik jari gagal, pakai PIN' + (/^FAILED_/.test(e.message) ? ' [' + e.message.slice(7) + ']' : '')));
const FP_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 10a2 2 0 0 0-2 2c0 1.02-.1 2.51-.26 4"/><path d="M14 13.12c0 2.38 0 6.38-1 8.88"/><path d="M17.29 21.02c.12-.6.43-2.3.5-3.02"/><path d="M2 12a10 10 0 0 1 18-6"/><path d="M2 16h.01"/><path d="M21.8 16c.2-2 .131-5.354 0-6"/><path d="M5 19.5C5.5 18 6 15 6 12a6 6 0 0 1 .34-2"/><path d="M8.65 22c.21-.66.45-1.32.57-2"/><path d="M9 6.8a6 6 0 0 1 9 5.2v2"/></svg>';
// Tawarkan sekali saja setelah PIN terbukti benar
async function offerBio(pin) {
  if (!Bio.supported() || Bio.enabled() || localStorage.getItem('cv_bioask')) return;
  localStorage.setItem('cv_bioask', '1');
  const ok = await ask('Aktifkan sidik jari?', '<p class="dim">Buka vault dan konfirmasi PIN dengan sidik jari, tanpa mengetik. PIN tetap menjadi cadangan.</p>', 'Aktifkan', null, null, 'Nanti');
  if (!ok) return;
  try { await Bio.enroll(pin); toast('Sidik jari aktif ✓'); } catch (e) { const m = bioMsg(e); m && toast(m); }
}
let tab = 'vault', sel = 0, hiddenAt = 0, idle = null, pageBack = null, pendingMnemonic = null; // seed baru, hanya di memori
const PP_GUIDE = `<div class="guide"><b>Panduan kata ke-13 / ke-25</b><ul><li>Cukup ketik 1 kata sandi tambahan saja (tidak perlu mengetik ulang 12 kata utama).</li><li>Biarkan KOSONG untuk membuka Dompet Utama.</li><li>Berlaku untuk dompet seed yang sedang aktif. Jika diisi kata tambahan, alamat dompet (0x...) akan otomatis berubah menjadi Dompet Rahasia terpisah. Pastikan tidak salah huruf besar/kecil atau spasi karena salah 1 karakter akan membuka alamat kosong yang berbeda.</li></ul></div>`;

// ---------- util UI ----------
function toast(m) { const t = $('#toast'); t.textContent = m; t.hidden = false; setTimeout(() => t.hidden = true, 3500); }
function ask(title, body, ok = 'Lanjut', validate, mount, cancel = 'Batal') {
  return new Promise(res => {
    const m = $('#modal'); m.innerHTML = `<div class="sheet"><h3>${esc(title)}</h3>${body}<div class="err"></div><div class="row"><button class="ghost" data-x>${cancel}</button><button data-ok>${ok}</button></div></div>`; m.hidden = false;
    const s = m.firstChild, close = () => { m.hidden = true; m.innerHTML = ''; };
    mount && mount(s); numpad(s); const f = s.querySelector('input:not([type=hidden]),textarea'); if (f) f.focus();
    s.querySelector('[data-x]').onclick = () => { close(); res(null); };
    s.querySelector('[data-ok]').onclick = () => {
      const v = {}; s.querySelectorAll('input,textarea').forEach(e => v[e.id] = e.type === 'checkbox' ? e.checked : e.value);
      const e = validate && validate(v); if (e) { s.querySelector('.err').textContent = e; return; }
      close(); res(v);
    };
  });
}
const pinOk = v => /^\d{6}$/.test(v.pin) ? '' : 'PIN harus 6 digit angka';
const pinField = '<input id="pin" type="hidden" readonly data-pin="PIN 6 digit">';
async function askPin(title) { const v = await ask(title, pinField, 'Lanjut', pinOk); return v && v.pin; }
async function newPin() {
  const v = await ask('Buat PIN 6 digit', '<input id="pin" type="hidden" readonly data-pin="PIN baru"><input id="pin2" type="hidden" readonly data-pin="Ulangi PIN">', 'Simpan',
    v => pinOk(v) || (v.pin !== v.pin2 ? 'PIN tidak sama' : ''));
  return v && v.pin;
}
async function withPin(title, fn) {
  const pin = await askPin(title); if (!pin) return;
  try { return await fn(pin); } catch (e) { if (e.message === 'WIPED') { toast('5x PIN salah: vault dihapus permanen'); boot(); } else toast(e.message); }
}
const seedGrid = t => `<div class="seed">${t.split(' ').map((w, i) => `<span>${i + 1}. ${esc(w)}</span>`).join('')}</div>`;
const addrHtml = a => `<code><mark>${a.slice(0, 8)}</mark>${a.slice(8, -6)}<mark>${a.slice(-6)}</mark></code>`;

// ---------- status, kunci, auto-lock ----------
function modeBadge() { const m = $('#mode'); m.hidden = Vault.locked(); if (!m.hidden) { m.textContent = Vault.hidden() ? 'HIDDEN VAULT' : 'DOMPET UTAMA'; m.className = 'tag ' + (Vault.hidden() ? 'hid' : 'okc'); } }
function netBadge() { ledUpdate(); const b = $('#badge'), on = navigator.onLine;
  b.className = 'tag ' + (on ? 'bad' : 'ok'); b.textContent = on ? 'ONLINE: matikan internet' : '100% AIR-GAPPED OFFLINE'; }
addEventListener('online', netBadge); addEventListener('offline', netBadge);
function arm() { clearTimeout(idle); if (!Vault.locked()) idle = setTimeout(lock, pendingMnemonic ? 600000 : 120000); }   // 2 menit idle, 10 menit saat mencatat seed
['touchstart', 'click', 'keydown', 'input'].forEach(e => addEventListener(e, arm, true));
function lock() { clearTimeout(idle); Vault.lock(); pendingMnemonic = null; $('#modal').innerHTML = ''; QRS.stop(); boot(); }
document.addEventListener('visibilitychange', () => {
  if (document.hidden) hiddenAt = Date.now();
  else if (!Vault.locked() && Date.now() - hiddenAt > 30000) lock();
});

// ---------- boot / unlock / onboarding ----------
function boot() {
  netBadge(); modeBadge(); $('#modal').hidden = true; QRS.stop();
  if (!Vault.exists()) return onboarding(false);
  root.innerHTML = `<h2>Vault terkunci</h2><div class="card">${pinField}
    <details><summary>Kata ke-13 / ke-25 (opsional)</summary>${PP_GUIDE}<input id="pp" type="text" autocomplete="off" autocapitalize="none" placeholder="Kosongkan untuk Dompet Utama"></details>
    <button class="big" id="un">Buka vault</button><div class="err" id="e"></div></div>`;
  const go = async () => {
    const pe = $('#pin'), viaBio = !!pe.dataset.bio, pin = pe.value;
    try { await Vault.unlock(pin, $('#pp').value); }
    catch (e) {
      if (e.message === 'WIPED') return boot();
      if (viaBio && /^PIN salah/.test(e.message)) { Bio.disable(); toast('Sidik jari dinonaktifkan: PIN tersimpan tidak cocok. Masukkan PIN.'); return boot(); }
      $('#e').textContent = /^\d{6}$/.test(pin) ? e.message : 'PIN harus 6 digit angka'; pe.value = ''; delete pe.dataset.bio; pe.dispatchEvent(new Event('input')); return;
    }
    sel = 0; main(); offerBio(pin);
  };
  numpad(root);
  $('#un').onclick = go; $('#pin').onkeydown = e => e.key === 'Enter' && go();
  if (Bio.enabled() && !document.hidden) setTimeout(() => { const k = root.querySelector('.biokey'); k && k.isConnected && document.hasFocus() && k.click(); }, 700);   // prompt otomatis; batal = tetap di layar PIN
}
function onboarding(cancelable) {
  QRS.stop();
  root.innerHTML = `<h2>${cancelable ? 'Tambah Wallet Baru' : 'Sidra Cold Vault'}</h2><p class="dim">${cancelable ? 'Dompet yang sudah ada tetap aman, tidak ditimpa.' : 'Penandatangan transaksi offline.'}</p>
  <input id="wn" maxlength="24" placeholder="Nama dompet (opsional)"><button class="big" id="cw">Buat Seed Baru</button><button class="big ghost" id="is">Impor Seed Phrase</button><button class="big ghost" id="ik">Impor Private Key</button>`;
  pageBack = cancelable ? manageView : null;
  const getPin = async () => {
    if (!Vault.exists()) return newPin();
    const p = await askPin('Masukkan PIN Anda');
    return p && await attempt(async () => { await Vault.reveal(p); return p; });
  };
  const store = (pin, secret, name) => attempt(async () => { await Vault.addWallet(pin, secret, name); sel = 0; main(); offerBio(pin); });
  $('#cw').onclick = async () => {
    const name = $('#wn').value;
    const w = await ask('Jumlah kata seed', '<div class="seg"><button type="button" class="active" data-w="12">12 kata</button><button type="button" data-w="24">24 kata</button></div><input id="words" type="hidden" value="12">', 'Lanjut', null, s => segs(s, 'data-w', 'words'));
    if (!w) return; const pin = await getPin(); if (!pin) return;
    pendingMnemonic = ethers.utils.entropyToMnemonic(ethers.utils.randomBytes(+w.words === 24 ? 32 : 16)); arm();
    const ok = await ask('Seed phrase baru (belum disimpan)', seedGrid(pendingMnemonic) + '<p class="dim">Tulis berurutan di kertas. Siapa pun yang memiliki kata ini menguasai dana Anda.</p>', 'Saya Sudah Catat & Simpan', null, null, 'Batal / Tutup');
    const mn = pendingMnemonic; pendingMnemonic = null; arm();
    if (ok && mn) store(pin, { mnemonic: mn }, name); else toast('Dibatalkan, tidak ada yang disimpan');
  };
  const imp = async pk => {
    const name = $('#wn').value;
    const v = await ask(pk ? 'Impor Private Key' : 'Impor Seed Phrase', pk ? '<input id="x" type="password" autocomplete="off" placeholder="0x… (64 hex)">' : '<textarea id="x" placeholder="12 atau 24 kata, dipisah spasi" autocapitalize="none" autocorrect="off" spellcheck="false"></textarea>', 'Lanjut',
      v => { try { pk ? Vault.checkKey(v.x) : Vault.checkMnemonic(v.x); return ''; } catch (e) { return e.message; } });
    if (!v) return; const pin = await getPin(); if (pin) store(pin, pk ? { pk: v.x } : { mnemonic: v.x }, name);
  };
  $('#is').onclick = () => imp(false); $('#ik').onclick = () => imp(true);
}
async function attempt(fn) { try { return await fn(); } catch (e) { if (e.message === 'WIPED') boot(); toast(e.message === 'WIPED' ? '5x PIN salah: vault dihapus permanen' : e.message); } }
const curWallet = () => Vault.wallets().find(w => w.id === Vault.walletId());
const switchTo = (id, then) => withPin('PIN untuk ganti wallet', async pin => { await Vault.switchWallet(pin, id); sel = 0; then(); });
async function showKey() {
  const a = Vault.accounts()[sel];
  withPin('PIN untuk melihat private key', async pin => {
    const k = await Vault.privateKey(pin, sel);
    ask('Private key: ' + a.name, `<div id="sec"><div class="warn">Siapa pun yang melihat ini bisa mengambil dana. Jangan difoto.</div><div class="qrcard"><div id="kq" class="qrbox"></div></div><code>${k}</code></div><p class="dim" id="cd"></p>`, 'Selesai', null, s => {
      new QRCode(s.querySelector('#kq'), { text: k, width: 200, height: 200 });
      const end = Date.now() + 30000, tick = () => { const left = Math.ceil((end - Date.now()) / 1000);
        if (left <= 0 || !s.isConnected) { s.querySelector('#sec').remove(); s.querySelector('#cd').textContent = 'Private key disembunyikan.'; return clearInterval(t); }
        s.querySelector('#cd').textContent = `Otomatis tersembunyi dalam ${left} detik`; };
      const t = setInterval(tick, 500); tick();
    }, 'Tutup');
  });
}
function manageView() {
  QRS.stop();
  const list = Vault.wallets();
  root.innerHTML = `<h2>Kelola Dompet</h2><p class="dim">Ketuk dompet untuk menggunakannya.</p><div class="list">${list.map(w => `<button class="acct ${w.id === Vault.walletId() ? 'active' : ''}" data-id="${w.id}"><b>${esc(w.name)}</b><small>${w.hd ? 'Seed phrase' : 'Private key'}</small></button>`).join('')}</div>
  <button class="big" id="mn">+ Tambah Wallet Baru</button><button class="big ghost" id="mr">Ubah Nama Wallet Aktif</button><button class="big danger" id="md">Hapus Wallet Aktif</button>`;
  root.querySelectorAll('[data-id]').forEach(b => b.onclick = () => switchTo(b.dataset.id, manageView));
  $('#mn').onclick = () => onboarding(true); pageBack = () => go(tab);
  $('#mr').onclick = async () => { const v = await ask('Ubah nama wallet', `<input id="nm" maxlength="24" value="${esc(curWallet().name)}">`, 'Simpan', v => v.nm.trim() ? '' : 'Nama tidak boleh kosong');
    if (v) withPin('PIN untuk menyimpan', async pin => { await Vault.renameWallet(pin, v.nm); manageView(); }); };
  $('#md').onclick = async () => {
    if (list.length < 2) return toast('Dompet terakhir tidak bisa dihapus');
    if (await confirmDelete(`Wallet "${curWallet().name}" beserta kuncinya akan dihapus dari HP ini. Tanpa catatan seed/private key, dana tidak bisa dipulihkan.`))
      withPin('PIN untuk menghapus wallet', async pin => { await Vault.deleteWallet(pin); sel = 0; manageView(); });
  };
}
const confirmDelete = text => ask('Konfirmasi hapus', `<div class="warn">${esc(text)}</div>`, 'Ya, hapus', null, s => s.querySelector('[data-ok]').className = 'danger');
function segs(s, attr, hid, cb) {
  s.querySelectorAll('.seg button').forEach(b => b.onclick = () => {
    s.querySelectorAll('.seg button').forEach(x => x.classList.toggle('active', x === b));
    const v = b.getAttribute(attr); s.querySelector('#' + hid).value = v; cb && cb(v);
  });
}

// ---------- navigasi ----------
function main() { go('vault'); arm(); }
function go(t) {
  pageBack = null;
  tab = t; QRS.stop(); modeBadge();                                  // kamera selalu dihentikan saat pindah tab
  ({ vault: vaultView, scan: scanView, settings: settingsView })[t]();
}

// ---------- Vault ----------
const NETS = [[97453, 'Sidra Chain', 'SDA', '#1f7a5a'], [1, 'Ethereum', 'ETH', '#5b67b7'], [56, 'BNB Smart Chain', 'BNB', '#8a6d12'],
  [137, 'Polygon', 'POL', '#7442c8'], [42161, 'Arbitrum One', 'ARB', '#24689c'], [8453, 'Base', 'BASE', '#2151d1']];
const NET_SVG = {
  97453: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="32" height="32">
  <defs>
    <linearGradient id="sidraGrad" x1="0%" y1="50%" x2="100%" y2="50%">
      <stop offset="0%" stop-color="#4A453E"/>
      <stop offset="50%" stop-color="#A66D24"/>
      <stop offset="100%" stop-color="#F7931E"/>
    </linearGradient>
  </defs>
  <circle cx="16" cy="16" r="16" fill="#121417"/>
  <g transform="translate(3, 3) scale(0.05078125)">
    <path fill="url(#sidraGrad)" fill-rule="evenodd" d="M184,257L184,260L185,262L190,268L190,270L195,277L198,285L198,289L201,293L201,296L203,298L203,301L211,312L218,318L226,322L234,324L243,324L252,322L257,319L259,312L259,301L256,295L256,292L252,283L249,278L241,270L233,264L227,261L224,261L222,259L219,259L217,257L211,257L209,255L188,255Z M224,138L214,141L240,144L263,155L265,158L265,186L258,189L228,175L201,175L193,179L185,188L183,205L190,217L203,226L224,234L256,252L273,272L279,294L277,319L265,342L248,357L231,365L214,369L233,370L281,362L302,352L320,333L326,318L328,295L324,277L315,262L303,252L289,245L304,233L314,212L314,187L305,167L295,157L273,145L249,139Z M257,29L189,91L93,92L92,189L29,254L93,324L93,416L188,418L255,482L323,418L415,418L417,325L482,256L417,187L416,92L321,91Z M255,65L310,118L390,119L391,199L444,256L391,312L389,391L312,391L255,445L199,391L120,390L119,311L66,257L120,199L121,118L199,118Z"/>
  </g>
</svg>`,
  1: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="32" height="32">
  <circle cx="16" cy="16" r="16" fill="#627EEA"/>
  <path fill="#FFFFFF" fill-opacity="0.6" d="M16.498 4v8.87l7.497 3.35z"/>
  <path fill="#FFFFFF" d="M16.498 4L9 16.22l7.498-3.35z"/>
  <path fill="#FFFFFF" fill-opacity="0.6" d="M16.498 21.968v6.027L24 17.616z"/>
  <path fill="#FFFFFF" d="M16.498 27.995v-6.028L9 17.616z"/>
  <path fill="#FFFFFF" fill-opacity="0.2" d="M16.498 20.573l7.497-4.353-7.497-3.348z"/>
  <path fill="#FFFFFF" fill-opacity="0.6" d="M9 16.22l7.498 4.353v-7.701z"/>
</svg>`,
  56: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="32" height="32">
  <circle cx="16" cy="16" r="16" fill="#F3BA2F"/>
  <path fill="#FFFFFF" d="M12.116 14.404L16 10.52l3.886 3.886 2.26-2.26L16 6l-6.144 6.144 2.26 2.26zM6 16l2.26-2.26L10.52 16l-2.26 2.26L6 16zm6.116 1.596L16 21.48l3.886-3.886 2.26 2.259L16 26l-6.144-6.144-.003-.003 2.263-2.257zM21.48 16l2.26-2.26L26 16l-2.26 2.26L21.48 16zm-3.188-.002h.002V16L16 18.294l-2.291-2.29-.004-.004.004-.003.401-.402.195-.195L16 13.706l2.293 2.293z"/>
</svg>`,
  137: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="32" height="32">
  <circle cx="16" cy="16" r="16" fill="#8247E5"/>
  <path fill="#FFFFFF" d="M21.092 12.693c-.369-.215-.848-.215-1.254 0l-2.879 1.687-1.955 1.113-2.879 1.687c-.369.215-.848.215-1.254 0l-2.25-1.328c-.369-.215-.627-.61-.627-1.04v-2.62c0-.43.221-.825.627-1.04l2.25-1.292c.369-.215.848-.215 1.254 0l2.25 1.292c.369.215.627.61.627 1.04v1.687l1.955-1.149v-1.687c0-.43-.221-.825-.627-1.04l-4.17-2.44c-.369-.215-.848-.215-1.254 0L6.69 9.006c-.406.215-.627.61-.627 1.04v4.916c0 .43.221.825.627 1.04l4.207 2.44c.369.215.848.215 1.254 0l2.879-1.651 1.955-1.148 2.879-1.651c.369-.215.848-.215 1.254 0l2.25 1.292c.369.215.627.61.627 1.04v2.62c0 .43-.221.825-.627 1.04l-2.213 1.328c-.369.215-.848.215-1.254 0l-2.25-1.292c-.369-.215-.627-.61-.627-1.04v-1.687l-1.955 1.148v1.687c0 .43.221.825.627 1.04l4.207 2.44c.369.215.848.215 1.254 0l4.207-2.44c.369-.215.627-.61.627-1.04v-4.916c0-.43-.221-.825-.627-1.04l-4.244-2.476z"/>
</svg>`,
  42161: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="32" height="32">
  <circle cx="16" cy="16" r="16" fill="#213147"/>
  <path fill="#12AAFF" d="M16.58 17.64l-1.92 5.29 1.66.96 2.89-7.96-1.45-2.51-1.18 4.22zm3.56-2.06l-2.49 6.86 1.66.96 3.72-10.25-1.45-2.51-1.44 4.94z"/>
  <path fill="#FFFFFF" d="M15.16 7.52L8.4 19.23l2.21 1.28 5.25-9.09 2.38 4.12 2.21-1.28-3.89-6.74c-.31-.54-1.09-.54-1.4 0zm-1.1 7.64l-2.31 4 2.21 1.28 1.2-2.08-1.1-3.2z"/>
</svg>`,
  8453: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="32" height="32">
  <circle cx="16" cy="16" r="16" fill="#0052FF"/>
  <path fill="#FFFFFF" d="M15.98 24.5c4.69 0 8.5-3.81 8.5-8.5s-3.81-8.5-8.5-8.5c-4.43 0-8.07 3.39-8.46 7.72h11.23v1.56H7.52c.39 4.33 4.03 7.72 8.46 7.72z"/>
</svg>`,
};
const icon = n => NET_SVG[n[0]] || '';
function vaultView() {
  const a = Vault.accounts(); if (sel >= a.length) sel = 0; const cur = a[sel];
  root.innerHTML = `<h2>Vault</h2><label class="dim">Ganti Wallet<select id="ws">${Vault.wallets().map(w => `<option value="${w.id}" ${w.id === Vault.walletId() ? 'selected' : ''}>${esc(w.name)}</option>`).join('')}</select></label>
  <div class="row"><button class="ghost sm" id="nw">+ Tambah Wallet Baru</button><button class="ghost sm" id="mg">Kelola Dompet</button></div><p class="dim">Pilih akun yang ingin dipakai:</p>
  <div class="list">${a.map((x, i) => `<button class="acct ${i === sel ? 'active' : ''}" data-i="${i}"><b>${esc(x.name)}</b><code>${x.address}</code></button>`).join('')}</div>
  <div class="row"><button class="ghost sm" id="rn">Edit Nama</button>${Vault.isHD() ? '<button class="ghost sm" id="add">+ Akun</button><button class="ghost sm" id="del">Hapus Akun</button>' : ''}</div>
  <button class="wide ghost" id="pk">Lihat Private Key Akun Ini</button>
  <div class="card qrcard"><div class="seg"><button id="q0">QR Sync (Khusus MetaMask)</button><button id="q2">QR Alamat (Untuk SidraWallet)</button></div><div class="dim" id="hint"></div><div id="qr"></div><div class="addr">${addrHtml(cur.address)}<button class="ghost sm" id="cp">Salin</button></div>
</div><details class="guide"><summary>Kenapa saldo tidak tampil?</summary><p>Dompet ini bekerja offline, jadi tidak bisa melihat blockchain dan tidak menampilkan saldo. Dana Anda tetap aman di blockchain. Untuk melihat saldo, tambahkan dompet ini sebagai Hardware Wallet di MetaMask dengan memindai QR di sini (pilih MetaMask QR). Saldo akan tampil di MetaMask, sedangkan kunci tetap di HP offline ini.</p></details><h3 class="nh">Jaringan</h3><p class="dim">Alamat Anda sama di semua jaringan ini. Ketuk untuk melihat Chain ID dan QR terima.</p><div class="list">${NETS.map((n, i) => `<button class="net" data-n="${i}">${icon(n)}<span><b>${n[1]}</b><small>${n[2]}</small></span>${i ? '' : '<em>Main Network</em>'}</button>`).join('')}</div>`;
  const q = m => { [0, 2].forEach(i => $('#q' + i).classList.toggle('active', i === m));
    $('#hint').textContent = m ? 'Mode untuk menghubungkan ke aplikasi SidraWallet. Pindai QR ini di SidraWallet.' : 'Mode ini hanya untuk fitur Connect Hardware Wallet di MetaMask (QR-based).';
    if (m) return QRS.show($('#qr'), cur.address);
    QRS.stop();
    if (!Vault.isHD()) { $('#qr').textContent = 'Butuh wallet seed phrase'; return; }
    try { QRS.pairing($('#qr'), Vault.pub()); } catch (e) { $('#qr').textContent = 'QR pairing gagal: ' + e.message; } };
  q(2); [0, 2].forEach(i => $('#q' + i).onclick = () => q(i));
  $('#cp').onclick = () => { const t = document.createElement('textarea'); t.value = cur.address; document.body.append(t); t.select();
    const ok = document.execCommand('copy'); t.remove(); toast(ok ? 'Alamat disalin' : 'Gagal menyalin'); };
  root.querySelectorAll('.net').forEach(b => b.onclick = () => { const n = NETS[b.dataset.n];
    ask(n[1], `<p>Chain ID ${n[0]}, simbol ${n[2]}</p><div class="guide">Semua jaringan EVM menggunakan alamat 0x... yang sama, cukup atur RPC jaringan tujuan di HP online Anda.</div><div class="qrcard"><div id="nq" class="qrbox"></div></div>${addrHtml(cur.address)}`, 'Selesai', null,
      s => new QRCode(s.querySelector('#nq'), { text: cur.address, width: 220, height: 220 }), 'Tutup'); });
  root.querySelectorAll('.acct').forEach(b => b.onclick = () => { sel = +b.dataset.i; vaultView(); });
  $('#rn').onclick = async () => { const v = await ask('Ganti nama akun', `<input id="nm" maxlength="24" value="${esc(cur.name)}" placeholder="mis. Tabungan Utama">`, 'Simpan', v => v.nm.trim() ? '' : 'Nama tidak boleh kosong');
    if (v) withPin('PIN untuk menyimpan nama', async pin => { await Vault.rename(pin, sel, v.nm); vaultView(); }); };
  $('#ws').onchange = e => { const id = e.target.value; e.target.value = Vault.walletId(); switchTo(id, vaultView); };
  $('#nw').onclick = () => onboarding(true); $('#mg').onclick = manageView; $('#pk').onclick = showKey;
  const del = $('#del'); if (del) del.onclick = async () => {
    if (a.length < 2) return toast('Akun terakhir tidak bisa dihapus');
    if (await confirmDelete(`Sembunyikan "${cur.name}" dari daftar? Pindahkan dananya dulu. Tombol + Akun akan memunculkannya kembali.`))
      withPin('PIN untuk menghapus akun', async pin => { await Vault.deleteAccount(pin, sel); sel = 0; vaultView(); });
  };
  const add = $('#add'); if (add) add.onclick = () => withPin('PIN untuk menambah akun', async pin => { await Vault.addAccount(pin); sel = Vault.accounts().length - 1; vaultView(); });
}

// ---------- Scan & Sign ----------
function scanView() {
  QRS.stop();
  root.innerHTML = `<h2>Scan Sign</h2><div id="reader"></div><p class="live" id="cam" hidden>Kamera Aktif — Arahkan ke QR Transaksi</p><div class="guide">Arahkan kamera ke kode QR transaksi dari HP online (MetaMask atau SidraWallet) untuk memeriksa detail dan menandatangani secara offline.</div><p class="dim" id="sp"></p><button class="big" id="go">📷 Mulai Scan Kamera</button><button class="big danger" id="st" hidden>⏹ Hentikan Kamera</button>`;
  const go_ = $('#go'), st = $('#st'), cam = $('#cam');
  st.onclick = scanView;
  go_.onclick = async () => {
    go_.hidden = true; $('#sp').textContent = 'Membuka kamera…';
    try {
      await QRS.scan(async txt => { await QRS.stop(); if (!go_.isConnected) return; st.hidden = cam.hidden = true; go_.hidden = false;
        try { review(QRS.parse(txt)); } catch (e) { toast(e.message); scanView(); } }, p => $('#sp').textContent = p);
      if (go_.isConnected && go_.hidden) { st.hidden = cam.hidden = false; $('#sp').textContent = ''; }
    } catch (e) { if (go_.isConnected) { scanView(); toast('Kamera gagal: ' + e); } }
  };
}
function review(req) {
  const a = Vault.accounts();
  if (req.ur && (!Vault.isHD() || req.fp !== Vault.pub().fp.slice(2))) { toast('Permintaan ini untuk dompet lain'); return scanView(); }
  if (req.ur && req.kind === 'tx' && req.chainId !== req.tx.chainId) { toast('Chain ID tidak konsisten'); return scanView(); }
  const idx = req.ur ? a.findIndex(x => x.i === req.index) : req.from ? a.findIndex(x => x.address.toLowerCase() === req.from.toLowerCase()) : sel;
  if (idx < 0) { toast('Alamat pengirim tidak ada di vault yang sedang terbuka'); return scanView(); }
  const kv = (k, v) => `<div class="kv"><b>${k}</b>${v}</div>`, mono = v => `<code>${esc(v)}</code>`;
  let html = `<h2>${req.kind === 'tx' ? 'Verifikasi transaksi' : 'Verifikasi pesan'}</h2>`, danger = [];
  if (req.kind === 'tx') {
    const d = QRS.describe(req.tx, req.meta); danger = d.dangers;
    html += `<span class="chip ${d.net.sidra ? 'okc' : 'warnc'}">${d.net.sidra ? 'Sidra Chain (97453)' : esc(d.net.name) + (d.net.id != null ? ' (' + d.net.id + ')' : '')}</span>`
      + d.dangers.map(x => `<div class="warn">${esc(x)}</div>`).join('') + d.warns.map(x => `<div class="warn y">${esc(x)}</div>`).join('')
      + kv('Jenis aksi', `<b style="color:var(--tx);font-size:17px">${esc(d.title)}</b>`) + kv('Pengirim', `${esc(a[idx].name)}<br>${addrHtml(a[idx].address)}`)
      + (d.recipient ? kv(d.label, addrHtml(d.recipient)) : '') + (d.contract ? kv('Kontrak', addrHtml(d.contract)) : '')
      + kv('Jumlah', mono(d.amount)) + kv('Estimasi gas fee', mono(d.fee));
  } else html += kv('Penandatangan', addrHtml(a[idx].address)) + kv(`Pesan (${req.enc})`, mono(req.message));
  root.innerHTML = html + '<button class="big" id="sg">Tanda tangani</button><button class="big ghost" id="cn">Tolak</button>';
  $('#cn').onclick = scanView;
  $('#sg').onclick = async () => {
    if (danger.length && !await ask('Peringatan keamanan', `<div class="warn">${danger.map(esc).join('<br>')}</div>`, 'Tetap tanda tangani', null, null, 'Batal')) return;
    withPin('Masukkan PIN untuk menandatangani', async pin => {
      const out = await Vault.withWallet(pin, idx, w => req.ur ? QRS.signUR(w, req) : req.kind === 'tx' ? QRS.signTx(w, req) : QRS.signMsg(w, req));
      root.innerHTML = `<h2>${req.kind === 'tx' ? 'Signed TX' : 'Signature'}</h2><div class="card qrcard signed"><div id="qr"></div><p class="dim">Pindai dengan HP online untuk broadcast / verifikasi.</p></div><button class="big" id="dn">Selesai</button>`;
      req.ur ? QRS.animate($('#qr'), out) : QRS.show($('#qr'), out);
      // Hidden vault sengaja tidak dicatat agar keberadaannya tidak terungkap
      if (req.kind === 'tx' && !Vault.hidden()) { const d = QRS.describe(req.tx, req.meta);
        localStorage.setItem('cv_hist', JSON.stringify([{ t: Date.now(), c: d.net.id, to: d.recipient, v: d.amount }, ...history_()].slice(0, 50))); } $('#dn').onclick = scanView;
    });
  };
}

// ---------- Settings ----------
const history_ = () => JSON.parse(localStorage.getItem('cv_hist') || '[]');
function settingsView() {
  const item = (id, t, d, c = 'ghost') => `<button class="big menu ${c}" id="${id}">${t}<small>${d}</small></button>`;
  root.innerHTML = '<h2>Settings</h2>' + item('s1', 'Ganti PIN', 'Ubah 6 angka untuk membuka aplikasi')
    + (Bio.supported() ? item('s8', Bio.enabled() ? 'Sidik Jari: AKTIF' : 'Sidik Jari: NONAKTIF', Bio.enabled() ? 'Ketuk untuk menonaktifkan' : 'Buka vault tanpa mengetik PIN') : '')
    + item('s2', 'Lihat & Verifikasi Frasa', 'Cek ulang catatan kata pemulihan Anda')
    + item('s3', 'Buka Hidden Vault', 'Masuk ke dompet rahasia dengan kata tambahan')
    + (Vault.hidden() ? item('s3b', 'Kembali ke Dompet Utama', 'Keluar dari dompet rahasia') : '')
    + item('s5', 'Kelola Dompet', 'Tambah, ganti, ubah nama, atau hapus dompet') + item('s7', 'Lihat Private Key Akun Ini', 'Tampil 30 detik untuk akun yang sedang dipilih')
    + item('s9', 'Panduan SDA Wallet', 'Tautkan Vault ke SDA Wallet dan kirim SDA')
    + item('s6', 'Riwayat Tanda Tangan', 'Daftar transaksi Dompet Utama yang pernah ditandatangani')
    + item('s4', 'Reset', 'Hapus permanen semua data dompet di HP ini', 'danger') + '<p class="byline">Sidra Cold Vault · by atos</p>';
  $('#s6').onclick = () => ask('Riwayat Tanda Tangan', history_().map(h => `<div class="kv"><b>${new Date(h.t).toLocaleString(i18n.lang === 'en' ? 'en-US' : 'id-ID')}, Chain ID ${esc(h.c)}</b>${esc(h.v)}<br><code>${esc(h.to || 'Deploy kontrak')}</code></div>`).join('') || '<p class="dim">Belum ada transaksi yang ditandatangani.</p>', 'Selesai', null, null, 'Tutup');
  $('#s1').onclick = async () => { const o = await askPin('PIN lama'); if (!o) return; const n = await newPin(); if (!n) return;
    try { await Vault.changePin(o, n); } catch (e) { return e.message === 'WIPED' ? boot() : toast(e.message); }
    if (!Bio.enabled()) return toast('PIN diganti');
    try { await Bio.enroll(n); toast('PIN diganti, sidik jari diperbarui'); } catch (e) { Bio.disable(); toast('PIN diganti. Sidik jari dinonaktifkan, aktifkan ulang di Settings'); } };
  const s8 = $('#s8'); if (s8) s8.onclick = () => {
    if (Bio.enabled()) { Bio.disable(); toast('Sidik jari dinonaktifkan'); return settingsView(); }
    withPin('PIN untuk mengaktifkan sidik jari', async pin => {
      await Vault.reveal(pin);
      try { await Bio.enroll(pin); toast('Sidik jari aktif ✓'); } catch (e) { const m = bioMsg(e); m && toast(m); }
      settingsView();
    });
  };
  $('#s2').onclick = () => withPin('PIN untuk melihat seed', async pin => {
    const p = await Vault.reveal(pin);
    if (!p.mnemonic) { await ask('Private key', `<code>${esc(p.pk)}</code>`, 'Tutup', null, null, 'Batal'); return; }
    const v = await ask('Seed phrase (catat offline)', seedGrid(p.mnemonic) + '<p class="dim">Passphrase (kata ke-25) tidak tersimpan di perangkat. Catat terpisah jika Anda memakainya.</p>', 'Verifikasi backup', null, null, 'Tutup');
    if (!v) return;
    const w = p.mnemonic.split(' '), idx = []; while (idx.length < 3) { const i = crypto.getRandomValues(new Uint32Array(1))[0] % w.length; if (!idx.includes(i)) idx.push(i); }
    idx.sort((x, y) => x - y);
    const r = await ask('Verifikasi backup', idx.map(i => `<input id="w${i}" autocomplete="off" autocapitalize="none" placeholder="Kata ke-${i + 1}">`).join(''), 'Periksa',
      v => idx.every(i => (v['w' + i] || '').trim().toLowerCase() === w[i]) ? '' : 'Ada kata yang salah');
    if (r) toast('Backup terverifikasi ✓');
  });
  $('#s3').onclick = async () => {
    if (!Vault.isHD()) return toast('Hanya untuk vault berbasis seed phrase');
    const v = await ask('Passphrase (kata ke-25)', PP_GUIDE + '<input id="pp" type="text" autocomplete="off" autocapitalize="none" placeholder="Kata tambahan"><p class="dim">Jika lupa kata ini, dompet rahasia tidak dapat dipulihkan.</p>', 'Buka', v => v.pp ? '' : 'Isi kata tambahan, atau tekan Batal untuk tetap di dompet saat ini');
    if (v) withPin('PIN untuk membuka hidden vault', async pin => { await Vault.unlock(pin, v.pp); sel = 0; go('vault'); toast('Hidden vault aktif'); });
  };
  const b = $('#s3b'); if (b) b.onclick = () => withPin('PIN untuk dompet utama', async pin => { await Vault.unlock(pin, ''); sel = 0; go('vault'); });
  $('#s5').onclick = manageView; $('#s7').onclick = showKey; $('#s9').onclick = () => { pageBack = () => go('settings'); tutorialView(root); root.scrollTop = 0; };
  $('#s4').onclick = async () => { const v = await ask('Hapus semua data?', '<p class="dim">Seed & kunci terhapus permanen. Pastikan Anda sudah punya backup.</p>', 'Hapus'); if (v) { Vault.wipe(); boot(); } };
}

// ---------- tombol perangkat keras ----------
const shown = e => !!e && e.getClientRects().length > 0 && !(e.closest('details:not([open])') && !e.matches('summary'));
const scope = () => $('#modal').hidden ? $('#main') : $('#modal .sheet');
const isField = e => !!e && e.matches('input, textarea');
function move(dir, scroll) {
  const box = scope(), items = [...box.querySelectorAll('button, summary, select, input:not([type=hidden]), textarea')].filter(e => shown(e) && !e.disabled);
  const at = items.findIndex(e => e.classList.contains('dpad-focus'));
  const step = scroll && items[at] && items[at].matches('.numkey') ? 3 * dir : dir;
  const next = items[at < 0 ? (dir > 0 ? 0 : items.length - 1) : at + step];
  const view = box.getBoundingClientRect(), r = next && next.getBoundingClientRect();
  // Gulir dulu bila item berikutnya masih jauh, agar detail transaksi tidak terlompati
  if (scroll && (!r || r.top > view.bottom + 40 || r.bottom < view.top - 40)) return box.scrollBy({ top: dir * view.height * 0.5, behavior: 'smooth' });
  if (!next) return;
  document.querySelectorAll('.dpad-focus').forEach(e => e.classList.remove('dpad-focus'));
  if (isField(document.activeElement)) document.activeElement.blur();
  next.classList.add('dpad-focus'); next.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}
function side(dir) {
  if ($('#modal').hidden && !pageBack && $('#main #q0')) { $(dir < 0 ? '#q0' : '#q2').click(); return $('#qr').scrollIntoView({ behavior: 'smooth', block: 'center' }); }
  move(dir);
}
function open_(view) {
  if (Vault.locked()) return toast('Buka kunci dulu');
  if (!$('#modal').hidden) return toast('Tutup dialog dulu (BACK)');
  go(view); return true;
}
const keys = {
  up: () => move(-1, true), down: () => move(1, true), left: () => side(-1), right: () => side(1),
  lock() { if (Vault.locked()) return toast('Sudah terkunci'); lock(); },
  power: powerBtn,
  vault: () => open_('vault'), settings: () => open_('settings'),
  back() {
    if (!$('#modal').hidden) return $('#modal [data-x]').click();
    const el = $('#main #cn, #main #dn');
    if (el) return el.click();
    if (pageBack) return pageBack();
    if (!Vault.locked() && tab !== 'vault') go('vault');
  },
  ok() {
    const box = scope(), typing = document.activeElement;
    const confirm = $('#modal').hidden ? $('#main #un') : $('#modal [data-ok]');
    // Sedang mengetik: tutup keyboard, sorot tombol konfirmasi (tekan sekali lagi untuk menjalankan)
    if (isField(typing) && box.contains(typing) && typing.value) { typing.blur(); if (confirm) highlight(confirm); return; }
    const pick = box.querySelector('.dpad-focus');
    if (pinsFull(box) && !(shown(pick) && pick.matches('summary, input, textarea, [data-x]'))) return confirm.click();
    if (!shown(pick)) return move(1);
    if (isField(pick)) { pick.blur(); return pick.focus(); }
    if (pick.matches('select')) return pick.showPicker ? pick.showPicker() : pick.focus();
    pick.click();
  },
  scan() {
    const start = $('#main #go');
    if (start && start.hidden && $('#modal').hidden) return scanView();   // kamera menyala atau sedang dibuka
    if (open_('scan')) $('#go').click();
  }
};
{ const lb = $('#lang'); lb.addEventListener('pointerdown', () => navigator.vibrate?.(25)); }
document.querySelectorAll('#keypad [data-k]').forEach(b => {
  b.addEventListener('pointerdown', e => { e.preventDefault(); navigator.vibrate?.(25); });
  b.onclick = () => { if (power !== 'on' && b.dataset.k !== 'power') return; keys[b.dataset.k](); };
});
// Enter di keyboard: pindah ke kolom kosong berikutnya, atau tekan tombol konfirmasi
$('#modal').addEventListener('keydown', e => {
  if (e.key !== 'Enter' || !e.target.matches('input')) return;
  const empty = [...$('#modal').querySelectorAll('input:not([type=hidden])')].find(i => !i.value);
  empty ? empty.focus() : $('#modal [data-ok]').click();
});
// ---------- numpad PIN (keyboard Android tidak pernah muncul) ----------
function highlight(el) {
  document.querySelectorAll('.dpad-focus').forEach(e => e.classList.remove('dpad-focus'));
  el.classList.add('dpad-focus'); el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}
const pinsFull = box => { const p = [...box.querySelectorAll('input[data-pin]')]; return p.length > 0 && p.every(i => i.value.length === 6); };
function numpad(box) {
  const pins = [...box.querySelectorAll('input[data-pin]')]; if (!pins.length) return;
  let active = 0;
  const useBio = pins.length === 1 && Bio.enabled();   // layar 1 PIN (buka vault / konfirmasi): ✓ OK diganti sidik jari, tombol Lanjut/Buka tetap ada
  const rows = pins.map((p, n) => {
    const row = document.createElement('div'); row.className = 'pinrow'; p.after(row);
    row.onclick = () => { active = n; p.value = ''; delete p.dataset.bio; render(); };
    return row;
  });
  const render = () => rows.forEach((row, n) => {
    row.classList.toggle('on', n === active);
    row.innerHTML = `<small>${pins[n].dataset.pin}</small><div>${[0, 1, 2, 3, 4, 5].map(i => `<i>${i < pins[n].value.length ? '•' : ''}</i>`).join('')}</div>`;
  });
  const pad = document.createElement('div'); pad.className = 'numpad';
  pad.innerHTML = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '⌫ Hapus', '0', useBio ? 'BIO' : '✓ OK'].map(k => k === 'BIO'
    ? `<button type="button" class="ghost numkey biokey" aria-label="Sidik jari">${FP_SVG}</button>` : `<button type="button" class="ghost numkey">${k}</button>`).join('');
  rows[rows.length - 1].after(pad);
  const bioFill = async () => {
    try {
      const pin = await Bio.unlock();
      if (!box.isConnected) return;                      // layar sudah berganti selagi menunggu sidik jari
      pins[0].value = pin; pins[0].dataset.bio = '1'; active = 0; render();
      (box.querySelector('[data-ok]') || box.querySelector('#un')).click();
    } catch (e) { const m = bioMsg(e); m && box.isConnected && toast(m); }
  };
  pad.querySelectorAll('button').forEach(b => b.onclick = () => {
    if (b.classList.contains('biokey')) return bioFill();
    const k = b.textContent, p = pins[active]; delete p.dataset.bio;
    if (k[0] === '✓') {
      if (!pinsFull(box)) return toast('PIN belum 6 digit');
      return (box.querySelector('[data-ok]') || box.querySelector('#un')).click();
    }
    if (k[0] === '⌫') { if (!p.value && active) active--; pins[active].value = pins[active].value.slice(0, -1); }
    else if (p.value.length < 6) { p.value += k; if (p.value.length === 6 && active < pins.length - 1) active++; }
    render();
  });
  pins[0].addEventListener('input', () => { active = 0; render(); });
  render();
}
// Saat keyboard huruf muncul, bawa kolom yang diketik ke tengah layar OLED
addEventListener('focusin', e => { if (e.target.matches('input, textarea')) setTimeout(() => e.target.scrollIntoView({ block: 'center' }), 300); });
// ---------- daya, LED, dan sorotan sentuhan ----------
let power = 'off', offAt = 0;
function ledUpdate() { $('#led').className = power === 'off' ? '' : power === 'on' && navigator.onLine ? 'alert' : 'on'; }
function screens(off, bootOn) { $('#screen-off').style.display = off ? 'flex' : 'none'; $('#boot-screen').style.display = bootOn ? 'flex' : 'none'; }
function powerBtn() {
  if (power === 'booting') return;
  if (power === 'off') {
    if (offAt && Date.now() - offAt < 2500) {                    // POWER dua kali: keluar aplikasi
      $('#off-hint').textContent = 'Menutup perangkat...';
      try { navigator.app?.exitApp?.(); } catch (e) {}
      window.close(); offAt = 0;
      return void setTimeout(() => $('#off-hint').textContent = 'Tekan tombol ⏻ POWER untuk menyalakan', 2500);
    }
    power = 'booting'; ledUpdate(); screens(false, true);
    const bar = $('#boot-screen .bar i'); bar.style.animation = 'none'; void bar.offsetWidth; bar.style.animation = '';
    return void setTimeout(() => { power = 'on'; screens(false, false); ledUpdate(); boot(); }, 1600);
  }
  clearTimeout(idle); Vault.lock(); pendingMnemonic = null; QRS.stop();
  $('#modal').innerHTML = ''; $('#modal').hidden = true; root.innerHTML = '';
  power = 'off'; offAt = Date.now(); ledUpdate(); screens(true, false);
}
// Sentuhan memindahkan sorotan, sehingga tidak ada sorotan ganda
document.addEventListener('pointerdown', e => {
  const el = e.target.closest && e.target.closest('#oled-screen button, #oled-screen summary, #oled-screen select, #oled-screen input:not([type=hidden]), #oled-screen textarea');
  if (!el) return;
  document.querySelectorAll('.dpad-focus').forEach(x => x.classList.remove('dpad-focus')); el.classList.add('dpad-focus');
}, true);
ledUpdate();
