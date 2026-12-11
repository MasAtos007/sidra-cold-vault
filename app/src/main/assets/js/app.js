const $ = s => document.querySelector(s), root = $('#main');
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let tab = 'vault', sel = 0, hiddenAt = 0;

function toast(m) { const t = $('#toast'); t.textContent = m; t.hidden = false; setTimeout(() => t.hidden = true, 3500); }
function ask(title, body, ok = 'Lanjut', validate) {
  return new Promise(res => {
    const m = $('#modal'); m.innerHTML = `<div class="sheet"><h3>${esc(title)}</h3>${body}<div class="err"></div><div class="row"><button class="ghost" data-x>Batal</button><button data-ok>${ok}</button></div></div>`; m.hidden = false;
    const s = m.firstChild, close = () => { m.hidden = true; m.innerHTML = ''; };
    const f = s.querySelector('input,textarea'); f && f.focus();
    s.querySelector('[data-x]').onclick = () => { close(); res(null); };
    s.querySelector('[data-ok]').onclick = () => {
      const v = {}; s.querySelectorAll('input,textarea').forEach(e => v[e.id] = e.type === 'checkbox' ? e.checked : e.value);
      const e = validate && validate(v); if (e) { s.querySelector('.err').textContent = e; return; }
      close(); res(v);
    };
  });
}
const pinOk = v => /^\d{6}$/.test(v.pin) ? '' : 'PIN harus 6 digit angka';
const pinField = '<input id="pin" type="password" inputmode="numeric" maxlength="6" autocomplete="off" placeholder="PIN 6 digit">';
async function askPin(title) { const v = await ask(title, pinField, 'Lanjut', pinOk); return v && v.pin; }
async function newPin() {
  const v = await ask('Buat PIN 6 digit', '<input id="pin" type="password" inputmode="numeric" maxlength="6" placeholder="PIN baru"><input id="pin2" type="password" inputmode="numeric" maxlength="6" placeholder="Ulangi PIN">', 'Simpan',
    v => pinOk(v) || (v.pin !== v.pin2 ? 'PIN tidak sama' : ''));
  return v && v.pin;
}
async function withPin(title, fn) {
  const pin = await askPin(title); if (!pin) return;
  try { return await fn(pin); } catch (e) { if (e.message === 'WIPED') { toast('5x PIN salah: vault dihapus permanen'); boot(); } else toast(e.message); }
}
function showSeed(text, title = 'Catat offline, jangan difoto') {
  return ask(title, `<div class="seed">${text.split(' ').map((w, i) => `<span>${i + 1}. ${esc(w)}</span>`).join('')}</div>`, 'Tutup');
}

// ---------- status & boot ----------
function netBadge() { const b = $('#badge'), on = navigator.onLine;
  b.className = 'badge ' + (on ? 'bad' : 'ok'); b.textContent = on ? 'JARINGAN AKTIF: matikan WiFi & data seluler' : '100% AIR-GAPPED OFFLINE VAULT'; }
addEventListener('online', netBadge); addEventListener('offline', netBadge);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) hiddenAt = Date.now();
  else if (Vault.exists() && Date.now() - hiddenAt > 30000) { QRS.stop(); boot(); }
});

