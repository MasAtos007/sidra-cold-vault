# Sidra Cold Vault — 100% Air-Gapped Offline Hardware Wallet Signer

**Sidra Cold Vault** adalah aplikasi keamanan kriptografi berbasis Android yang dirancang khusus untuk mengubah perangkat *smartphone* bekas menjadi **Air-Gapped Hardware Wallet** mandiri (setara perangkat keras seperti SafePal S1 Pro atau Keystone 3 Pro).

Seluruh siklus pembuatan kunci rahasia (*seed phrase*), enkripsi *private key*, hingga penandatanganan transaksi dilakukan secara luring (*offline*) tanpa menyentuh jaringan internet, menggunakan pertukaran kode QR dua arah (**Two-Way Air-Gapped QR Protocol**).

---

## Daftar Isi
1. [Protokol Keamanan Wajib Perangkat (Dedicated Offline Device)](#1-protokol-keamanan-wajib-perangkat-dedicated-offline-device)
2. [Arsitektur Keamanan & Kriptografi](#2-arsitektur-keamanan--kriptografi)
3. [Alur Kerja Transaksi 100% Offline (Scan QR Dua Arah)](#3-alur-kerja-transaksi-100-offline-scan-qr-dua-arah)
4. [Panduan Menu & Fitur Aplikasi](#4-panduan-menu--fitur-aplikasi)
5. [Dukungan Jaringan & Standar Teknis](#5-dukungan-jaringan--standar-teknis)
6. [Prosedur Pemulihan & Mitigasi Risiko](#6-prosedur-pemulihan--mitigasi-risiko)

---

## 1. Protokol Keamanan Wajib Perangkat (Dedicated Offline Device)

Agar tingkat keamanan perangkat setara dengan brankas perangkat keras fisik, *smartphone* yang menjalankan **Sidra Cold Vault** **WAJIB** mematuhi aturan isolasi permanen berikut:

1. **Perangkat Khusus Tanpa Koneksi (*Zero-Network Policy*):**
   * Gunakan *smartphone* bekas yang telah di-**Factory Reset** (setelan pabrik) sebelum pemasangan aplikasi.
   * **Lepas kartu SIM fisik secara permanen** dan pastikan tidak ada profil eSIM yang aktif.
   * Aktifkan **Mode Pesawat (*Airplane Mode*)**, serta matikan **Wi-Fi, Bluetooth, Hotspot, NFC, dan Lokasi (GPS)** secara permanen.
   * Perangkat **tidak boleh terhubung ke internet satu detik pun** sejak sebelum *seed phrase* dibuat hingga seterusnya.
2. **Isolasi Tingkat Sistem Aplikasi:**
   * Aplikasi ini dikompilasi tanpa izin `android.permission.INTERNET` maupun `ACCESS_NETWORK_STATE` di dalam `AndroidManifest.xml`, sehingga sistem operasi Android secara ketat memblokir seluruh lalu lintas jaringan dari dan ke aplikasi ini.
   * Pemasangan (*install*) maupun pembaruan (*update*) APK wajib dilakukan secara luring menggunakan **kartu MicroSD** atau **Flashdisk OTG** (hindari mencolokkan kabel data USB ke komputer yang terhubung internet).
3. **Aturan Kebersihan Kunci (*Key Hygiene*):**
   * **Jangan mengimpor *seed phrase* lama** yang pernah dibuat atau tampil di layar HP/PC yang terhubung internet. Buat *seed phrase* baru langsung di dalam perangkat *offline* ini.

---

## 2. Arsitektur Keamanan & Kriptografi

* **Enkripsi Lokal Standar Industri:** *Seed phrase* (12/24 kata) dan *private key* dienkripsi secara lokal menggunakan **Web Crypto API (`AES-256-GCM`)** dengan derivasi kunci **PBKDF2 (100.000 iterasi)** yang diikat pada PIN 6 digit pengguna.
* **Perlindungan Brute-Force (*Auto-Wipe*):** Apabila terjadi percobaan akses paksa dengan salah memasukkan PIN sebanyak **5 kali berturut-turut**, aplikasi otomatis menghancurkan (*wipe*) seluruh data brankas dari penyimpanan perangkat secara permanen.
* **Memori Volatil (*Zero-Persistence Session*):** *Private key* hanya didekripsi sementara di dalam memori volatil saat proses penandatanganan transaksi berlangsung, dan langsung dihapus kembali setelah selesai atau saat kunci layar (*Auto-Lock*) aktif.
* **Hidden Vault (Kata ke-13 / Kata ke-25):** Mendukung penambahan *BIP-39 Passphrase* opsional di memori sesi untuk menurunkan ruang dompet rahasia yang terpisah sepenuhnya dari Dompet Utama.

---

## 3. Alur Kerja Transaksi 100% Offline (Scan QR Dua Arah)

Karena perangkat *Cold Vault* terputus dari internet, seluruh interaksi dengan jaringan *blockchain* dilakukan melalui **pertukaran kode QR antara dua perangkat**:

* **Perangkat A (HP Utama / Online):** Menggunakan **MetaMask** (Mobile/Extension), **Rabby**, atau aplikasi dompet *Watch-Only* (*SidraWallet*) untuk memantau saldo dan menyusun draf transaksi.
* **Perangkat B (HP Bekas / Offline):** Menjalankan **Sidra Cold Vault** sebagai brankas kunci dan penandatangan transaksi (*signer*).

### Tahap A: Menghubungkan Akun (*Pairing* ke MetaMask)
1. Buka **Sidra Cold Vault** (HP Offline) pada tab **Vault**, lalu pilih mode **MetaMask QR** (kode QR animasi berstandar **EIP-4527** akan tampil).
2. Buka **MetaMask** (HP Online/PC) → ketuk pemilih akun → pilih **Add account or hardware wallet** → **Hardware Wallet** → **QR-based**.
3. Arahkan kamera MetaMask ke layar *Cold Vault* selama 1–2 detik hingga pemindaian mencapai **100%**, lalu pilih alamat `0x...` Anda. Akun kini tertaut dalam mode pantau (*Watch-Only*) tanpa mengekspos *private key*.

### Tahap B: Mengirim Aset (*Two-Way Air-Gapped Signing*)
1. **Susun Transaksi (HP Online):**
   * Di MetaMask, pastikan jaringan aktif adalah **Sidra Chain (`Chain ID: 97453`)** atau jaringan EVM tujuan.
   * Klik **Send** (atau lakukan *Swap* di DEX), masukkan alamat penerima dan jumlah **SDA**, lalu konfirmasi hingga muncul **QR Permintaan Transaksi**.
2. **Verifikasi & Tanda Tangan (HP Offline):**
   * Buka tab **Scan Sign** di **Sidra Cold Vault** dan ketuk **Mulai Scan Kamera**.
   * Arahkan kamera HP *offline* ke kode QR di layar HP Online.
   * Periksa rincian transaksi di layar *Cold Vault* (jaringan/Chain ID, alamat tujuan lengkap, dan nominal SDA) untuk memastikan bebas dari manipulasi (*Anti-Blind Signing*).
   * Masukkan **PIN 6 digit** Anda. *Cold Vault* akan menandatangani transaksi secara luring dan memunculkan **QR Tanda Tangan (*Signature QR*)**.
3. **Siarkan ke Blockchain (HP Online):**
   * Pada layar MetaMask online, ketuk **Get Signature / Scan** dan arahkan kamera HP Online ke **QR Tanda Tangan** di layar *Cold Vault*.
   * Begitu pemindaian selesai, transaksi sah langsung disiarkan ke jaringan *blockchain*.

---

## 4. Panduan Menu & Fitur Aplikasi

| Menu / Tab | Fungsi Utama |
| :--- | :--- |
| **Tab Vault** | Menampilkan **QR MetaMask (EIP-4527)** untuk *pairing* ke MetaMask/Rabby, **QR Address `0x...`** untuk menerima aset, serta katalog logo jaringan EVM yang didukung. |
| **Tab Scan Sign** | Membuka pemindai kamera luring untuk membaca **QR Permintaan Transaksi** dari HP online, menampilkan dekoder detail transaksi (*Anti-Blind Signing*), dan menghasilkan **QR Tanda Tangan**. |
| **Settings — Lihat & Verifikasi Frasa** | Menampilkan kembali 12 atau 24 kata *seed phrase* utama Anda (mewajibkan verifikasi **PIN 6 digit** terlebih dahulu). |
| **Settings — Buka Hidden Vault** | Memasukkan **kata ke-13 / kata ke-25 (*Passphrase*)** untuk membuka brankas rahasia dengan alamat `0x...` yang berbeda. Biarkan kosong untuk kembali ke Dompet Utama. |
| **Settings — Tambah / Pulihkan Dompet** | Mengimpor atau memulihkan dompet menggunakan 12/24 kata *seed phrase* BIP-39 atau *private key* tunggal. |
| **Settings — Riwayat Tanda Tangan** | Log audit lokal yang mencatat waktu, jaringan, alamat tujuan, dan nominal setiap transaksi yang pernah ditandatangani oleh perangkat. |
| **Settings — Reset** | Menghapus seluruh data brankas, PIN, dan log dari memori perangkat secara permanen (*Factory Reset*). |

---

## 5. Dukungan Jaringan & Standar Teknis

* **Jaringan Utama:** **Sidra Chain** (`Chain ID: 97453`, RPC: `https://node.sidrachain.com/`, Symbol: `SDA`, Explorer: `https://ledger.sidrachain.com/`) beserta seluruh token standar ERC-20 dan kontrak pintar di dalamnya.
* **Kompatibilitas Multi-Chain EVM:** Mendukung seluruh jaringan EVM (Ethereum, BNB Smart Chain, Polygon, Arbitrum, Optimism, Base, Avalanche, dll.) menggunakan jalur derivasi standar **BIP-44 (`m/44'/60'/0'/0/x`)**.
* **Standar Kriptografi & QR:**
  * **BIP-39:** Mnemonic Code & Passphrase.
  * **BIP-44:** Multi-Account Deterministic Hierarchy.
  * **EIP-4527:** Animated QR Code Transmission Protocol untuk komunikasi *hardware wallet* dengan MetaMask, Rabby, dan OKX Wallet.

---

## 6. Prosedur Pemulihan & Mitigasi Risiko

* **Jika HP Offline Rusak atau Hilang:** Aset kripto tersimpan di jaringan *blockchain*, bukan di dalam HP. Anda cukup menginstal **Sidra Cold Vault** (atau dompet standar BIP-39 lainnya) di perangkat baru, lalu masukkan **12/24 kata *seed phrase*** (serta *passphrase* jika digunakan) untuk memulihkan seluruh akses aset Anda.
* **Jika HP Offline Tidak Sengaja Terhubung Internet:** Anggap status *air-gapped* perangkat telah tercemar. Segera buat dompet baru di perangkat lain yang bersih, lalu transfer seluruh saldo aset Anda ke alamat baru tersebut.
* **Penyimpanan Cadangan Jangka Panjang:** Catat 12/24 kata *seed phrase* secara berurutan di atas kertas bebas asam atau ukir pada **pelat logam tahan api/air (*stainless steel / titanium*)**. Jangan pernah memfoto, mengetik di aplikasi catatan ponsel, atau menyimpannya di penyimpanan *cloud*.
