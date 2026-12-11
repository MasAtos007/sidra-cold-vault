const $ = s => document.querySelector(s), root = $('#main');
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let tab = 'vault', sel = 0, hiddenAt = 0, idle = null, pendingMnemonic = null; // seed baru, hanya di memori
const PP_GUIDE = `<div class="guide"><b>Panduan kata ke-13 / ke-25</b><ul><li>Cukup ketik 1 kata sandi tambahan saja (tidak perlu mengetik ulang 12 kata utama).</li><li>Biarkan KOSONG untuk membuka Dompet Utama.</li><li>Jika diisi kata tambahan, alamat dompet (0x...) akan otomatis berubah menjadi Dompet Rahasia terpisah. Pastikan tidak salah huruf besar/kecil atau spasi karena salah 1 karakter akan membuka alamat kosong yang berbeda.</li></ul></div>`;

// ---------- util UI ----------
function toast(m) { const t = $('#toast'); t.textContent = m; t.hidden = false; setTimeout(() => t.hidden = true, 3500); }
function ask(title, body, ok = 'Lanjut', validate, mount, cancel = 'Batal') {
  return new Promise(res => {
    const m = $('#modal'); m.innerHTML = `<div class="sheet"><h3>${esc(title)}</h3>${body}<div class="err"></div><div class="row"><button class="ghost" data-x>${cancel}</button><button data-ok>${ok}</button></div></div>`; m.hidden = false;
    const s = m.firstChild, close = () => { m.hidden = true; m.innerHTML = ''; };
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
function netBadge() { const b = $('#badge'), on = navigator.onLine;
  b.className = 'badge ' + (on ? 'bad' : 'ok'); b.textContent = on ? 'JARINGAN AKTIF: matikan WiFi & data seluler' : '100% AIR-GAPPED OFFLINE VAULT'; }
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
  netBadge(); $('#nav').hidden = true; $('#lock').hidden = true; $('#modal').hidden = true; QRS.stop();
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
  $('#nav').hidden = true;
  root.innerHTML = `<h2>${cancelable ? 'Tambah / Pulihkan Dompet' : 'Sidra Cold Vault'}</h2><p class="dim">${cancelable ? 'Dompet saat ini akan DIGANTI setelah proses selesai.' : 'Penandatangan transaksi offline. Kunci tidak pernah meninggalkan perangkat ini.'}</p>
  <button class="big" id="cw">Buat Dompet Baru</button><button class="big ghost" id="iw">Pulihkan Dompet Lama</button>${cancelable ? '<button class="big ghost" id="bk">Batal</button>' : ''}`;
  if (cancelable) $('#bk').onclick = main;
  const confirmReplace = async () => !Vault.exists() || await ask('Ganti dompet?', '<div class="warn">Peringatan: Dompet saat ini akan diganti. Pastikan Anda sudah mencatat 12 kata dompet lama!</div>', 'Ya, lanjutkan', null, s => s.querySelector('[data-ok]').className = 'danger');
  $('#cw').onclick = async () => {
    if (!await confirmReplace()) return;
    const w = await ask('Jumlah kata seed', '<div class="seg"><button type="button" class="active" data-w="12">12 kata</button><button type="button" data-w="24">24 kata</button></div><input id="words" type="hidden" value="12">', 'Lanjut', null, s => segs(s, 'data-w', 'words'));
    if (!w) return; const pin = await newPin(); if (!pin) return;
    pendingMnemonic = ethers.utils.entropyToMnemonic(ethers.utils.randomBytes(+w.words === 24 ? 32 : 16)); arm();
    const ok = await ask('Seed phrase baru (belum disimpan)', seedGrid(pendingMnemonic) + '<p class="dim">Tulis berurutan di kertas. Siapa pun yang memiliki kata ini menguasai dana Anda. Dompet baru disimpan hanya setelah Anda menekan tombol simpan.</p>', 'Saya Sudah Catat & Simpan', null, null, 'Batal / Tutup');
    const mn = pendingMnemonic; pendingMnemonic = null; arm();
    if (!ok || !mn) { toast('Dibatalkan, tidak ada yang disimpan'); return; }
    try { await Vault.importSeed(mn, pin); sel = 0; main(); } catch (e) { toast(e.message); }
  };
  $('#iw').onclick = async () => {
    if (!await confirmReplace()) return;
    const v = await ask('Import / Recovery Wallet',
      `<div class="seg"><button type="button" class="active" data-m="seed">Seed Phrase</button><button type="button" data-m="pk">Private Key</button></div><input id="mode" type="hidden" value="seed">
       <div id="p-seed"><textarea id="mn" placeholder="12 atau 24 kata, dipisah spasi" autocapitalize="none" autocorrect="off" spellcheck="false"></textarea><p class="dim">Spasi berlebih dan huruf besar dirapikan otomatis. Passphrase (kata ke-25) dimasukkan saat membuka vault.</p></div>
       <div id="p-pk" hidden><input id="pk" type="password" autocomplete="off" placeholder="0x… (64 hex)"></div>`, 'Lanjut',
      v => { try { v.mode === 'seed' ? Vault.checkMnemonic(v.mn) : Vault.checkKey(v.pk); return ''; } catch (e) { return e.message; } },
      s => segs(s, 'data-m', 'mode', m => { s.querySelector('#p-seed').hidden = m !== 'seed'; s.querySelector('#p-pk').hidden = m !== 'pk'; }));
    if (!v) return; const pin = await newPin(); if (!pin) return;
    try { v.mode === 'seed' ? await Vault.importSeed(v.mn, pin) : await Vault.importKey(v.pk, pin); sel = 0; main(); } catch (e) { toast(e.message); }
  };
}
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
  tab = t; QRS.stop();                                  // kamera selalu dihentikan saat pindah tab
  document.querySelectorAll('nav button').forEach(b => { const on = b.dataset.t === t; b.classList.toggle('active', on); on ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'); });
  ({ vault: vaultView, scan: scanView, settings: settingsView })[t]();
}

// ---------- Vault ----------
const NETS = [[97453, 'Sidra Chain', 'SDA', '#1f7a5a'], [1, 'Ethereum', 'ETH', '#5b67b7'], [56, 'BNB Smart Chain', 'BNB', '#8a6d12'],
  [137, 'Polygon', 'POL', '#7442c8'], [42161, 'Arbitrum One', 'ARB', '#24689c'], [8453, 'Base', 'BASE', '#2151d1']];
const icon = n => `<svg width="38" height="38" viewBox="0 0 38 38" aria-hidden="true"><circle cx="19" cy="19" r="19" fill="${n[3]}"/><text x="19" y="23" text-anchor="middle" font-size="11" font-weight="700" fill="#fff">${n[2]}</text></svg>`;
function vaultView() {
  const a = Vault.accounts(); if (sel >= a.length) sel = 0; const cur = a[sel];
  root.innerHTML = `<h2>Vault <span class="chip ${Vault.hidden() ? 'hid' : 'okc'}">Mode: ${Vault.hidden() ? 'Hidden Vault' : 'Dompet Utama'}</span></h2>
  <div class="list">${a.map((x, i) => `<button class="acct ${i === sel ? 'active' : ''}" data-i="${i}"><b>${esc(x.name)}</b><code>${x.address}</code></button>`).join('')}</div>
  <div class="row"><button class="ghost sm" id="rn">Ganti nama akun</button>${Vault.isHD() ? '<button class="ghost sm" id="add">+ Tambah Akun Baru</button>' : ''}</div>
  <div class="card qrcard"><div class="seg"><button id="q0">MetaMask QR</button><button id="q2">Alamat 0x</button><button id="q1">Sidra JSON</button></div><div class="dim" id="hint"></div><div id="qr"></div>${addrHtml(cur.address)}
</div><h3 class="nh">Jaringan</h3><div class="list">${NETS.map((n, i) => `<button class="net" data-n="${i}">${icon(n)}<span><b>${n[1]}</b><small>${n[2]}</small></span>${i ? '' : '<em>Main Network</em>'}</button>`).join('')}</div>`;
  const q = m => { [0, 1, 2].forEach(i => $('#q' + i).classList.toggle('active', i === m));
    $('#hint').textContent = ['Pilih MetaMask QR untuk menautkan ke aplikasi MetaMask/Rabby lewat kamera. Di aplikasi: Connect Hardware Wallet > QR-based.',
      'Pilih Sidra JSON agar aplikasi SidraWallet bisa memantau saldo (hanya lihat, tanpa kunci rahasia).',
      'Pilih Alamat 0x untuk menerima kiriman koin. Pengirim cukup memindai QR ini.'][m];
    if (m === 0) { if (!Vault.isHD()) { $('#qr').textContent = 'Butuh vault seed phrase'; return QRS.stop(); } try { QRS.pairing($('#qr'), Vault.pub()); } catch (e) { QRS.stop(); $('#qr').textContent = 'QR pairing gagal: ' + e.message; } return; }
    QRS.show($('#qr'), m === 1 ? JSON.stringify({ type: 'sidra-watch-only', chainId: 97453, address: cur.address, name: cur.name }) : cur.address); };
  q(Vault.isHD() ? 0 : 2); [0, 1, 2].forEach(i => $('#q' + i).onclick = () => q(i));
  root.querySelectorAll('.net').forEach(b => b.onclick = () => { const n = NETS[b.dataset.n];
    ask(n[1], `<p>Chain ID ${n[0]}, simbol ${n[2]}</p><div class="guide">Semua jaringan EVM menggunakan alamat 0x... yang sama, cukup atur RPC jaringan tujuan di HP online Anda.</div><div class="qrcard"><div id="nq" class="qrbox"></div></div>${addrHtml(cur.address)}`, 'Selesai', null,
      s => new QRCode(s.querySelector('#nq'), { text: cur.address, width: 220, height: 220 }), 'Tutup'); });
  root.querySelectorAll('.acct').forEach(b => b.onclick = () => { sel = +b.dataset.i; vaultView(); });
  $('#rn').onclick = async () => { const v = await ask('Ganti nama akun', `<input id="nm" maxlength="24" value="${esc(cur.name)}" placeholder="mis. Tabungan Utama">`, 'Simpan', v => v.nm.trim() ? '' : 'Nama tidak boleh kosong');
    if (v) withPin('PIN untuk menyimpan nama', async pin => { await Vault.rename(pin, sel, v.nm); vaultView(); }); };
  const add = $('#add'); if (add) add.onclick = () => withPin('PIN untuk menambah akun', async pin => { await Vault.addAccount(pin); sel = Vault.accounts().length - 1; vaultView(); });
}

// ---------- Scan & Sign ----------
function scanView() {
  root.innerHTML = `<h2>Scan Sign</h2><div id="reader"></div><div class="guide">Arahkan kamera ke kode QR transaksi dari HP online (MetaMask atau SidraWallet) untuk memeriksa detail dan menandatangani secara offline.</div><p class="dim" id="sp"></p><button class="big" id="go">Mulai scan</button>`;
  $('#go').onclick = () => QRS.scan(async txt => { await QRS.stop(); try { review(QRS.parse(txt)); } catch (e) { toast(e.message); scanView(); } }, p => $('#sp').textContent = p)
    .catch(e => toast('Kamera gagal: ' + e));
}
function review(req) {
  const a = Vault.accounts();
  if (req.ur && (!Vault.isHD() || req.fp !== Vault.pub().fp.slice(2))) { toast('Permintaan ini untuk dompet lain'); return scanView(); }
  if (req.ur && req.kind === 'tx' && req.chainId !== req.tx.chainId) { toast('Chain ID tidak konsisten'); return scanView(); }
  const idx = req.ur ? (req.index < a.length ? req.index : -1) : req.from ? a.findIndex(x => x.address.toLowerCase() === req.from.toLowerCase()) : sel;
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
    + item('s5', 'Tambah / Pulihkan Dompet', 'Buat dompet baru atau masukkan dompet lama')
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
  $('#s5').onclick = () => withPin('PIN dompet saat ini', async pin => { await Vault.reveal(pin); onboarding(true); });
  $('#s4').onclick = async () => { const v = await ask('Hapus semua data?', '<p class="dim">Seed & kunci terhapus permanen. Pastikan Anda sudah punya backup.</p>', 'Hapus'); if (v) { Vault.wipe(); boot(); } };
}
boot();
