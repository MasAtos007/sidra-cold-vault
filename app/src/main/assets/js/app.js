const $ = s => document.querySelector(s), root = $('#main');
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let tab = 'vault', sel = 0, hiddenAt = 0, idle = null, pendingMnemonic = null; // seed baru, hanya di memori
const PP_GUIDE = `<div class="guide"><b>Panduan kata ke-13 / ke-25</b><ul><li>Cukup ketik 1 kata sandi tambahan saja (tidak perlu mengetik ulang 12 kata utama).</li><li>Biarkan KOSONG untuk membuka Dompet Utama.</li><li>Berlaku untuk dompet seed yang sedang aktif. Jika diisi kata tambahan, alamat dompet (0x...) akan otomatis berubah menjadi Dompet Rahasia terpisah. Pastikan tidak salah huruf besar/kecil atau spasi karena salah 1 karakter akan membuka alamat kosong yang berbeda.</li></ul></div>`;

// ---------- util UI ----------
function toast(m) { const t = $('#toast'); t.textContent = m; t.hidden = false; setTimeout(() => t.hidden = true, 3500); }
function ask(title, body, ok = 'Lanjut', validate, mount, cancel = 'Batal') {
  return new Promise(res => {
    const m = $('#modal'); m.innerHTML = `<div class="sheet">${tab === 'settings' && !Vault.locked() ? '<button class="back" data-back>← Kembali</button>' : ''}<h3>${esc(title)}</h3>${body}<div class="err"></div><div class="row"><button class="ghost" data-x>${cancel}</button><button data-ok>${ok}</button></div></div>`; m.hidden = false;
    const s = m.firstChild, close = () => { m.hidden = true; m.innerHTML = ''; };
    const back = s.querySelector('[data-back]'); if (back) back.onclick = () => { close(); res(null); };
    mount && mount(s); const f = s.querySelector('input:not([type=hidden]),textarea'); f && f.focus();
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
const seedGrid = t => `<div class="seed">${t.split(' ').map((w, i) => `<span>${i + 1}. ${esc(w)}</span>`).join('')}</div>`;
const addrHtml = a => `<code><mark>${a.slice(0, 8)}</mark>${a.slice(8, -6)}<mark>${a.slice(-6)}</mark></code>`;

// ---------- status, kunci, auto-lock ----------
function modeBadge() { const m = $('#mode'); m.hidden = Vault.locked(); if (!m.hidden) { m.textContent = Vault.hidden() ? 'HIDDEN VAULT' : 'DOMPET UTAMA'; m.className = 'tag ' + (Vault.hidden() ? 'hid' : 'okc'); } }
function netBadge() { const b = $('#badge'), on = navigator.onLine;
  b.className = 'tag ' + (on ? 'bad' : 'ok'); b.textContent = on ? 'ONLINE: matikan internet' : '100% AIR-GAPPED OFFLINE'; }
addEventListener('online', netBadge); addEventListener('offline', netBadge);
function arm() { clearTimeout(idle); if (!Vault.locked()) idle = setTimeout(lock, pendingMnemonic ? 600000 : 120000); }   // 2 menit idle, 10 menit saat mencatat seed
['touchstart', 'click', 'keydown', 'input'].forEach(e => addEventListener(e, arm, true));
function lock() { clearTimeout(idle); Vault.lock(); pendingMnemonic = null; $('#modal').innerHTML = ''; QRS.stop(); boot(); }
$('#lock').onclick = lock;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) hiddenAt = Date.now();
  else if (!Vault.locked() && Date.now() - hiddenAt > 30000) lock();
});