function boot() {
  netBadge(); $('#nav').hidden = true; $('#modal').hidden = true;
  if (!Vault.exists()) return onboarding();
  root.innerHTML = `<h2>Vault terkunci</h2><div class="card">${pinField}<button class="big" id="un">Buka vault</button><div class="err" id="e"></div></div>`;
  const go = async () => { try { await Vault.reveal($('#pin').value); } catch (e) { if (e.message === 'WIPED') return boot(); $('#e').textContent = e.message; $('#pin').value = ''; return; } main(); };
  $('#un').onclick = go;
}
function onboarding() {
  root.innerHTML = `<h2>Sidra Cold Vault</h2><p class="dim">Penandatangan transaksi offline. Kunci tidak pernah meninggalkan perangkat ini.</p>
  <button class="big" id="c12">Buat dompet baru (12 kata)</button><button class="big ghost" id="c24">Buat dompet baru (24 kata)</button>
  <button class="big ghost" id="is">Pulihkan dari seed phrase</button><button class="big ghost" id="ik">Impor private key</button>`;
  const create = words => async () => { const pin = await newPin(); if (!pin) return;
    const mn = await Vault.create(words, pin);
    await ask('Seed phrase Anda', `<div class="seed">${mn.split(' ').map((w, i) => `<span>${i + 1}. ${w}</span>`).join('')}</div><p class="dim">Tulis di kertas. Siapa pun yang punya kata ini menguasai dana Anda.</p><label><input id="ok" type="checkbox" style="width:auto"> Sudah saya catat</label>`, 'Lanjut', v => v.ok ? '' : 'Centang setelah mencatat'); main(); };
  $('#c12').onclick = create(12); $('#c24').onclick = create(24);
  $('#is').onclick = async () => { const v = await ask('Pulihkan dompet', '<textarea id="mn" placeholder="12 / 24 kata seed phrase"></textarea><input id="pp" placeholder="Passphrase (kata ke-25, opsional)">', 'Lanjut', v => v.mn.trim() ? '' : 'Isi seed phrase');
    if (!v) return; const pin = await newPin(); if (!pin) return;
    try { await Vault.importSeed(v.mn, v.pp, pin); main(); } catch (e) { toast(e.message); } };
  $('#ik').onclick = async () => { const v = await ask('Impor private key', '<input id="pk" type="password" placeholder="0x... (64 hex)">', 'Lanjut', v => v.pk.trim() ? '' : 'Isi private key');
    if (!v) return; const pin = await newPin(); if (!pin) return;
    try { await Vault.importKey(v.pk, pin); main(); } catch (e) { toast('Private key tidak valid'); } };
}

// ---------- main ----------
function main() { $('#nav').hidden = false; go(tab); }
document.querySelectorAll('nav button').forEach(b => b.onclick = () => go(b.dataset.t));
function go(t) { tab = t; QRS.stop(); document.querySelectorAll('nav button').forEach(b => b.classList.toggle('on', b.dataset.t === t));
  ({ vault: vaultView, scan: scanView, settings: settingsView })[t](); }

function vaultView() {
  const a = Vault.accounts(); if (sel >= a.length) sel = 0; const cur = a[sel];
  root.innerHTML = `<h2>Vault</h2><div class="list">${a.map((x, i) => `<button class="acct ${i === sel ? 'on' : ''}" data-i="${i}"><b>${esc(x.name)}</b><code>${x.address}</code></button>`).join('')}</div>
  <div class="card qrcard"><div class="dim">Pairing ke aplikasi watch-only (Sidra Chain, SDA)</div><div id="qr"></div><code>${cur.address}</code>
  <div class="row"><button class="ghost" id="q1">QR Pairing</button><button class="ghost" id="q2">QR alamat polos</button></div></div>
  ${Vault.isHD() ? '<button class="wide ghost" id="add">Tambah akun baru</button>' : ''}`;
  const q = j => QRS.show($('#qr'), j ? JSON.stringify({ type: 'sidra-watch-only', chainId: 97453, address: cur.address, name: cur.name }) : cur.address);
  q(true); $('#q1').onclick = () => q(true); $('#q2').onclick = () => q(false);
  root.querySelectorAll('.acct').forEach(b => b.onclick = () => { sel = +b.dataset.i; vaultView(); });
  const add = $('#add'); if (add) add.onclick = () => withPin('PIN untuk tambah akun', async pin => { await Vault.addAccount(pin); sel = Vault.accounts().length - 1; vaultView(); });
}

function scanView() {
  root.innerHTML = `<h2>Scan Sign</h2><div id="reader"></div><p class="dim" id="sp">Pindai QR transaksi atau pesan dari HP online.</p><button class="big" id="go">Mulai scan</button>`;
  $('#go').onclick = () => QRS.scan(async txt => { await QRS.stop(); try { review(QRS.parse(txt)); } catch (e) { toast(e.message); scanView(); } }, p => $('#sp').textContent = p)
    .catch(e => toast('Kamera gagal: ' + e));
}

