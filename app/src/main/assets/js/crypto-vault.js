// Vault terenkripsi (AES-256-GCM + PBKDF2 100k). Passphrase TIDAK pernah disimpan: ia hanya hidup di sesi.
const Vault = (() => {
  const K = 'cv_vault', F = 'cv_fails', MAX = 5, E = ethers.utils;
  const te = new TextEncoder(), td = new TextDecoder();
  const b64 = u => btoa(String.fromCharCode(...u)), ub = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const meta = () => JSON.parse(localStorage.getItem(K) || 'null');
  const path = i => `m/44'/60'/0'/0/${i}`;
  let S = null; // sesi: { pass, accounts:[{address,name}] } - tanpa kunci privat

  async function key(pin, salt) {
    const m = await crypto.subtle.importKey('raw', te.encode(pin), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: 100000, hash: 'SHA-256' }, m,
      { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  }
  async function enc(pin, o) {
    const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
    const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await key(pin, salt), te.encode(JSON.stringify(o)));
    return { salt: b64(salt), iv: b64(iv), ct: b64(new Uint8Array(ct)) };
  }
  async function dec(pin, b) {
    const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: ub(b.iv) }, await key(pin, ub(b.salt)), ub(b.ct));
    return JSON.parse(td.decode(pt));
  }
  const root = (w, pass) => E.HDNode.fromMnemonic(w.mnemonic, pass || '');
  // Format lama (satu dompet) dibungkus menjadi wallets[]; nama dan jumlah akun ikut terbawa.
  const upgrade = p => p.wallets ? p : { wallets: [{ ...p, id: 'w1', name: 'Dompet 1' }], active: 'w1' };
  const find = (d, id) => d.wallets.find(w => w.id === id) || d.wallets[0];
  function build(d, id, pass) {
    const w = find(d, id), names = w.names || {};
    const base = { wid: w.id, hd: !w.pk, wallets: d.wallets.map(x => ({ id: x.id, name: x.name, hd: !x.pk })) };
    const acct = (a, i, n) => ({ i, address: a, name: names[a.toLowerCase()] || `Akun ${n}` });
    if (w.pk) return { ...base, pass: '', accounts: [acct(new ethers.Wallet(w.pk).address, 0, 1)] };
    const r = root(w, pass), first = r.derivePath(path(0)).address, f = first.toLowerCase();
    const n = (w.counts || {})[f] || 1, gone = (w.removed || {})[f] || [], accounts = [];
    for (let i = 0; i < n; i++) if (!gone.includes(i)) accounts.push(acct(i ? r.derivePath(path(i)).address : first, i, i + 1));
    const k = r.derivePath("m/44'/60'/0'"); // hanya data publik
    return { ...base, first: f, pass: pass || '', accounts, pub: { key: k.publicKey, chain: k.chainCode, fp: r.fingerprint, pfp: k.parentFingerprint } };
  }
  const save = async (d, pin) => localStorage.setItem(K, JSON.stringify({ blob: await enc(pin, d) }));
  function wipe() { localStorage.clear(); sessionStorage.clear(); S = null; try { window.SidraBio && window.SidraBio.disable(); } catch (e) {} }
  async function open(pin) {
    const m = meta(), f = (+localStorage.getItem(F) || 0) + 1;
    localStorage.setItem(F, f);                         // hitung SEBELUM mencoba dekripsi
    if (f > MAX) { wipe(); throw new Error('WIPED'); }
    try { const p = await dec(pin, m.blob); localStorage.setItem(F, '0'); return upgrade(p); }
    catch (e) { if (f >= MAX) { wipe(); throw new Error('WIPED'); } throw new Error(`PIN salah. Sisa percobaan: ${MAX - f}`); }
  }
  // Ubah data, simpan terenkripsi, lalu bangun ulang sesi.
  async function edit(pin, fn) {
    const d = await open(pin), w = find(d, S.wid);
    const next = fn(d, w) || S.wid, pass = next === S.wid ? S.pass : '';
    d.active = next; await save(d, pin); S = build(d, next, pass);
  }
  function checkMnemonic(text) {
    const mn = text.trim().toLowerCase().replace(/\s+/g, ' '), w = mn ? mn.split(' ') : [];
    if (w.length !== 12 && w.length !== 24) throw new Error(`Seed harus 12 atau 24 kata (terbaca ${w.length} kata)`);
    const bad = w.filter(x => ethers.wordlists.en.getWordIndex(x) === -1);
    if (bad.length) throw new Error('Kata tidak ada di kamus BIP-39: ' + [...new Set(bad)].join(', '));
    if (!E.isValidMnemonic(mn)) throw new Error('Checksum seed phrase tidak cocok. Periksa urutan kata.');
    return mn;
  }
  function checkKey(pk) {
    pk = pk.trim(); if (!pk.startsWith('0x')) pk = '0x' + pk;
    if (!/^0x[0-9a-fA-F]{64}$/.test(pk)) throw new Error('Private key harus 64 karakter heksadesimal');
    new ethers.Wallet(pk); return pk;
  }
  const clean = n => n.trim().slice(0, 24);
  const secretOf = async pin => find(await open(pin), S.wid);
  const keyOf = (w, i) => w.pk || root(w, S.pass).derivePath(path(S.accounts[i].i)).privateKey;
  return {
    exists: () => !!meta(), wipe, checkMnemonic, checkKey,
    isHD: () => !!S && S.hd, locked: () => !S, pub: () => S.pub, hidden: () => !!S && !!S.pass,
    accounts: () => S.accounts, wallets: () => S.wallets, walletId: () => S.wid, lock: () => { S = null; },
    async unlock(pin, pass) {
      const d = await open(pin);
      if (pass && find(d, d.active).pk) throw new Error('Dompet aktif memakai private key. Kosongkan kata tambahan.');
      S = build(d, d.active, pass);
    },
    // Selalu MENAMBAH dompet, tidak pernah menimpa.
    async addWallet(pin, secret, name) {
      const first = !meta(), d = first ? { wallets: [] } : await open(pin);
      const w = secret.pk ? { pk: checkKey(secret.pk) } : { mnemonic: checkMnemonic(secret.mnemonic) };
      if (d.wallets.some(x => w.pk ? (x.pk || '').toLowerCase() === w.pk.toLowerCase() : x.mnemonic === w.mnemonic)) throw new Error('Dompet ini sudah ada di daftar');
      Object.assign(w, { id: 'w' + Date.now(), name: clean(name || '') || `Dompet ${d.wallets.length + 1}`, names: {} });
      d.wallets.push(w); d.active = w.id; await save(d, pin); S = build(d, w.id, '');
    },
    switchWallet: (pin, id) => edit(pin, () => id),
    renameWallet: (pin, name) => edit(pin, (d, w) => { w.name = clean(name); }),
    deleteWallet: pin => edit(pin, (d, w) => {
      if (d.wallets.length < 2) throw new Error('Dompet terakhir tidak bisa dihapus');
      d.wallets = d.wallets.filter(x => x !== w); return d.wallets[0].id;
    }),
    rename: (pin, i, name) => edit(pin, (d, w) => { (w.names = w.names || {})[S.accounts[i].address.toLowerCase()] = clean(name); }),
    // Akun yang pernah dihapus dimunculkan lagi lebih dulu.
    addAccount: pin => edit(pin, (d, w) => {
      const gone = (w.removed || {})[S.first];
      if (gone && gone.length) gone.shift();
      else { w.counts = w.counts || {}; w.counts[S.first] = (w.counts[S.first] || 1) + 1; }
    }),
    deleteAccount: (pin, i) => edit(pin, (d, w) => {
      if (S.accounts.length < 2) throw new Error('Akun terakhir tidak bisa dihapus');
      w.removed = w.removed || {}; w.removed[S.first] = [...(w.removed[S.first] || []), S.accounts[i].i].sort((a, b) => a - b);
    }),
    reveal: secretOf,
    async privateKey(pin, i) { return keyOf(await secretOf(pin), i); },
    async changePin(oldPin, newPin) { await save(await open(oldPin), newPin); },
    // Kunci privat hanya hidup di dalam callback, lalu referensi dibuang.
    async withWallet(pin, i, fn) {
      let w = new ethers.Wallet(keyOf(await secretOf(pin), i));
      try { if (w.address !== S.accounts[i].address) throw new Error('Alamat tidak cocok dengan sesi'); return await fn(w); }
      finally { w = null; }
    }
  };
})();
