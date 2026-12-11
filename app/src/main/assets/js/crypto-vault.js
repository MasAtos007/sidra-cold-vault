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
  const root = (p, pass) => E.HDNode.fromMnemonic(p.mnemonic, pass || '');
  function build(p, pass) {
    const names = p.names || {};
    if (p.pk) { const a = new ethers.Wallet(p.pk).address; return { pass: '', accounts: [{ address: a, name: names[a.toLowerCase()] || 'Vault 1' }] }; }
    const r = root(p, pass), first = r.derivePath(path(0)).address;
    const n = Math.max(1, (p.counts || {})[first.toLowerCase()] || 1), accounts = [];
    for (let i = 0; i < n; i++) { const a = i ? r.derivePath(path(i)).address : first; accounts.push({ address: a, name: names[a.toLowerCase()] || `Vault ${i + 1}` }); }
    const k = r.derivePath("m/44'/60'/0'"); // hanya data publik
    return { pass: pass || '', accounts, pub: { key: k.publicKey, chain: k.chainCode, fp: r.fingerprint, pfp: k.parentFingerprint } };
  }
  const save = async (p, pin) => localStorage.setItem(K, JSON.stringify({ blob: await enc(pin, p), hd: !p.pk }));
  function wipe() { localStorage.clear(); sessionStorage.clear(); S = null; }
  async function open(pin) {
    const m = meta(), f = (+localStorage.getItem(F) || 0) + 1;
    localStorage.setItem(F, f);                         // hitung SEBELUM mencoba dekripsi
    if (f > MAX) { wipe(); throw new Error('WIPED'); }
    try { const p = await dec(pin, m.blob); localStorage.setItem(F, '0'); return p; }
    catch (e) { if (f >= MAX) { wipe(); throw new Error('WIPED'); } throw new Error(`PIN salah. Sisa percobaan: ${MAX - f}`); }
  }
  async function commit(p, pin) { await save(p, pin); S = build(p, S ? S.pass : ''); }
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
  return {
    exists: () => !!meta(), isHD: () => !!(meta() || {}).hd, wipe, checkMnemonic, checkKey,
    locked: () => !S, pub: () => S.pub, hidden: () => !!S && !!S.pass, accounts: () => S.accounts, lock: () => { S = null; },
    async unlock(pin, pass) { const p = await open(pin); S = build(p, pass); },
    async create(words, pin) {
      const mn = E.entropyToMnemonic(E.randomBytes(words === 24 ? 32 : 16)), p = { mnemonic: mn, names: {}, counts: {} };
      await save(p, pin); S = build(p, ''); return mn;
    },
    async importSeed(text, pin) { const p = { mnemonic: checkMnemonic(text), names: {}, counts: {} }; await save(p, pin); S = build(p, ''); },
    async importKey(pk, pin) { const p = { pk: checkKey(pk), names: {} }; await save(p, pin); S = build(p, ''); },
    async addAccount(pin) { const p = await open(pin); p.counts = p.counts || {}; p.counts[S.accounts[0].address.toLowerCase()] = S.accounts.length + 1; await commit(p, pin); },
    async rename(pin, i, name) { const p = await open(pin); p.names = p.names || {}; p.names[S.accounts[i].address.toLowerCase()] = name.trim().slice(0, 24); await commit(p, pin); },
    reveal: open,
    async changePin(oldPin, newPin) { const p = await open(oldPin); await save(p, newPin); },
    // Kunci privat hanya hidup di dalam callback, lalu referensi dibuang.
    async withWallet(pin, i, fn) {
      let p = await open(pin), w = new ethers.Wallet(p.pk || root(p, S.pass).derivePath(path(i)).privateKey);
      try { if (w.address !== S.accounts[i].address) throw new Error('Alamat tidak cocok dengan sesi'); return await fn(w); }
      finally { p = null; w = null; }
    }
  };
})();
