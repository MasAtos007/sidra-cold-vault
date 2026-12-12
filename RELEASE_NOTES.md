# 🔐 Sidra Cold Vault

### The old phone in your drawer can become a crypto vault.

No need to buy an expensive hardware wallet. Take an old Android phone, reset it, cut it off from the internet, and let it guard your long-term assets.

📴 **Keys stay offline** · 📷 **Transactions by QR** · ✋ **Approval required on the vault** · 🔒 **PIN + AES-256 encryption**

## [⬇️ Download APK](https://github.com/MasAtos007/sidra-cold-vault/releases/latest)

![App overview](https://raw.githubusercontent.com/MasAtos007/sidra-cold-vault/main/docs/screenshots/en-overview.png)

> Made for **holding larger balances**, not for fast trading.

---

## 1. Set up your vault

1. Reset the old phone. Remove the SIM, turn on Airplane Mode, and switch off Wi-Fi, Bluetooth, NFC and location.
2. Download the APK on another phone, then move it over with a microSD card or USB OTG drive.
3. Press **POWER**, choose **Create New Seed**, and set a 6-digit PIN.
4. **Write your recovery phrase on paper.** Never photograph it or type it on an online device.

![Setup guide](https://raw.githubusercontent.com/MasAtos007/sidra-cold-vault/main/docs/screenshots/en-guide-setup.png)

## 2. Connect to MetaMask (one time only)

1. On the vault, open **Vault → MetaMask QR**.
2. In MetaMask: **Add account or hardware wallet → Hardware Wallet → QR-based**.
3. Scan the QR until it reaches 100%, then select your address.

Your recovery phrase and private key are **not sent** to MetaMask.

## 3. Check your balance

The vault is offline on purpose, so it **shows no balance**. Check it in MetaMask or a block explorer.

![Why the balance is not shown](https://raw.githubusercontent.com/MasAtos007/sidra-cold-vault/main/docs/screenshots/en-12-why-no-balance.png)

## 4. Receive coins

Choose **Address 0x**, then show the QR or copy the address. It is the same on all EVM networks, so make sure the sender picks the right network.

![Vault address](https://raw.githubusercontent.com/MasAtos007/sidra-cold-vault/main/docs/screenshots/en-06-vault-address.png)

## 5. Send coins

| Step | Online phone (MetaMask) | Offline phone (Vault) |
| :-: | :-- | :-- |
| 1 | Select the vault account, enter recipient and amount, then confirm. A **transaction QR** appears. | |
| 2 | | Press **SCAN** and scan that QR. |
| 3 | | **Check the recipient, amount, network and fee.** |
| 4 | | Press **Sign** and enter your PIN. A **signature QR** appears. |
| 5 | Tap **Get Signature** and scan it. The transaction is sent. | |

Try a small amount first.

## 6. Settings

![Settings](https://raw.githubusercontent.com/MasAtos007/sidra-cold-vault/main/docs/screenshots/en-10-settings.png)

## Networks

Sidra Chain (97453) · Ethereum · BNB Smart Chain · Polygon · Arbitrum One · Base

Add Sidra Chain to MetaMask as a custom network. RPC: `https://node.sidrachain.com/`

---

## Good to know

- **5 wrong PINs** erase the vault. **Uninstalling** erases it too, so back up your recovery phrase first.
- The app has **not been independently audited**, and QR compatibility with MetaMask has not been verified on real devices.

**SHA-256 `SidraColdVault-v95.apk`:**
`e4b81bf18c393aeb5bc690dc544a25adce649ea56c34317216e256d2accd320b`
