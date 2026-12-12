# Sidra Cold Vault: Offline Signer for Sidra Chain and EVM Networks

Sidra Cold Vault turns a spare Android phone into a dedicated, QR-based hardware-wallet-style signer. Keys are created, stored and used **on the device**. Transactions travel only as QR codes between your everyday phone (MetaMask, Rabby or SidraWallet) and this offline device.

> **Keep this device offline.** The vault is designed for a phone that never connects to the internet. See [Security model](#security-model) before you create or import a wallet.

*Screenshots are illustrative renderings. QR codes shown are placeholders and cannot be scanned.*

![Overview of the app screens](https://raw.githubusercontent.com/MasAtos007/sidra-cold-vault/main/docs/screenshots/en-overview.png)

---

## Why this wallet does not show your balance

**Short answer:** because it is offline on purpose.

Think of Sidra Cold Vault as a **safe with no window**. It holds your keys and can approve ("sign") a payment, but it cannot look outside at the blockchain, so it has no way to know how much you own. That is exactly what keeps your keys safe.

**MetaMask is the window.** It is online, so it can see the blockchain and your balance, but it never holds your keys. You connect the two with QR codes:

1. In Sidra Cold Vault, open **Vault** and choose **MetaMask QR**.
2. In MetaMask, choose *Add account or hardware wallet > Hardware Wallet > QR-based* and scan the QR.
3. Your account now appears in MetaMask **with its balance**. Your funds never left the blockchain, and your keys never left the offline phone.
4. To send, MetaMask shows a QR, the vault scans it, you check the details and approve with your PIN, and the vault shows a signature QR for MetaMask to scan.

So an empty-looking vault is normal. **Check your balance in MetaMask (or on the block explorer), not in this app.**

![Why the balance is not shown](https://raw.githubusercontent.com/MasAtos007/sidra-cold-vault/main/docs/screenshots/en-12-why-no-balance.png)

---

## Security model

**Why offline matters.** The app is built without the `INTERNET` and `ACCESS_NETWORK_STATE` permissions, so the app itself cannot send data over a network. That alone makes it considerably safer than a typical hot wallet, even on a phone that is sometimes connected. However, the air-gap is a property of the *device*, not only of the app: the operating system, other installed apps, keyboards, backups and malware are all outside this app's control. For the intended level of protection, use a dedicated phone and keep it offline permanently.

**Important: never move your recovery phrase to an internet-connected wallet.** If you import your seed phrase or private key into any hot wallet or any device that is online, the offline isolation ends immediately for every account derived from it. The phrase can then be exposed by that device, and the cold-storage protection no longer applies. Treat any phrase that has ever touched an online device as exposed, and generate a fresh seed on the offline device instead.

**Protections built in**
- Seeds and private keys are encrypted locally with AES-256-GCM. The key is derived from your 6-digit PIN with PBKDF2 (100,000 iterations).
- Five consecutive wrong PINs permanently erase the vault.
- Private keys are decrypted in memory only while signing or while you view them (viewing needs your PIN and hides automatically after 30 seconds).
- The vault locks after 2 minutes of inactivity, or when the app stays in the background for more than 30 seconds.
- Optional BIP-39 passphrase (13th / 25th word) opens a separate hidden wallet.

**Known limitations**
- This software has **not been independently audited.** Test with a small amount first and use it at your own risk.
- A 6-digit PIN is a convenience lock, not a strong secret. If someone obtains a copy of the encrypted data, a long passphrase offers much better protection. Always keep a paper backup of your recovery phrase.
- Compatibility with MetaMask, Rabby and OKX Wallet over EIP-4527 QR has not yet been verified on real devices. Try with an empty or low-value wallet first.

---

## Before you install

1. Use a **dedicated phone**, factory reset, **no SIM or eSIM**, Airplane Mode on, and Wi-Fi, Bluetooth, NFC and location off.
2. Download the APK on **another, online device**, verify the checksum (see below), then move it to the offline phone with a **microSD card or USB OTG drive**.
3. **Write your recovery phrase on paper before depositing any funds.** Never photograph it, type it into a notes app or store it in the cloud.
4. Before updating the app, back up the recovery phrases and private keys of every wallet. Uninstalling the app erases the vault.

## Verify your download

Compare the SHA-256 of the APK with the value in the **Checksum** section at the bottom of this page. If they differ, do not install the file.

---

## Step-by-step guide

![Setup guide](https://raw.githubusercontent.com/MasAtos007/sidra-cold-vault/main/docs/screenshots/en-guide-setup.png)

**1. Power on.** Press **POWER**. The screen boots, then shows the PIN or setup screen.

**2. Create a wallet.** Choose **Create New Seed** (12 or 24 words), set a 6-digit PIN with the on-screen keypad, and write the words down in order. The wallet is saved only after you press **I Have Written It Down & Save**; cancelling saves nothing. You can also **Import Seed Phrase** or **Import Private Key**, but see the warning above about phrases that have touched an online device.

**3. Pair with MetaMask or Rabby.** On the Vault screen choose **MetaMask QR**. On your online phone open *Add account or hardware wallet > Hardware Wallet > QR-based* and scan the animated QR until it reaches 100%, then select your address.

**4. Sign a transaction.**
1. On the online phone, build the transaction (for example Send) and show its request QR.
2. On the vault press **SCAN** and point the camera at that QR.
3. Review the network, recipient and amount carefully. Warnings appear for unlimited token approvals and unknown contract calls.
4. Press **Sign**, enter your PIN, and show the resulting signature QR to the online phone to broadcast.

**5. Receive funds.** Choose **Address 0x** to show your public address as a QR code. Tap any network in the list to see its Chain ID and a receive QR. Your address is the same on all EVM networks.

![Vault address screen](https://raw.githubusercontent.com/MasAtos007/sidra-cold-vault/main/docs/screenshots/en-06-vault-address.png)

## Controls

| Button | Action |
| :-- | :-- |
| **POWER** | Turn the screen on or off. Turning it off locks the vault. |
| **VAULT** / **SET** / **SCAN** | Open the main screen, Settings, or the camera scanner. |
| **LOCK** | Lock the vault without turning the screen off. |
| **BACK** | Close a dialog or return to the previous screen. |
| **▲ ▼** | Move the highlight or scroll. |
| **◀ QR / QR ▶** | Switch between MetaMask QR and Address 0x. |
| **OK / SIGN** | Activate the highlighted item. With a full 6-digit PIN entered, it confirms the screen. |

The LED above the screen is green when the device is ready and offline, and flashes red if a network connection is detected. A **🌐 EN / ID** button switches the interface between English and Indonesian.

## Features

- **Multi-wallet:** several seed-phrase and private-key wallets in one app, with renaming, switching and deletion (PIN required).
- **Multi-account:** derive more accounts (`m/44'/60'/0'/0/x`), rename or hide them.
- **Hidden Vault:** a separate wallet opened by an extra passphrase word. Leave it empty for the Main Wallet.
- **Transaction decoder:** native transfers, ERC-20 transfers and approvals, and unknown contract calls are decoded before you sign.
- **QR standards:** EIP-4527 / Blockchain Commons UR (`ur:crypto-hdkey`, `ur:eth-sign-request`, `ur:eth-signature`) plus a Sidra JSON format.
- **Signing history:** a local log of time, chain, recipient and amount for the Main Wallet (the Hidden Vault is intentionally not logged).

![Settings screen](https://raw.githubusercontent.com/MasAtos007/sidra-cold-vault/main/docs/screenshots/en-10-settings.png)

## Supported networks

| Network | Chain ID | Symbol |
| :-- | :-- | :-- |
| Sidra Chain | 97453 | SDA |
| Ethereum | 1 | ETH |
| BNB Smart Chain | 56 | BNB |
| Polygon | 137 | POL |
| Arbitrum One | 42161 | ETH |
| Base | 8453 | ETH |

Any other EVM network that uses the standard `m/44'/60'/0'/0/x` path can also be signed for. Sidra Chain RPC: `https://node.sidrachain.com/`, explorer: `https://ledger.sidrachain.com/`.

## Recovery

Your funds live on the blockchain, not in the phone. If the device is lost or broken, restore your recovery phrase (and passphrase, if you used one) on a new offline device. If the offline phone was ever connected to the internet, move your funds to a new wallet created on a clean device.

---
