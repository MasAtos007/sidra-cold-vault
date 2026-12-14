# 🔐 Sidra Cold Vault

### The old phone in your drawer can become a crypto vault.

No need to buy an expensive hardware wallet. Take an old Android phone, reset it, cut it off from the internet, and let it guard your long-term assets.

📴 **Keys stay offline** · 📷 **Transactions by QR** · ✋ **Approval required on the vault** · 🔒 **PIN + AES-256 encryption**

## [⬇️ Download APK](https://github.com/MasAtos007/sidra-cold-vault/releases/latest)

![App overview](https://raw.githubusercontent.com/MasAtos007/sidra-cold-vault/main/docs/screenshots/en-overview.png)

*Screenshots are rendered samples: the QR codes (marked SAMPLE) and addresses shown are not real and cannot be scanned.*

> Made for **holding larger balances**, not for fast trading.

✅ **Tested on real devices:** sending SDA from the vault through **SidraWallet** works end to end (request QR → offline signing → signature QR → transaction confirmed on Sidra Chain).

---

## 1. Set up your vault

1. Reset the old phone. Remove the SIM, turn on Airplane Mode, and switch off Wi-Fi, Bluetooth, NFC and location.
2. Download the APK on another phone, then move it over with a microSD card or USB OTG drive.
3. Press **POWER**, choose **Create New Seed**, and set a 6-digit PIN.
4. **Write your recovery phrase on paper.** Never photograph it or type it on an online device.

![Setup guide](https://raw.githubusercontent.com/MasAtos007/sidra-cold-vault/main/docs/screenshots/en-guide-setup.png)

## 2. Connect to SidraWallet (one time only)

SidraWallet is the online companion app. It shows your balance and prepares transactions, while the keys stay on the vault.

1. On the vault, press **VAULT** and choose **Address QR (For SidraWallet)**.
2. In SidraWallet open **Wallet Manager** and tap **Connect Sidra Cold Vault (Scan QR)**.
3. Scan the vault screen, then choose **Save as Cold Vault (Air-Gapped)**. This is the option that allows sending. *Watch only* can show balances but cannot send.

Your recovery phrase and private key are **never sent** to SidraWallet.

> The vault also has a built-in step-by-step guide: **Settings → SDA Wallet Guide**, in English and Indonesian.

## 3. Check your balance

The vault is offline on purpose, so it **shows no balance**. Check it in SidraWallet, MetaMask or a block explorer.

![Why the balance is not shown](https://raw.githubusercontent.com/MasAtos007/sidra-cold-vault/main/docs/screenshots/en-12-why-no-balance.png)

## 4. Receive coins

Choose **Address QR (For SidraWallet)**, then show the QR or copy the address. It is the same on all EVM networks, so make sure the sender picks the right network.

![Vault address](https://raw.githubusercontent.com/MasAtos007/sidra-cold-vault/main/docs/screenshots/en-06-vault-address.png)

## 5. Send SDA (tested)

| Step | Online phone (SidraWallet) | Offline phone (Vault) |
| :-: | :-- | :-- |
| 1 | Select your Cold Vault wallet, enter the recipient and amount, then tap **Send Now** and confirm. An **Air-Gapped Signing** QR appears. | |
| 2 | | Press **SCAN** and scan that QR. |
| 3 | | **Check the recipient, amount, network and fee.** |
| 4 | | Press **Sign** and enter your PIN. A **signature QR** appears. |
| 5 | Tap **Scan Signature QR from Cold Vault** and scan it. The transaction is sent. | |

Try a small amount first.

## 6. Optional: use MetaMask or Rabby (not yet verified)

Choose **Sync QR (MetaMask Only)** on the vault, then in MetaMask: **Add account or hardware wallet → Hardware Wallet → QR-based**, and scan until it reaches 100%. Sending then uses MetaMask's **Get Signature** button.

This path follows the EIP-4527 standard but **has not been verified on real devices yet**. Test it with a small amount before relying on it.

## 7. Settings

![Settings](https://raw.githubusercontent.com/MasAtos007/sidra-cold-vault/main/docs/screenshots/en-10-settings.png)

## Networks

Sidra Chain (97453) · Ethereum · BNB Smart Chain · Polygon · Arbitrum One · Base

Add Sidra Chain to MetaMask as a custom network. RPC: `https://node.sidrachain.com/`

---

## Good to know

- **5 wrong PINs** erase the vault. **Uninstalling** erases it too, so back up your recovery phrase first.
- The app has **not been independently audited**. Sending through SidraWallet is tested; MetaMask and Rabby pairing is not yet verified on real devices.