function review(req) {
  const a = Vault.accounts(); let idx = req.from ? a.findIndex(x => x.address.toLowerCase() === req.from.toLowerCase()) : sel;
  if (idx < 0) { toast('Alamat pengirim tidak ada di vault ini'); return scanView(); }
  let html = `<h2>${req.kind === 'tx' ? 'Verifikasi transaksi' : 'Verifikasi pesan'}</h2>`;
  const kv = (k, v) => `<div class="kv"><b>${k}</b><code>${esc(v)}</code></div>`;
  if (req.kind === 'tx') {
    const d = QRS.describe(req.tx);
    html += d.w.map(x => `<div class="warn">${esc(x)}</div>`).join('') + kv('Jenis', d.type) + kv('Pengirim', a[idx].address) + kv('Tujuan', d.to)
      + kv('Jumlah', d.value + ' SDA') + kv('Estimasi gas fee', d.fee + ' SDA') + kv('Chain ID', d.chainId) + (d.extra ? kv('Detail', d.extra) : '');
  } else html += kv('Penandatangan', a[idx].address) + kv(`Pesan (${req.enc})`, req.message);
  root.innerHTML = html + '<button class="big" id="sg">Tanda tangani</button><button class="big ghost" id="cn">Tolak</button>';
  $('#cn').onclick = scanView;
  $('#sg').onclick = () => withPin('Masukkan PIN untuk menandatangani', async pin => {
    const out = await Vault.withWallet(pin, idx, w => req.kind === 'tx' ? QRS.signTx(w, req) : QRS.signMsg(w, req));
    root.innerHTML = `<h2>${req.kind === 'tx' ? 'Signed TX' : 'Signature'}</h2><div class="card qrcard"><div id="qr"></div><p class="dim">Pindai dengan HP online untuk broadcast / verifikasi.</p></div><button class="big" id="dn">Selesai</button>`;
    QRS.show($('#qr'), out); $('#dn').onclick = scanView;
  });
}

function settingsView() {
  root.innerHTML = `<h2>Settings</h2><button class="big ghost" id="s1">Ganti PIN</button><button class="big ghost" id="s2">Cek seed phrase</button>
  <button class="big ghost" id="s3">Tambah passphrase (hidden wallet)</button><button class="big danger" id="s4">Factory reset / hapus vault</button>`;
  $('#s1').onclick = async () => { const o = await askPin('PIN lama'); if (!o) return; const n = await newPin(); if (!n) return;
    try { await Vault.changePin(o, n); toast('PIN diganti'); } catch (e) { e.message === 'WIPED' ? boot() : toast(e.message); } };
  $('#s2').onclick = () => withPin('PIN untuk melihat seed', async pin => { const p = await Vault.reveal(pin);
    p.mnemonic ? await showSeed(p.mnemonic + (p.pass ? '' : '')) : await ask('Private key', `<code>${p.pk}</code>`, 'Tutup'); });
  $('#s3').onclick = async () => { const v = await ask('Passphrase (kata ke-25)', '<input id="pp" type="password" placeholder="Passphrase"><p class="dim">Mengubah passphrase menghasilkan alamat yang BERBEDA. Hanya untuk vault seed phrase.</p>', 'Terapkan', v => v.pp ? '' : 'Isi passphrase');
    if (!v) return; if (!Vault.isHD()) return toast('Hanya untuk vault seed phrase');
    withPin('PIN untuk menerapkan', async pin => { await Vault.setPassphrase(pin, v.pp); sel = 0; toast('Passphrase diterapkan'); }); };
  $('#s4').onclick = async () => { const v = await ask('Hapus semua data?', '<p class="dim">Seed & kunci terhapus permanen. Pastikan Anda sudah punya backup.</p>', 'Hapus', null); if (v) { Vault.wipe(); boot(); } };
}
boot();
