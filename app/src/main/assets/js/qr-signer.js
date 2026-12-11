// Parsing TX, dekoder anti-blind-signing, signing, dan QR (statis / animasi chunked).
const QRS = (() => {
  const U = ethers.utils, BN = ethers.BigNumber.from, CH = 450;
  const CHAINS = { 97453: 'Sidra Chain', 1: 'Ethereum', 56: 'BNB Chain', 137: 'Polygon' };
  const MAXU = ethers.constants.MaxUint256.div(2);   // >= separuh MaxUint256 dianggap "tak terbatas"
  let timer = null, scanner = null, asm = {};

  function draw(el, t) { new QRCode(el, { text: t, width: 280, height: 280, correctLevel: QRCode.CorrectLevel.L }); }
  function show(el, text) {
    clearInterval(timer); el.innerHTML = '';
    if (text.length <= CH) return draw(el, text);
    const id = Math.random().toString(36).slice(2, 8), parts = text.match(new RegExp('[\\s\\S]{1,' + CH + '}', 'g')), n = parts.length;
    const box = document.createElement('div'), cap = document.createElement('div'); cap.className = 'dim'; el.append(box, cap);
    let i = 0;
    const tick = () => { box.innerHTML = ''; draw(box, `SCV1|${id}|${i + 1}/${n}|${parts[i]}`); cap.textContent = `QR animasi ${i + 1}/${n}`; i = (i + 1) % n; };
    tick(); timer = setInterval(tick, 800);
  }
  async function stop() {   // hentikan stream kamera sepenuhnya
    clearInterval(timer); const s = scanner; scanner = null;
    if (s) { try { await s.stop(); } catch (e) {} try { s.clear(); } catch (e) {} }
    document.querySelectorAll('video').forEach(v => { if (v.srcObject) v.srcObject.getTracks().forEach(t => t.stop()); });
  }
  async function scan(onText, onProgress) {
    await stop(); asm = {}; scanner = new Html5Qrcode('reader');
    await scanner.start({ facingMode: 'environment' }, { fps: 10, qrbox: { width: 240, height: 240 } }, txt => {
      if (!txt.startsWith('SCV1|')) return onText(txt);
      const [, id, pos, ...rest] = txt.split('|'), [i, n] = pos.split('/').map(Number);
      const a = asm[id] = asm[id] || { n, p: {} }; a.p[i] = rest.join('|');
      const got = Object.keys(a.p).length; onProgress && onProgress(`Chunk ${got}/${n}`);
      if (got === n) onText(Array.from({ length: n }, (_, k) => a.p[k + 1]).join(''));
    }, () => {});
  }

  function parse(t) {
    t = t.trim();
    if (t[0] === '{') {
      const o = JSON.parse(t);
      if (o.type === 'sidra-unsigned-tx') return { kind: 'tx', tx: o.tx, from: o.from || o.tx.from, id: o.id, meta: o.meta };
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
    const nat = net.sidra ? 'SDA' : (meta.nativeSymbol || 'koin native');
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
  return { show, scan, stop, parse, describe, signTx, signMsg };
})();
