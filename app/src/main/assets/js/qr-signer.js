// Parsing TX, verifikasi human-readable, signing, dan QR (statis / animasi chunked).
const QRS = (() => {
  const U = ethers.utils, BN = ethers.BigNumber.from, CH = 450;
  const CHAINS = { 97453: 'Sidra Chain', 1: 'Ethereum', 56: 'BNB Chain', 137: 'Polygon' };
  const MAXU = ethers.constants.MaxUint256.div(2);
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
  async function stop() { clearInterval(timer); if (scanner) { try { await scanner.stop(); } catch (e) {} scanner = null; } }

  function parse(t) {
    t = t.trim();
    if (t[0] === '{') {
      const o = JSON.parse(t);
      if (o.type === 'sidra-unsigned-tx') return { kind: 'tx', tx: o.tx, from: o.from || o.tx.from, id: o.id };
      if (o.type === 'sidra-sign-message') return { kind: 'msg', message: o.message, enc: o.encoding || 'utf8', from: o.address, id: o.id };
      throw new Error('Format QR tidak dikenal');
    }
    if (/^0x[0-9a-f]+$/i.test(t)) {                      // raw unsigned RLP
      const p = U.parseTransaction(t);
      return { kind: 'tx', from: null, tx: { to: p.to, value: p.value.toHexString(), data: p.data, nonce: p.nonce,
        gasLimit: p.gasLimit.toHexString(), gasPrice: p.gasPrice && p.gasPrice.toHexString(), chainId: p.chainId } };
    }
    const m = t.match(/^ethereum:(0x[0-9a-fA-F]{40})(?:@(\d+))?[^?]*(?:\?(.*))?$/); // EIP-681 (+ nonce,gasLimit,gasPrice)
    if (m) {
      const q = new URLSearchParams(m[3] || ''); let v = q.get('value') || '0';
      if (/e/i.test(v)) { const [a, e] = v.toLowerCase().split('e'); v = (BigInt(a) * 10n ** BigInt(e)).toString(); }
      return { kind: 'tx', from: null, tx: { to: m[1], value: v, chainId: +m[2] || null, nonce: q.get('nonce'), gasLimit: q.get('gasLimit'), gasPrice: q.get('gasPrice'), data: q.get('data') || '0x' } };
    }
    throw new Error('QR bukan transaksi / pesan yang valid');
  }

  function describe(tx) {
    const w = [], chainId = tx.chainId != null ? Number(tx.chainId) : null;
    if (chainId !== 97453) w.push(chainId == null ? 'chainId tidak ada di transaksi!' : `PERINGATAN: Chain ID ${chainId} (${CHAINS[chainId] || 'tidak dikenal'}) BUKAN Sidra Chain (97453)`);
    if (tx.nonce == null || !(tx.gasLimit || tx.gas)) w.push('Nonce / gasLimit hilang, transaksi tidak lengkap');
    const data = tx.data || tx.input || '0x', gl = BN(tx.gasLimit || tx.gas || 0), gp = BN(tx.gasPrice || tx.maxFeePerGas || 0);
    let type = 'Transfer native', extra = '';
    if (!tx.to) type = 'Deploy smart contract';
    else if (data.length > 2) {
      type = 'Interaksi smart contract'; const sel = data.slice(0, 10), body = '0x' + data.slice(10);
      try {
        if (sel === '0xa9059cbb') { const [a, v] = U.defaultAbiCoder.decode(['address', 'uint256'], body); type = 'Transfer token ERC-20'; extra = `Penerima token: ${a}\nJumlah (raw): ${v}`; }
        else if (sel === '0x095ea7b3') { const [a, v] = U.defaultAbiCoder.decode(['address', 'uint256'], body); type = 'Approval token ERC-20'; extra = `Spender: ${a}\nLimit (raw): ${v}`;
          if (v.gte(MAXU)) w.push('UNLIMITED TOKEN APPROVAL: spender dapat menguras seluruh token Anda!'); }
        else if (sel === '0x23b872dd') { const [f, a, v] = U.defaultAbiCoder.decode(['address', 'address', 'uint256'], body); type = 'transferFrom ERC-20'; extra = `Dari: ${f}\nKe: ${a}\nJumlah (raw): ${v}`; }
        else w.push('Fungsi kontrak tidak dikenal, pastikan Anda memercayai dApp ini');
      } catch (e) { w.push('Data kontrak tidak dapat didecode'); }
    }
    return { type, to: tx.to || '(deploy kontrak)', value: U.formatEther(BN(tx.value || 0)), fee: U.formatEther(gl.mul(gp)), chainId, extra, w };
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
