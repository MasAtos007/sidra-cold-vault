// Parsing TX, dekoder anti-blind-signing, signing, dan QR (statis / animasi chunked).
const QRS = (() => {
  const U = ethers.utils, BN = ethers.BigNumber.from, CH = 250;
  const CHAINS = { 97453: 'Sidra Chain', 1: 'Ethereum', 56: 'BNB Chain', 137: 'Polygon', 42161: 'Arbitrum One', 8453: 'Base' };
  const MAXU = ethers.constants.MaxUint256.div(2);   // >= separuh MaxUint256 dianggap "tak terbatas"
  let timer = null, scanner = null, asm = {};

  function draw(el, t) { new QRCode(el, { text: t, width: 280, height: 280, correctLevel: QRCode.CorrectLevel.L }); }
  function show(el, text) {
    clearInterval(timer); el.innerHTML = '';
    if (text.length <= CH) return draw(el, text);
    const parts = sqr.frames(text), n = parts.length;
    const box = document.createElement('div'), cap = document.createElement('div'); cap.className = 'dim'; el.append(box, cap);
    let i = 0;
    const tick = () => { box.innerHTML = ''; draw(box, parts[i]); cap.textContent = `Part ${i + 1}/${n}`; i = (i + 1) % n; };
    tick(); timer = setInterval(tick, 250);
  }
  async function stop() {   // hentikan stream kamera sepenuhnya
    clearInterval(timer); const s = scanner; scanner = null;
    if (s) { try { await s.stop(); } catch (e) {} try { s.clear(); } catch (e) {} }
    document.querySelectorAll('video').forEach(v => { if (v.srcObject) v.srcObject.getTracks().forEach(t => t.stop()); });
  }
  async function scan(onText, onProgress) {
    await stop(); asm = {}; let dec = window.URLib ? new URLib.URDecoder() : null, done = false; const me = scanner = new Html5Qrcode('reader');
    await me.start({ facingMode: 'environment' }, { fps: 10, qrbox: { width: 240, height: 240 } }, txt => {
      if (done) return;
      if (/^ur:/i.test(txt)) {
        if (!dec) return onProgress && onProgress('Pustaka UR tidak ada di APK ini');
        dec.receivePart(txt.toLowerCase());
        if (!dec.isComplete()) return onProgress && onProgress(`Memindai ${Math.round(dec.estimatedPercentComplete() * 100)}%`);
        done = true; return onText(dec.isSuccess() ? dec.resultUR() : '');
      }
      if (txt.startsWith('SQR1|')) {
        const r = sqr.add(asm, txt); if (!r) return;
        if (r.bad) return onProgress && onProgress('CRC QR tidak cocok, pindai ulang');
        if (r.full === undefined) return onProgress && onProgress(`Chunk ${r.got}/${r.n}`);
        return onText(r.full);
      }
      if (!txt.startsWith('SCV1|')) return onText(txt);
      const [, id, pos, ...rest] = txt.split('|'), [i, n] = pos.split('/').map(Number);
      const a = asm[id] = asm[id] || { n, p: {} }; a.p[i] = rest.join('|');
      const got = Object.keys(a.p).length; onProgress && onProgress(`Chunk ${got}/${n}`);
      if (got === n) onText(Array.from({ length: n }, (_, k) => a.p[k + 1]).join(''));
    }, () => {});
    if (scanner !== me) { try { await me.stop(); me.clear(); } catch (e) {} }
  }

  function animate(el, enc) {
    clearInterval(timer); el.innerHTML = '';
    const box = document.createElement('div'), cap = document.createElement('div'), n = enc.fragmentsLength; el.append(box, cap);
    let i = 0;
    const tick = () => { box.innerHTML = ''; draw(box, enc.nextPart().toUpperCase()); cap.textContent = `Part ${(i++ % n) + 1}/${n}`; };
    tick(); if (n > 1) timer = setInterval(tick, 250);
  }
  const buf = h => URLib.Buffer.from(U.arrayify(h));
  function pairing(el, p) {
    const path = new URLib.CryptoKeypath([44, 60, 0].map(index => new URLib.PathComponent({ index, hardened: true })), buf('0x' + p.fp.slice(2)), 3);
    animate(el, new URLib.CryptoHDKey({ isMaster: false, key: buf(p.key), chainCode: buf(p.chain), origin: path,
      parentFingerprint: buf(p.pfp), name: 'Sidra Cold Vault' }).toUREncoder(100));
  }
  function parseUR(ur) {
    if (!ur || ur.type !== 'eth-sign-request') throw new Error('UR bukan eth-sign-request');
    const q = URLib.EthSignRequest.fromCBOR(ur.cbor), data = q.getSignData(), type = q.getDataType();
    const m = String(q.getDerivationPath()).match(/^(?:m\/)?44'\/60'\/0'\/0\/(\d+)$/);
    if (!m) throw new Error('Jalur derivasi tidak didukung');
    const base = { ur: true, index: +m[1], type, data, rid: q.getRequestId(), fp: q.getSourceFingerprint().toString('hex'), chainId: Number(q.getChainId()) || null };
    if (type === 1 || type === 4) {
      const t = U.parseTransaction(data), hex = v => v && v.toHexString();
      return { ...base, kind: 'tx', tx: { to: t.to, value: hex(t.value), data: t.data, nonce: t.nonce, chainId: t.chainId || null,
        gasLimit: hex(t.gasLimit), gasPrice: hex(t.gasPrice || t.maxFeePerGas) } };
    }
    if (type === 3) return { ...base, kind: 'msg', enc: 'hex', message: U.hexlify(data) + ' | teks: ' + new TextDecoder().decode(data) };
    if (type === 2) return { ...base, kind: 'msg', enc: 'EIP-712, bisa berupa izin belanja token', message: data.toString('utf8') };
    throw new Error('Tipe permintaan tidak dikenal');
  }
  function signUR(wallet, req) {
    let digest;
    if (req.type === 2) {
      const d = JSON.parse(req.data.toString('utf8')), types = { ...d.types }; delete types.EIP712Domain;
      if (U._TypedDataEncoder.getPrimaryType(types) !== d.primaryType) throw new Error('primaryType tidak cocok');
      digest = U._TypedDataEncoder.hash(d.domain, types, d.message);
    } else digest = req.type === 3 ? U.hashMessage(req.data) : U.keccak256(req.data);
    const s = wallet._signingKey().signDigest(digest);
    let v = s.v;
    if (req.type === 4) v = s.recoveryParam;
    if (req.type === 1 && req.tx.chainId) v = req.tx.chainId * 2 + 35 + s.recoveryParam;
    const sig = URLib.Buffer.concat([buf(s.r), buf(s.s), buf(U.hexlify(v))]);
    return new URLib.ETHSignature(sig, req.rid).toUREncoder(100);
  }

  // Protokol multi-frame SidraWallet: SQR1|i|n|crc32|potongan
  const sqr = {
    crc32(str) { let c, r = 0xFFFFFFFF; for (let i = 0; i < str.length; i++) { r ^= str.charCodeAt(i) & 0xFF; for (let k = 0; k < 8; k++) r = r & 1 ? 0xEDB88320 ^ (r >>> 1) : r >>> 1; } return ((r ^ 0xFFFFFFFF) >>> 0).toString(16).padStart(8, '0'); },
    frames(text) { const n = Math.ceil(text.length / CH), c = sqr.crc32(text); return Array.from({ length: n }, (_, i) => `SQR1|${i + 1}|${n}|${c}|${text.slice(i * CH, (i + 1) * CH)}`); },
    add(a, txt) { const p = txt.split('|'), i = +p[1], n = +p[2]; if (!(i >= 1 && i <= n && n <= 80)) return null;
      const q = a['q' + p[3]] = a['q' + p[3]] || { n, p: {} }; q.p[i] = p.slice(4).join('|');
      const got = Object.keys(q.p).length; if (got < n) return { got, n };
      const full = Array.from({ length: n }, (_, k) => q.p[k + 1]).join(''); return sqr.crc32(full) === p[3] ? { full } : (delete a['q' + p[3]], { bad: 1 }); }
  };
  function parse(t) {
    if (typeof t !== 'string') return parseUR(t);
    t = t.trim();
    if (t[0] === '{') {
      const o = JSON.parse(t);
      if (o.type === 'sidra-unsigned-tx') {   // FIX: SidraWallet mengirim format DATAR (tanpa pembungkus "tx"); format lama ber-"tx" tetap didukung
        const tx = o.tx || { to: o.to, value: o.value, data: o.data, nonce: o.nonce, gasLimit: o.gasLimit, gasPrice: o.gasPrice, chainId: o.chainId };
        if (tx.chainId != null) tx.chainId = Number(tx.chainId);
        return { kind: 'tx', tx, from: o.from || tx.from, id: o.id, meta: o.meta };
      }
      if (o.type === 'sidra-sign-message') return { kind: 'msg', message: o.message, enc: o.encoding || 'utf8', from: o.address, id: o.id };
      throw new Error('Format QR tidak dikenal');
    }
    if (/^0x[0-9a-f]+$/i.test(t)) {
      const p = U.parseTransaction(t);
      return { kind: 'tx', from: null, tx: { to: p.to, value: p.value.toHexString(), data: p.data, nonce: p.nonce,
        gasLimit: p.gasLimit.toHexString(), gasPrice: p.gasPrice && p.gasPrice.toHexString(), chainId: p.chainId } };
    }
    const m = t.match(/^ethereum:(0x[0-9a-fA-F]{40})(?:@(\d+))?[^?]*(?:\?(.*))?$/);   // EIP-681
    if (m) {
      const q = new URLSearchParams(m[3] || ''); let v = q.get('value') || '0';
      if (/e/i.test(v)) { const [a, e] = v.toLowerCase().split('e'); v = (BigInt(a) * 10n ** BigInt(e)).toString(); }
      return { kind: 'tx', from: null, tx: { to: m[1], value: v, chainId: +m[2] || null, nonce: q.get('nonce'), gasLimit: q.get('gasLimit'), gasPrice: q.get('gasPrice'), data: q.get('data') || '0x' } };
    }
    throw new Error('QR bukan transaksi / pesan yang valid');
  }

  // Dekoder: kembalikan data terstruktur untuk ditampilkan sebelum PIN diminta.
  function describe(tx, meta) {
    meta = meta || {}; const warns = [], dangers = [];
    const id = tx.chainId != null ? Number(tx.chainId) : null;
    const net = { id, name: CHAINS[id] || (id == null ? 'tidak diketahui' : 'EVM ' + id), sidra: id === 97453 };
    if (id == null) dangers.push('chainId tidak ada pada transaksi');
    else if (!net.sidra) warns.push(`Jaringan ${net.name} (Chain ID ${id}) bukan Sidra Chain`);
    if (tx.nonce == null || !(tx.gasLimit || tx.gas)) dangers.push('Nonce / gasLimit tidak ada, transaksi tidak lengkap');
    const nat = ({ 97453: 'SDA', 1: 'ETH', 56: 'BNB', 137: 'POL', 42161: 'ETH', 8453: 'ETH' })[id] || 'koin native';
    const data = (tx.data || tx.input || '0x').toLowerCase(), val = BN(tx.value || 0);
    const fee = U.formatEther(BN(tx.gasLimit || tx.gas || 0).mul(BN(tx.gasPrice || tx.maxFeePerGas || 0))) + ' ' + nat;
    const tok = v => { if (meta.decimals != null) return U.formatUnits(v, meta.decimals) + ' ' + (meta.symbol || 'token');
      warns.push('Desimal token tidak diketahui, jumlah ditampilkan dalam satuan terkecil'); return v.toString() + ' (satuan terkecil)'; };
    const r = { net, fee, warns, dangers, contract: null };
    if (!tx.to) return { ...r, title: 'Deploy smart contract', label: 'Tujuan', recipient: null, amount: U.formatEther(val) + ' ' + nat };
    if (data === '0x') return { ...r, title: 'Transfer native ' + nat, label: 'Tujuan', recipient: tx.to, amount: U.formatEther(val) + ' ' + nat };
    r.contract = tx.to; const sel = data.slice(0, 10), body = '0x' + data.slice(10);
    if (!val.isZero()) warns.push(`Transaksi ini juga mengirim ${U.formatEther(val)} ${nat} ke kontrak`);
    try {
      if (sel === '0xa9059cbb') { const [a, v] = U.defaultAbiCoder.decode(['address', 'uint256'], body);
        return { ...r, title: 'Transfer token ERC-20', label: 'Penerima token', recipient: a, amount: tok(v) }; }
      if (sel === '0x095ea7b3') { const [a, v] = U.defaultAbiCoder.decode(['address', 'uint256'], body), inf = v.gte(MAXU);
        if (inf) dangers.push('BAHAYA: APPROVAL TAK TERBATAS. Spender dapat menguras seluruh token ini kapan saja.');
        return { ...r, title: 'Approve smart contract', label: 'Spender (yang diberi izin)', recipient: a, amount: inf ? 'TAK TERBATAS (MaxUint256)' : tok(v) }; }
      if (sel === '0x23b872dd') { const [f, a, v] = U.defaultAbiCoder.decode(['address', 'address', 'uint256'], body);
        return { ...r, title: 'transferFrom ERC-20', label: 'Penerima token', recipient: a, amount: tok(v), from2: f }; }
    } catch (e) { warns.push('Data kontrak tidak dapat didecode'); }
    warns.push('Fungsi kontrak tidak dikenal. Jangan tanda tangani jika tidak memercayai dApp ini.');
    return { ...r, title: 'Interaksi smart contract', label: 'Kontrak', recipient: tx.to, amount: U.formatEther(val) + ' ' + nat };
  }

  async function signTx(wallet, req) {
    const t = { ...req.tx }; delete t.from; delete t.input;
    if (t.gas && !t.gasLimit) { t.gasLimit = t.gas; delete t.gas; }
    Object.keys(t).forEach(k => t[k] == null && delete t[k]);
    const rawTx = await wallet.signTransaction(t);
    return JSON.stringify({ type: 'sidra-signed-tx', v: 1, id: req.id || null, chainId: t.chainId, from: wallet.address, hash: U.keccak256(rawTx), rawTx });
  }
  async function signMsg(wallet, req) {
    const m = req.enc === 'hex' ? U.arrayify(req.message) : req.message;
    return JSON.stringify({ type: 'sidra-signature', v: 1, id: req.id || null, address: wallet.address, signature: await wallet.signMessage(m) });
  }
  return { sqr, show, animate, pairing, signUR, scan, stop, parse, describe, signTx, signMsg };
})();