// ---------- boot / unlock / onboarding ----------
function boot() {
  netBadge(); modeBadge(); $('#nav').hidden = true; $('#lock').hidden = true; $('#modal').hidden = true; QRS.stop();
  if (!Vault.exists()) return onboarding(false);
  root.innerHTML = `<h2>Vault terkunci</h2><div class="card">${pinField}
    <details><summary>Kata ke-13 / ke-25 (opsional)</summary>${PP_GUIDE}<input id="pp" type="password" autocomplete="off" autocapitalize="none" placeholder="Kosongkan untuk Dompet Utama"></details>
    <button class="big" id="un">Buka vault</button><div class="err" id="e"></div></div>`;
  const go = async () => {
    try { await Vault.unlock($('#pin').value, $('#pp').value); }
    catch (e) { if (e.message === 'WIPED') return boot(); $('#e').textContent = /^\d{6}$/.test($('#pin').value) ? e.message : 'PIN harus 6 digit angka'; $('#pin').value = ''; return; }
    sel = 0; main();
  };
  $('#un').onclick = go; $('#pin').onkeydown = e => e.key === 'Enter' && go();
}
function onboarding(cancelable) {
  $('#nav').hidden = !cancelable; QRS.stop();
  root.innerHTML = `${cancelable ? '<button class="back" id="bk">← Kembali</button>' : ''}<h2>${cancelable ? 'Tambah Wallet Baru' : 'Sidra Cold Vault'}</h2><p class="dim">${cancelable ? 'Dompet yang sudah ada tetap aman, tidak ditimpa.' : 'Penandatangan transaksi offline.'}</p>
  <input id="wn" maxlength="24" placeholder="Nama dompet (opsional)"><button class="big" id="cw">Buat Seed Baru</button><button class="big ghost" id="is">Impor Seed Phrase</button><button class="big ghost" id="ik">Impor Private Key</button>`;
  if (cancelable) $('#bk').onclick = manageView;
  const getPin = async () => {
    if (!Vault.exists()) return newPin();
    const p = await askPin('Masukkan PIN Anda');
    return p && await attempt(async () => { await Vault.reveal(p); return p; });
  };
  const store = (pin, secret, name) => attempt(async () => { await Vault.addWallet(pin, secret, name); sel = 0; main(); });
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
  QRS.stop(); $('#nav').hidden = false;
  const list = Vault.wallets();
  root.innerHTML = `<button class="back" id="mb">← Kembali</button><h2>Kelola Dompet</h2><p class="dim">Ketuk dompet untuk menggunakannya.</p><div class="list">${list.map(w => `<button class="acct ${w.id === Vault.walletId() ? 'active' : ''}" data-id="${w.id}"><b>${esc(w.name)}</b><small>${w.hd ? 'Seed phrase' : 'Private key'}</small></button>`).join('')}</div>
  <button class="big" id="mn">+ Tambah Wallet Baru</button><button class="big ghost" id="mr">Ubah Nama Wallet Aktif</button><button class="big danger" id="md">Hapus Wallet Aktif</button>`;
  root.querySelectorAll('[data-id]').forEach(b => b.onclick = () => switchTo(b.dataset.id, manageView));
  $('#mn').onclick = () => onboarding(true); $('#mb').onclick = () => go(tab);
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
function main() { $('#nav').hidden = false; $('#lock').hidden = false; go('vault'); arm(); }
document.querySelectorAll('nav button').forEach(b => b.onclick = () => go(b.dataset.t));
function go(t) {
  tab = t; QRS.stop(); modeBadge();                                  // kamera selalu dihentikan saat pindah tab
  document.querySelectorAll('nav button').forEach(b => { const on = b.dataset.t === t; b.classList.toggle('active', on); on ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'); });
  ({ vault: vaultView, scan: scanView, settings: settingsView })[t]();
}

// ---------- Vault ----------
const NETS = [[97453, 'Sidra Chain', 'SDA', '#1f7a5a'], [1, 'Ethereum', 'ETH', '#5b67b7'], [56, 'BNB Smart Chain', 'BNB', '#8a6d12'],
  [137, 'Polygon', 'POL', '#7442c8'], [42161, 'Arbitrum One', 'ARB', '#24689c'], [8453, 'Base', 'BASE', '#2151d1']];
const icon = n => `<svg width="38" height="38" viewBox="0 0 38 38" aria-hidden="true"><circle cx="19" cy="19" r="19" fill="${n[3]}"/><text x="19" y="23" text-anchor="middle" font-size="11" font-weight="700" fill="#fff">${n[2]}</text></svg>`;
function vaultView() {
  const a = Vault.accounts(); if (sel >= a.length) sel = 0; const cur = a[sel];
  root.innerHTML = `<h2>Vault</h2><label class="dim">Ganti Wallet<select id="ws">${Vault.wallets().map(w => `<option value="${w.id}" ${w.id === Vault.walletId() ? 'selected' : ''}>${esc(w.name)}</option>`).join('')}</select></label>
  <div class="row"><button class="ghost sm" id="nw">+ Tambah Wallet Baru</button><button class="ghost sm" id="mg">Kelola Dompet</button></div><p class="dim">Pilih akun yang ingin dipakai:</p>
  <div class="list">${a.map((x, i) => `<button class="acct ${i === sel ? 'active' : ''}" data-i="${i}"><b>${esc(x.name)}</b><code>${x.address}</code></button>`).join('')}</div>
  <div class="row"><button class="ghost sm" id="rn">Edit Nama</button>${Vault.isHD() ? '<button class="ghost sm" id="add">+ Akun</button><button class="ghost sm" id="del">Hapus Akun</button>' : ''}</div>
  <button class="wide ghost" id="pk">Lihat Private Key Akun Ini</button>
  <div class="card qrcard"><div class="seg"><button id="q0">MetaMask QR</button><button id="q2">Address 0x</button></div><div class="dim" id="hint"></div><div id="qr"></div><div class="addr">${addrHtml(cur.address)}<button class="ghost sm" id="cp">Salin</button></div>
</div><h3 class="nh">Jaringan</h3><p class="dim">Alamat Anda sama di semua jaringan ini. Ketuk untuk melihat Chain ID dan QR terima.</p><div class="list">${NETS.map((n, i) => `<button class="net" data-n="${i}">${icon(n)}<span><b>${n[1]}</b><small>${n[2]}</small></span>${i ? '' : '<em>Main Network</em>'}</button>`).join('')}</div>`;
  const q = m => { [0, 2].forEach(i => $('#q' + i).classList.toggle('active', i === m));
    $('#hint').textContent = m ? 'Alamat publik standar untuk menerima koin atau dipantau (Watch-Only) di SidraWallet' : 'Pindai lewat MetaMask / Rabby (Connect Hardware Wallet > QR-based)';
    if (m) return QRS.show($('#qr'), cur.address);
    QRS.stop();
    if (!Vault.isHD()) { $('#qr').textContent = 'Butuh wallet seed phrase'; return; }
    try { QRS.pairing($('#qr'), Vault.pub()); } catch (e) { $('#qr').textContent = 'QR pairing gagal: ' + e.message; } };
  q(Vault.isHD() ? 0 : 2); [0, 2].forEach(i => $('#q' + i).onclick = () => q(i));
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
      root.innerHTML = `<h2>${req.kind === 'tx' ? 'Signed TX' : 'Signature'}</h2><div class="card qrcard"><div id="qr"></div><p class="dim">Pindai dengan HP online untuk broadcast / verifikasi.</p></div><button class="big" id="dn">Selesai</button>`;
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
    + item('s2', 'Lihat & Verifikasi Frasa', 'Cek ulang catatan kata pemulihan Anda')
    + item('s3', 'Buka Hidden Vault', 'Masuk ke dompet rahasia dengan kata tambahan')
    + (Vault.hidden() ? item('s3b', 'Kembali ke Dompet Utama', 'Keluar dari dompet rahasia') : '')
    + item('s5', 'Kelola Dompet', 'Tambah, ganti, ubah nama, atau hapus dompet') + item('s7', 'Lihat Private Key Akun Ini', 'Tampil 30 detik untuk akun yang sedang dipilih')
    + item('s6', 'Riwayat Tanda Tangan', 'Daftar transaksi Dompet Utama yang pernah ditandatangani')
    + item('s4', 'Reset', 'Hapus permanen semua data dompet di HP ini', 'danger');
  $('#s6').onclick = () => ask('Riwayat Tanda Tangan', history_().map(h => `<div class="kv"><b>${new Date(h.t).toLocaleString('id-ID')}, Chain ID ${esc(h.c)}</b>${esc(h.v)}<br><code>${esc(h.to || 'Deploy kontrak')}</code></div>`).join('') || '<p class="dim">Belum ada transaksi yang ditandatangani.</p>', 'Selesai', null, null, 'Tutup');
  $('#s1').onclick = async () => { const o = await askPin('PIN lama'); if (!o) return; const n = await newPin(); if (!n) return;
    try { await Vault.changePin(o, n); toast('PIN diganti'); } catch (e) { e.message === 'WIPED' ? boot() : toast(e.message); } };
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
    const v = await ask('Passphrase (kata ke-25)', PP_GUIDE + '<input id="pp" type="password" autocomplete="off" autocapitalize="none" placeholder="Kata tambahan"><p class="dim">Jika lupa kata ini, dompet rahasia tidak dapat dipulihkan.</p>', 'Buka', v => v.pp ? '' : 'Isi kata tambahan, atau tekan Batal untuk tetap di dompet saat ini');
    if (v) withPin('PIN untuk membuka hidden vault', async pin => { await Vault.unlock(pin, v.pp); sel = 0; go('vault'); toast('Hidden vault aktif'); });
  };
  const b = $('#s3b'); if (b) b.onclick = () => withPin('PIN untuk dompet utama', async pin => { await Vault.unlock(pin, ''); sel = 0; go('vault'); });
  $('#s5').onclick = manageView; $('#s7').onclick = showKey;
  $('#s4').onclick = async () => { const v = await ask('Hapus semua data?', '<p class="dim">Seed & kunci terhapus permanen. Pastikan Anda sudah punya backup.</p>', 'Hapus'); if (v) { Vault.wipe(); boot(); } };
}
boot();

// ---------- tombol perangkat keras ----------
let prevTab = 'vault';
const shown = e => !!e && e.getClientRects().length > 0;
const scope = () => $('#modal').hidden ? $('#main') : $('#modal .sheet');
function move(dir, scroll) {
  const box = scope(), items = [...box.querySelectorAll('button, summary, input:not([type=hidden]), textarea')].filter(shown);
  const at = items.findIndex(e => e.classList.contains('kfocus'));
  const next = items[at < 0 ? (dir > 0 ? 0 : items.length - 1) : at + dir];
  const view = box.getBoundingClientRect(), r = next && next.getBoundingClientRect();
  // Gulir dulu bila item berikutnya masih jauh, agar detail transaksi tidak terlompati
  if (scroll && (!r || r.top > view.bottom + 40 || r.bottom < view.top - 40)) return box.scrollBy({ top: dir * view.height * 0.5, behavior: 'smooth' });
  if (!next) return;
  items.forEach(e => e.classList.remove('kfocus'));
  next.classList.add('kfocus'); next.scrollIntoView({ block: 'nearest' });
}
function side(dir) {
  const topLevel = $('#modal').hidden && !$('#nav').hidden && !$('#main .back') && $('#main #q0, #main #go, #main #s1');
  if (!topLevel) return move(dir);
  const pages = ['q0', 'q2', 'scan', 'settings'];
  const now = tab === 'vault' ? ($('#q2').classList.contains('active') ? 1 : 0) : pages.indexOf(tab);
  const to = pages[now + dir]; if (!to) return;
  const t = to[0] === 'q' ? 'vault' : to;
  if (t !== tab) { prevTab = tab; go(t); }
  if (t === 'vault') $('#' + to).click();
}
const keys = {
  up: () => move(-1, true), down: () => move(1, true), left: () => side(-1), right: () => side(1),
  back() {
    const el = $('#modal').hidden ? $('#main .back, #main #cn, #main #dn') : $('#modal [data-x]');
    if (el) return el.click();
    if (!$('#nav').hidden && tab !== 'vault') { const t = prevTab === tab ? 'vault' : prevTab; prevTab = 'vault'; go(t); }
  },
  ok() {
    const box = scope(), pick = box.querySelector('.kfocus');
    // Tanpa sorotan, OK menjalankan aksi utama layar. Tanda tangan tetap meminta PIN.
    const el = shown(pick) ? pick : $('#modal').hidden ? $('#main #sg, #main #dn, #main #un, #main #go:not([hidden])') : $('#modal [data-ok]');
    if (!el) return toast('Pilih item dengan ▲ ▼');
    if (el.matches('input, textarea')) { const main = $('#modal [data-ok], #main #un'); return main && el.value ? main.click() : el.focus(); }
    el.click();
  },
  scan() {
    if (Vault.locked()) return toast('Buka kunci dulu');
    if (!$('#modal').hidden) return toast('Tutup dialog dulu (BACK)');
    const start = $('#main #go');
    if (start && start.hidden) return scanView();          // kamera menyala atau sedang dibuka
    if (tab !== 'scan') prevTab = tab;
    go('scan'); $('#go').click();
  }
};
document.querySelectorAll('#keypad [data-k]').forEach(b => {
  b.addEventListener('pointerdown', e => { e.preventDefault(); navigator.vibrate?.(25); });
  b.onclick = () => keys[b.dataset.k]();
});
