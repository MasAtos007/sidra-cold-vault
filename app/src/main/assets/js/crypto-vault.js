// Vault terenkripsi: AES-256-GCM + PBKDF2(100k) di localStorage. Auto-wipe setelah 5 PIN salah.
const Vault = (() => {
  const K = 'cv_vault', F = 'cv_fails', MAX = 5, E = ethers.utils;
  const te = new TextEncoder(), td = new TextDecoder();
  const b64 = u => btoa(String.fromCharCode(...u)), ub = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const meta = () => JSON.parse(localStorage.getItem(K) || 'null');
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
  const derive = (p, i) => p.pk ? new ethers.Wallet(p.pk)
    : new ethers.Wallet(E.HDNode.fromMnemonic(p.mnemonic, p.pass || '').derivePath(`m/44'/60'/0'/0/${i}`).privateKey);
  async function save(p, pin) {
    const old = (meta() || {}).accounts || [];
    const accounts = Array.from({ length: p.n }, (_, i) => ({ name: (old[i] && old[i].name) || `Vault ${i + 1}`, address: derive(p, i).address }));
    localStorage.setItem(K, JSON.stringify({ blob: await enc(pin, p), hd: !p.pk, accounts }));
  }
  function wipe() { localStorage.clear(); sessionStorage.clear(); }
  async function unlock(pin) {
    const m = meta(); let f = (+localStorage.getItem(F) || 0) + 1;
    localStorage.setItem(F, f);                       // hitung SEBELUM mencoba dekripsi
    if (f > MAX) { wipe(); throw new Error('WIPED'); }
    try { const p = await dec(pin, m.blob); localStorage.setItem(F, '0'); return p; }
    catch (e) {
      if (f >= MAX) { wipe(); throw new Error('WIPED'); }
      throw new Error(`PIN salah. Sisa percobaan: ${MAX - f}`);
    }
  }
  return {
    exists: () => !!meta(), accounts: () => meta().accounts, isHD: () => meta().hd, wipe,
    async create(words, pin) {
      const mnemonic = E.entropyToMnemonic(E.randomBytes(words === 24 ? 32 : 16));
      await save({ mnemonic, pass: '', n: 1 }, pin); return mnemonic;
    },
    async importSeed(mn, pass, pin) {
      mn = mn.trim().toLowerCase().replace(/\s+/g, ' ');
      if (!E.isValidMnemonic(mn)) throw new Error('Seed phrase tidak valid');
      await save({ mnemonic: mn, pass: pass || '', n: 1 }, pin);
    },
    async importKey(pk, pin) {
      pk = pk.trim(); if (!pk.startsWith('0x')) pk = '0x' + pk;
      new ethers.Wallet(pk); await save({ pk, n: 1 }, pin);
    },
    async addAccount(pin) { const p = await unlock(pin); p.n++; await save(p, pin); },
    reveal: unlock,
    async changePin(oldPin, newPin) { const p = await unlock(oldPin); await save(p, newPin); },
    async setPassphrase(pin, pass) { const p = await unlock(pin); p.pass = pass; p.n = 1; localStorage.setItem(K, JSON.stringify({ ...meta(), accounts: [] })); await save(p, pin); },
    // Kunci privat hanya hidup di dalam callback, lalu referensi dibuang.
    async withWallet(pin, i, fn) {
      let p = await unlock(pin), w = derive(p, i);
      try { return await fn(w); } finally { p = null; w = null; }
    }
  };
})();
