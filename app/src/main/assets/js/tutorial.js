// Panduan bergambar (tangkapan layar asli, alamat diburamkan): tautkan Cold Vault ke SDA Wallet dan kirim SDA.
(() => {
  const DICT = {"Transfer native SDA": {"en": "Native SDA transfer", "id": "Transfer native SDA"}, "Verifikasi transaksi": {"en": "Verify transaction", "id": "Verifikasi transaksi"}, "Jenis aksi": {"en": "Action type", "id": "Jenis aksi"}, "Pengirim": {"en": "Sender", "id": "Pengirim"}, "Tujuan": {"en": "Destination", "id": "Tujuan"}, "Jumlah": {"en": "Amount", "id": "Jumlah"}, "Estimasi gas fee": {"en": "Estimated gas fee", "id": "Estimasi gas fee"}, "Tanda tangani": {"en": "Sign", "id": "Tanda tangani"}, "Masukkan PIN untuk menandatangani": {"en": "Enter PIN to sign", "id": "Masukkan PIN untuk menandatangani"}, "Dikonfirmasi ✓": {"en": "Confirmed ✓", "id": "Dikonfirmasi ✓"}, "14 Des 2026": {"en": "Dec 14, 2026", "id": "14 Des 2026"}, "Kirim SDA": {"en": "Send SDA", "id": "Kirim SDA"}, "Kelola akun dan pengaturan wallet Anda": {"en": "Manage your accounts and wallet settings", "id": "Kelola akun dan pengaturan wallet Anda"}, "Tambah Account (seed sama)": {"en": "Add Account (same seed)", "id": "Tambah Account (seed sama)"}, "Import dari Seed / PK Lain": {"en": "Import from another Seed / PK", "id": "Import dari Seed / PK Lain"}, "Hubungkan Sidra Cold Vault (Scan QR)": {"en": "Connect Sidra Cold Vault (Scan QR)", "id": "Hubungkan Sidra Cold Vault (Scan QR)"}, "Ubah PIN": {"en": "Change PIN", "id": "Ubah PIN"}, "Kunci Wallet": {"en": "Lock Wallet", "id": "Kunci Wallet"}, "Pilih Address": {"en": "Select Address", "id": "Pilih Address"}, "Pilih wallet untuk transaksi atau lihat saldo": {"en": "Choose a wallet for transactions or to view balance", "id": "Pilih wallet untuk transaksi atau lihat saldo"}, "WALLET PENGIRIM": {"en": "SENDER WALLET", "id": "WALLET PENGIRIM"}, "JUMLAH": {"en": "AMOUNT", "id": "JUMLAH"}, "ALAMAT TUJUAN": {"en": "DESTINATION ADDRESS", "id": "ALAMAT TUJUAN"}, "ATAU PILIH DARI TERSIMPAN": {"en": "OR CHOOSE FROM SAVED", "id": "ATAU PILIH DARI TERSIMPAN"}, "Transaksi aman dan terenkripsi": {"en": "Secure, encrypted transaction", "id": "Transaksi aman dan terenkripsi"}, "Konfirmasi Kirim": {"en": "Confirm Send", "id": "Konfirmasi Kirim"}, "Periksa detail sebelum mengirim": {"en": "Review the details before sending", "id": "Periksa detail sebelum mengirim"}, "Dari": {"en": "From", "id": "Dari"}, "Ke": {"en": "To", "id": "Ke"}, "KE": {"en": "TO", "id": "KE"}, "DARI": {"en": "FROM", "id": "DARI"}, "Kirim Sekarang": {"en": "Send Now", "id": "Kirim Sekarang"}, "Tanda Tangan Air-Gapped": {"en": "Air-Gapped Signing", "id": "Tanda Tangan Air-Gapped"}, "Jenis": {"en": "Type", "id": "Jenis"}, "Nilai SDA": {"en": "SDA Value", "id": "Nilai SDA"}, "Biaya maks": {"en": "Max fee", "id": "Biaya maks"}, "Pindai QR ini dengan Sidra Cold Vault (HP offline)": {"en": "Scan this QR with Sidra Cold Vault (offline phone)", "id": "Pindai QR ini dengan Sidra Cold Vault (HP offline)"}, "Setelah ditandatangani, pindai QR hasilnya": {"en": "After signing, scan the resulting QR", "id": "Setelah ditandatangani, pindai QR hasilnya"}, "Scan QR Tanda Tangan dari Cold Vault": {"en": "Scan Signature QR from Cold Vault", "id": "Scan QR Tanda Tangan dari Cold Vault"}, "Konfirmasi": {"en": "Confirmation", "id": "Konfirmasi"}, "Waktu": {"en": "Time", "id": "Waktu"}, "Saldo:": {"en": "Balance:", "id": "Saldo:"}, "Aktif": {"en": "Active", "id": "Aktif"}, "TRANSAKSI BERHASIL": {"en": "TRANSACTION SUCCESSFUL", "id": "TRANSAKSI BERHASIL"}, "Salin Hash": {"en": "Copy Hash", "id": "Salin Hash"}, "Estimasi Gas": {"en": "Gas Estimate", "id": "Estimasi Gas"}, "Transaksi blockchain bersifat permanen dan tidak dapat dibatalkan.": {"en": "Blockchain transactions are permanent and cannot be undone.", "id": "Transaksi blockchain bersifat permanen dan tidak dapat dibatalkan."}};
  const L = {
    en: { title: 'SDA Wallet Guide', note: 'Redrawn from a real test transaction. Addresses and QR codes are hidden. Labels follow your selected language.',
      a: 'Link the Vault to SDA Wallet', b: 'Send SDA',
      A: [['Open Wallet Manager', 'In SDA Wallet open the Wallet tab, then tap "Connect Sidra Cold Vault (Scan QR)".', 'a1'],
        ['Scan your address QR', 'On Sidra Cold Vault press VAULT and choose "Address QR (For SidraWallet)". Point the SDA Wallet camera at the screen, then choose "Save as Cold Vault (Air-Gapped)". Do not choose "Watch only", it cannot send.', null],
        ['Wallet linked', 'Your wallet now appears in the list with a COLD VAULT badge. Select it to use it.', 'a2']],
      B: [['Fill in the payment', 'Select the Cold Vault wallet, choose the token, enter the amount and the destination address, then tap Send Now.', 'b1'],
        ['Confirm the details', 'Check the amount and destination, then tap "Kirim Sekarang" (Send Now).', 'b2'],
        ['Show the request QR', 'SDA Wallet shows "Air-Gapped Signing" with a QR. Keep it on screen.', 'b3'],
        ['Check and sign on the Cold Vault', 'On the Cold Vault press SCAN and point the camera at that QR. Read the network, recipient and amount, then press Sign and enter your PIN.', 'b4'],
        ['Return the signature', 'The Cold Vault now shows a signature QR. In SDA Wallet tap "Scan Signature QR from Cold Vault" and scan it.', null],
        ['Done', 'SDA Wallet broadcasts the transaction and shows the result. Your keys never left the offline phone.', 'b5']] },
    id: { title: 'Panduan SDA Wallet', note: 'Digambar ulang dari transaksi uji nyata. Alamat dan kode QR disembunyikan. Label mengikuti bahasa pilihan Anda.',
      a: 'Tautkan Vault ke SDA Wallet', b: 'Kirim SDA',
      A: [['Buka Wallet Manager', 'Di SDA Wallet buka tab Wallet, lalu ketuk "Hubungkan Sidra Cold Vault (Scan QR)".', 'a1'],
        ['Pindai QR alamat Anda', 'Di Sidra Cold Vault tekan VAULT dan pilih "QR Alamat (Untuk SidraWallet)". Arahkan kamera SDA Wallet ke layar itu, lalu pilih "Simpan sebagai Cold Vault (Air-Gapped)". Jangan pilih "Pantau Saja", karena tidak bisa mengirim.', null],
        ['Wallet tertaut', 'Wallet Anda kini muncul di daftar dengan lencana COLD VAULT. Pilih untuk memakainya.', 'a2']],
      B: [['Isi pembayaran', 'Pilih wallet Cold Vault, pilih token, isi jumlah dan alamat tujuan, lalu ketuk Send Now.', 'b1'],
        ['Konfirmasi detail', 'Periksa jumlah dan tujuan, lalu ketuk "Kirim Sekarang".', 'b2'],
        ['Tampilkan QR permintaan', 'SDA Wallet menampilkan "Tanda Tangan Air-Gapped" berisi QR. Biarkan tetap di layar.', 'b3'],
        ['Periksa dan tanda tangani di Cold Vault', 'Di Cold Vault tekan SCAN dan arahkan kamera ke QR itu. Baca jaringan, penerima, dan jumlah, lalu tekan Sign dan masukkan PIN.', 'b4'],
        ['Kembalikan tanda tangan', 'Cold Vault kini menampilkan QR tanda tangan. Di SDA Wallet ketuk "Scan QR Tanda Tangan dari Cold Vault" lalu pindai.', null],
        ['Selesai', 'SDA Wallet menyiarkan transaksi dan menampilkan hasilnya. Kunci Anda tidak pernah meninggalkan HP offline.', 'b5']] }
  };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  let LG = 'en'; const tr = k => (DICT[k] && DICT[k][LG]) || k;
  const T = (x, y, k, s = 10, c = '#e8ecf2', w = 400, a = 'start') => `<text x="${x}" y="${y}" font-size="${s}" fill="${c}" font-weight="${w}" text-anchor="${a}" font-family="sans-serif">${esc(tr(k))}</text>`;
  const R = (x, y, w, h, f, st = 'none', rx = 8, d = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${f}" stroke="${st}"${d ? ` stroke-dasharray="${d}"` : ''}/>`;
  const W = (x, y, k, max, s = 8, c = '#8a93a0') => { let l = '', o = []; tr(k).split(' ').forEach(w => { if ((l + ' ' + w).trim().length > max) { o.push(l); l = w; } else l = (l + ' ' + w).trim(); }); o.push(l); return o.map((t, i) => `<text x="${x}" y="${y + i * (s + 3)}" font-size="${s}" fill="${c}" font-family="sans-serif">${esc(t)}</text>`).join(''); };
  const HL = (x, y, w, h) => R(x - 4, y - 4, w + 8, h + 8, 'none', '#E3B35A', h / 2 + 4, '5 3');
  const B = (x, y, w, h, f, k, c = '#fff', hl = 0) => R(x, y, w, h, f, 'none', h / 2) + T(x + w / 2, y + h / 2 + 3.5, k, 10, c, 700, 'middle') + (hl ? HL(x, y, w, h) : '');
  const H = (x, y, w = 90) => R(x, y, w, 9, '#2b3340', 'none', 3) + R(x + 4, y + 2, w * .55, 5, '#3d4757', 'none', 2);
  const Q = (x, y, s) => R(x, y, s, s, '#fff', 'none', 8) + Array.from({ length: 49 }, (_, i) => (i * 7 + i % 5) % 3 ? R(x + 10 + (i % 7) * ((s - 20) / 7), y + 10 + Math.floor(i / 7) * ((s - 20) / 7), (s - 20) / 7 - 1, (s - 20) / 7 - 1, '#bfc4cb', 'none', 1) : '').join('');
  const svg = b => `<svg viewBox="0 0 270 520" width="100%" role="img" aria-hidden="true">${R(1, 1, 268, 518, '#0b0e14', '#2a3240', 18)}${b}</svg>`;
  const row = (y, k, v) => T(14, y, k, 9, '#8a93a0') + (v === '#' ? H(150, y - 8, 106) : T(256, y, v, 9.5, '#e8ecf2', 600, 'end'));
  const card = (y, h, st) => R(12, y, 246, h, '#121722', st || '#232b38', 12);
  const SCR = {
    a1: () => svg(R(14, 18, 26, 26, '#1a1f29') + T(52, 30, 'Wallet Manager', 13, '#fff', 700) + T(52, 43, 'Kelola akun dan pengaturan wallet Anda', 7.5, '#8a93a0')
      + card(58, 64, '#7a4a1c') + R(22, 68, 34, 34, '#3a3f1c') + T(66, 82, 'Account 1', 11, '#fff', 700) + T(128, 82, 'Aktif', 8, '#ff9a3c') + H(66, 92, 100)
      + card(130, 64) + R(22, 140, 34, 34, '#2a1f55') + T(66, 154, 'DompetCoreDao', 11, '#fff', 700) + H(66, 164, 100)
      + R(12, 208, 246, 34, '#0f131a', '#2c3442', 10, '3 3') + T(60, 229, 'Tambah Account (seed sama)', 9.5)
      + R(12, 250, 246, 34, '#0f1a2c', '#1f3a66', 10, '3 3') + T(60, 271, 'Import dari Seed / PK Lain', 9.5, '#6ea8ff', 700)
      + R(12, 292, 246, 34, '#241d12', '#a8842f', 10, '3 3') + T(60, 313, 'Hubungkan Sidra Cold Vault (Scan QR)', 9.5, '#E3B35A', 700) + HL(12, 292, 246, 34)
      + R(12, 340, 246, 34, '#12161d', '#252c38', 10) + T(60, 361, 'Ubah PIN', 9.5, '#fff', 700) + R(12, 382, 246, 34, '#1e0b0b', '#4a1a1a', 10) + T(60, 403, 'Kunci Wallet', 9.5, '#ff6b6b', 700)),
    a2: () => svg(T(135, 40, 'Pilih Address', 14, '#fff', 700, 'middle') + T(135, 56, 'Pilih wallet untuk transaksi atau lihat saldo', 7.5, '#8a93a0', 400, 'middle')
      + [['Account 1', 'FULL ACCESS', '#00c97a'], ['DompetCoreDao', 'FULL ACCESS', '#00c97a'], ['TesColdWallet', 'COLD VAULT', '#E3B35A']].map(([n, b, c], i) => {
        const y = 76 + i * 92; return card(y, 82, i === 2 ? '#0f5a45' : '') + R(22, y + 22, 36, 36, i === 2 ? '#8a6a3a' : '#7c4dff', 'none', 18) + T(40, y + 45, n[0], 14, '#fff', 700, 'middle')
          + T(135, y + 28, n, 11, '#fff', 700, 'middle') + (i === 2 ? T(204, y + 28, 'Aktif', 8, '#00c97a') : '') + H(98, y + 36, 74) + R(98, y + 52, 74, 16, '#0f1a16', c, 8) + T(135, y + 63, b, 7.5, c, 700, 'middle')
          + `<circle cx="226" cy="${y + 41}" r="9" fill="${i === 2 ? '#00c97a' : 'none'}" stroke="${i === 2 ? '#00c97a' : '#2c3442'}" stroke-width="2"/>`; }).join('') + HL(12, 260, 246, 82)),
    b1: () => svg(card(18, 62) + T(135, 36, 'WALLET PENGIRIM', 7.5, '#8a93a0', 400, 'middle') + R(24, 44, 28, 28, '#e0507a', 'none', 8) + T(62, 56, 'TesColdWallet', 11, '#fff', 700) + H(62, 62, 80)
      + R(160, 48, 90, 20, '#17143a', '#a8842f', 10) + T(205, 61, 'COLD VAULT', 8, '#E3B35A', 700, 'middle')
      + card(92, 78) + T(135, 108, 'TOKEN', 7.5, '#8a93a0', 400, 'middle') + T(40, 134, 'SDA', 14, '#fff', 700) + row(160, 'Saldo:', '0.0100 SDA')
      + card(182, 70) + T(135, 198, 'JUMLAH', 7.5, '#8a93a0', 400, 'middle') + T(30, 232, '0.0001', 20, '#fff', 700) + R(206, 214, 40, 22, '#1a1840', '#33307a', 8) + T(226, 229, 'MAX', 8, '#8e84ff', 700, 'middle')
      + card(264, 62) + T(135, 280, 'ALAMAT TUJUAN', 7.5, '#8a93a0', 400, 'middle') + H(30, 300, 170) + R(214, 292, 30, 26, '#1a1840', '#33307a', 8)
      + card(338, 56) + T(135, 354, 'ATAU PILIH DARI TERSIMPAN', 7, '#8a93a0', 400, 'middle') + T(30, 378, 'DompetCoreDao', 9.5, '#6c7686') + H(112, 370, 90)
      + B(12, 420, 246, 38, '#ff5200', 'Send Now', '#fff', 1) + T(135, 476, 'Transaksi aman dan terenkripsi', 7.5, '#6c7686', 400, 'middle')),
    b2: () => svg(T(30, 38, 'Konfirmasi Kirim', 14, '#fff', 700) + T(30, 54, 'Periksa detail sebelum mengirim', 8, '#8a93a0')
      + card(70, 62) + `<circle cx="46" cy="101" r="18" fill="#1c1a14" stroke="#8a6a3a" stroke-width="2"/>` + T(80, 108, '0,0001', 22, '#fff', 700) + T(80, 122, 'SDA', 9, '#8a93a0')
      + card(144, 128) + row(168, 'Dari', 'TesColdWallet') + H(150, 174, 106) + row(204, 'Ke', '#') + row(234, 'Estimasi Gas', '~0.000032 SDA') + T(14, 262, 'Network', 9, '#8a93a0') + T(256, 262, 'SidraChain', 9.5, '#00c97a', 700, 'end')
      + R(12, 284, 246, 50, '#1b1306', '#3d2a0c', 12) + W(26, 304, 'Transaksi blockchain bersifat permanen dan tidak dapat dibatalkan.', 40, 8, '#b98a3a')
      + B(12, 352, 246, 38, '#ff5200', 'Kirim Sekarang', '#fff', 1) + B(12, 402, 246, 32, '#121722', 'Batal', '#8a93a0')),
    b3: () => svg(T(30, 34, 'Tanda Tangan Air-Gapped', 12, '#E3B35A', 700) + card(48, 162) + row(70, 'Jenis', 'Kirim SDA') + row(92, 'Dari', '#') + row(114, 'Ke', '#') + row(136, 'Nilai SDA', '0.0001 SDA') + row(158, 'Biaya maks', '0.000101 SDA') + row(180, 'Nonce', '0') + row(196, 'Chain ID', '97453')
      + R(14, 214, 16, 16, '#6c3fe0', 'none', 8) + W(38, 225, 'Pindai QR ini dengan Sidra Cold Vault (HP offline)', 42, 8, '#cfd6e0') + Q(55, 240, 160)
      + R(14, 410, 16, 16, '#6c3fe0', 'none', 8) + W(38, 421, 'Setelah ditandatangani, pindai QR hasilnya', 42, 8, '#cfd6e0') + B(12, 434, 246, 34, '#7c4dff', 'Scan QR Tanda Tangan dari Cold Vault', '#fff')),
    b4: () => svg(T(14, 34, 'Verifikasi transaksi', 14, '#fff', 700) + R(14, 46, 110, 22, '#0b0e14', '#00c97a', 11) + T(69, 61, 'Sidra Chain (97453)', 8.5, '#00c97a', 700, 'middle')
      + T(14, 94, 'Jenis aksi', 9, '#8a93a0') + T(14, 112, 'Transfer native SDA', 12, '#fff', 700) + T(14, 140, 'Pengirim', 9, '#8a93a0') + T(14, 156, 'Account 1', 10) + H(14, 164, 200)
      + T(14, 192, 'Tujuan', 9, '#8a93a0') + H(14, 202, 200) + T(14, 232, 'Jumlah', 9, '#8a93a0') + T(14, 248, '0.0001 SDA', 11) + T(14, 276, 'Estimasi gas fee', 9, '#8a93a0') + T(14, 292, '0.0001008 SDA', 11)
      + B(12, 326, 246, 36, '#E3B35A', 'Tanda tangani', '#111', 1) + W(14, 392, 'Masukkan PIN untuk menandatangani', 44, 8, '#6c7686')),
    b5: () => svg(`<circle cx="135" cy="62" r="30" fill="#0e3b33" stroke="#157a62" stroke-width="3"/><circle cx="135" cy="62" r="16" fill="#00c97a"/><path d="M127 62 l6 6 l11 -12" fill="none" stroke="#06140f" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>`
      + T(135, 118, 'TRANSAKSI BERHASIL', 8.5, '#8a93a0', 400, 'middle') + T(135, 146, '0,0001', 24, '#fff', 800, 'middle') + T(135, 166, 'SDA', 12, '#ff9a3c', 700, 'middle')
      + row(204, 'DARI', 'TesColdWallet') + H(150, 210, 106) + row(240, 'KE', '#') + row(272, 'Tx Hash', '#') + row(296, 'Block', '#38.761.801') + row(320, 'Konfirmasi', 'Dikonfirmasi ✓') + row(344, 'Waktu', '14 Des 2026')
      + R(12, 372, 118, 32, '#121722', '#2c3442', 12) + T(71, 392, 'Salin Hash', 9.5, '#fff', 700, 'middle') + R(140, 372, 118, 32, '#1d130a', '#5a3410', 12) + T(199, 392, 'Explorer', 9.5, '#ff9a3c', 700, 'middle')
      + B(12, 416, 246, 38, '#00c97a', 'Selesai', '#fff', 1))
  };
  function render(root, lang) {
    LG = lang === 'id' ? 'id' : 'en'; const T = L[LG];
    const sec = (h, steps) => `<h3 class="nh">${h}</h3>` + steps.map((s, i) => `<div class="tstep"><div class="thead"><b class="tn">${i + 1}</b><b>${esc(s[0])}</b></div><p>${esc(s[1])}</p>${s[2] ? `<div class="shot">${SCR[s[2]]()}</div>` : ''}</div>`).join('');
    root.innerHTML = `<div class="tut"><h2>${T.title}</h2><p class="dim">${T.note}</p>${sec(T.a, T.A)}${sec(T.b, T.B)}</div>`;
  }
  window.tutorialView = (root, lang) => {
    render(root, lang || (window.i18n && i18n.lang) || 'en');
    const again = () => { if (root.isConnected && root.querySelector('.tut')) render(root, i18n.lang); else document.removeEventListener('langchange', again); };
    document.addEventListener('langchange', again);
  };
})();
