## Sidra Cold Vault: hardware wallet offline di HP bekas

Aplikasi Android untuk menyimpan kunci dan menandatangani transaksi EVM (Sidra Chain, Ethereum, BNB, Polygon, Arbitrum, Base) **tanpa internet**. Transaksi dipindahkan lewat QR antara HP online (MetaMask, Rabby, SidraWallet) dan HP offline ini.

### Baca sebelum memasang
- Pakai **HP khusus yang sudah di-factory reset**, tanpa SIM, mode pesawat, Wi-Fi/Bluetooth/NFC/GPS mati.
- Unduh APK memakai **perangkat lain yang online**, lalu pindahkan ke HP offline lewat MicroSD atau OTG.
- **Catat seed phrase di kertas** sebelum menaruh dana. Jangan difoto atau disimpan di cloud.
- PIN salah 5 kali menghapus seluruh data vault.
- Aplikasi ini **belum diaudit pihak independen**. Uji dengan dana kecil lebih dulu dan gunakan dengan risiko sendiri.

### Cara pakai singkat
1. Tekan **POWER**, buat PIN 6 digit, lalu **Buat Seed Baru** dan catat kata-katanya.
2. Tekan **VAULT**, pilih **MetaMask QR**, lalu di MetaMask pilih *Hardware Wallet > QR-based* dan pindai.
3. Saat mengirim: susun transaksi di HP online, tekan **SCAN** di HP offline dan pindai QR-nya, periksa tujuan dan nominal, masukkan PIN, lalu tunjukkan QR tanda tangan ke HP online.

Panduan lengkap ada di [README](https://github.com/MasAtos007/sidra-cold-vault#readme).

### Cara memverifikasi unduhan
Bandingkan SHA-256 file APK dengan nilai di bagian **Checksum** di bawah. Jika berbeda, jangan dipasang.

---
