package com.sidrachain.coldvault;

import android.annotation.TargetApi;
import android.app.Activity;
import android.content.SharedPreferences;
import android.hardware.biometrics.BiometricManager;
import android.hardware.biometrics.BiometricPrompt;
import android.hardware.fingerprint.FingerprintManager;
import android.os.Build;
import android.os.CancellationSignal;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyPermanentlyInvalidatedException;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;

import org.json.JSONObject;

import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import java.security.UnrecoverableKeyException;
import java.util.Arrays;
import java.util.Locale;
import java.util.concurrent.Executor;

import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

/**
 * Jembatan sidik jari untuk WebView (nama di JS: window.SidraBio). Minimum API 28.
 *
 * Desain:
 *  - PIN 6 digit dibungkus AES-256-GCM dengan kunci Android Keystore (StrongBox bila ada).
 *  - Kunci wajib autentikasi biometrik STRONG pada SETIAP pemakaian (CryptoObject), jadi
 *    ciphertext di SharedPreferences tidak berguna tanpa sidik jari pemilik.
 *  - Kunci otomatis tidak berlaku bila ada sidik jari baru didaftarkan (setInvalidatedByBiometricEnrollment).
 *  - Hanya melayani halaman milik app (https://appassets.androidplatform.net/). Tidak ada URL dinamis.
 *  - Sidik jari salah ditangani Android (lockout bawaan), TIDAK dihitung sebagai PIN salah di vault.
 *
 * Hasil asinkron dikirim ke JS lewat window.__bio(id, ok, data).
 */
@TargetApi(Build.VERSION_CODES.P)
final class BioBridge {
    private static final String KEYSTORE = "AndroidKeyStore";
    private static final String ALIAS = "sidra_cold_vault_pin_v1";
    private static final String TRANSFORM = "AES/GCM/NoPadding";
    private static final String ORIGIN = "https://appassets.androidplatform.net/";
    private static final String K_IV = "iv", K_CT = "ct";

    private interface Done { void run(Cipher c) throws Exception; }

    private final Activity act;
    private final WebView web;
    private final SharedPreferences sp;
    private final Executor ui;
    private final boolean idn;
    private CancellationSignal running;
    private long runningSince;

    BioBridge(Activity act, WebView web) {
        this.act = act;
        this.web = web;
        this.sp = act.getSharedPreferences("sidra_bio", Activity.MODE_PRIVATE);
        this.ui = act.getMainExecutor();
        String l = Locale.getDefault().getLanguage();
        this.idn = l.equals("in") || l.equals("id");
    }

    // ---------- API sinkron ----------

    @JavascriptInterface
    @SuppressWarnings("deprecation")
    public boolean supported() {
        try {
            if (Build.VERSION.SDK_INT >= 30) {
                BiometricManager bm = act.getSystemService(BiometricManager.class);
                return bm != null && bm.canAuthenticate(BiometricManager.Authenticators.BIOMETRIC_STRONG)
                        == BiometricManager.BIOMETRIC_SUCCESS;
            }
            if (Build.VERSION.SDK_INT >= 29) {
                BiometricManager bm = act.getSystemService(BiometricManager.class);
                return bm != null && bm.canAuthenticate() == BiometricManager.BIOMETRIC_SUCCESS;
            }
            FingerprintManager fm = act.getSystemService(FingerprintManager.class);
            return fm != null && fm.isHardwareDetected() && fm.hasEnrolledFingerprints();
        } catch (Throwable t) {
            return false;
        }
    }

    @JavascriptInterface
    public boolean enabled() {
        return sp.contains(K_IV) && sp.contains(K_CT);
    }

    /** Hapus kunci Keystore + ciphertext. Sinkron, aman dipanggil kapan saja (juga saat vault di-wipe). */
    @JavascriptInterface
    public void disable() {
        wipeLocal();
    }

    // ---------- API asinkron (hasil lewat window.__bio) ----------

    @JavascriptInterface
    public void enroll(final String id, final String pin) {
        run(id, () -> doEnroll(id, pin));
    }

    @JavascriptInterface
    public void unlock(final String id) {
        run(id, () -> doUnlock(id));
    }

    // ---------- implementasi ----------

    private void run(final String id, final Runnable r) {
        if (id == null || !id.matches("[0-9a-z]{1,16}")) return;
        act.runOnUiThread(() -> {
            String u = web.getUrl();
            if (u == null || !u.startsWith(ORIGIN)) { reply(id, false, "DENIED"); return; }
            // Prompt biometrik (terutama sensor di bawah layar) hanya tampil bila jendela app sudah fokus
            if (!act.hasWindowFocus()) { web.postDelayed(r, 450); return; }
            r.run();
        });
    }

    private void doEnroll(final String id, final String pin) {
        if (pin == null || !pin.matches("[0-9]{6}")) { reply(id, false, "BAD_PIN"); return; }
        try {
            wipeLocal();
            SecretKey key = newKey();
            Cipher c = Cipher.getInstance(TRANSFORM);
            c.init(Cipher.ENCRYPT_MODE, key);
            prompt(id, c,
                    idn ? "Aktifkan sidik jari" : "Enable fingerprint",
                    idn ? "Pindai untuk membuka vault tanpa mengetik PIN" : "Scan to unlock the vault without typing your PIN",
                    done -> {
                        byte[] pt = pin.getBytes(StandardCharsets.UTF_8);
                        byte[] ct;
                        try { ct = done.doFinal(pt); } finally { Arrays.fill(pt, (byte) 0); }
                        sp.edit().putString(K_IV, b64(done.getIV())).putString(K_CT, b64(ct)).apply();
                        reply(id, true, "");
                    }, true);
        } catch (Exception e) {
            wipeLocal();
            reply(id, false, "UNAVAILABLE");
        }
    }

    private void doUnlock(final String id) {
        if (!enabled()) { reply(id, false, "NOT_ENABLED"); return; }
        try {
            KeyStore ks = KeyStore.getInstance(KEYSTORE);
            ks.load(null);
            SecretKey key = (SecretKey) ks.getKey(ALIAS, null);
            if (key == null) { wipeLocal(); reply(id, false, "INVALIDATED"); return; }
            final byte[] ct = Base64.decode(sp.getString(K_CT, ""), Base64.NO_WRAP);
            byte[] iv = Base64.decode(sp.getString(K_IV, ""), Base64.NO_WRAP);
            Cipher c = Cipher.getInstance(TRANSFORM);
            c.init(Cipher.DECRYPT_MODE, key, new GCMParameterSpec(128, iv));
            prompt(id, c,
                    idn ? "Buka Sidra Cold Vault" : "Unlock Sidra Cold Vault",
                    idn ? "Pindai sidik jari" : "Scan your fingerprint",
                    done -> {
                        byte[] pt = done.doFinal(ct);
                        try { reply(id, true, new String(pt, StandardCharsets.UTF_8)); }
                        finally { Arrays.fill(pt, (byte) 0); }
                    }, false);
        } catch (KeyPermanentlyInvalidatedException | UnrecoverableKeyException e) {
            wipeLocal();                       // sidik jari baru didaftarkan / kunci rusak: harus aktifkan ulang
            reply(id, false, "INVALIDATED");
        } catch (Exception e) {
            running = null;
            reply(id, false, "FAILED_" + e.getClass().getSimpleName());
        }
    }

    private void prompt(final String id, Cipher cipher, String title, String sub, final Done done, final boolean wipeOnFail) {
        // Jangan batalkan prompt yang sedang tampil lalu buka lagi (balapan ini membuat prompt baru
        // langsung ditutup sistem di sebagian HP). Prompt yang sedang tampil akan menjawab sendiri.
        if (running != null && System.currentTimeMillis() - runningSince < 30000) { reply(id, false, "CANCEL"); return; }
        if (running != null) running.cancel();
        final CancellationSignal cs = new CancellationSignal();
        running = cs;
        runningSince = System.currentTimeMillis();
        BiometricPrompt.Builder b = new BiometricPrompt.Builder(act)
                .setTitle(title)
                .setSubtitle(sub)
                .setNegativeButton(idn ? "Pakai PIN" : "Use PIN", ui, (d, w) -> fail(id, "CANCEL", wipeOnFail));
        if (Build.VERSION.SDK_INT >= 30) b.setAllowedAuthenticators(BiometricManager.Authenticators.BIOMETRIC_STRONG);
        if (Build.VERSION.SDK_INT >= 29) b.setConfirmationRequired(false);
        b.build().authenticate(new BiometricPrompt.CryptoObject(cipher), cs, ui,
                new BiometricPrompt.AuthenticationCallback() {
                    @Override
                    public void onAuthenticationSucceeded(BiometricPrompt.AuthenticationResult r) {
                        running = null;
                        try {
                            done.run(r.getCryptoObject().getCipher());
                        } catch (Exception e) {
                            fail(id, "FAILED", wipeOnFail);
                        }
                    }

                    @Override
                    public void onAuthenticationError(int code, CharSequence msg) {
                        String c;
                        if (code == BiometricPrompt.BIOMETRIC_ERROR_USER_CANCELED
                                || code == BiometricPrompt.BIOMETRIC_ERROR_CANCELED) c = "CANCEL";
                        else if (code == BiometricPrompt.BIOMETRIC_ERROR_LOCKOUT
                                || code == BiometricPrompt.BIOMETRIC_ERROR_LOCKOUT_PERMANENT) c = "LOCKOUT";
                        else c = "FAILED_" + code;     // kode error ikut dikirim agar mudah didiagnosis
                        fail(id, c, wipeOnFail);
                    }
                });
    }

    private void fail(String id, String code, boolean wipe) {
        running = null;
        if (wipe) wipeLocal();                 // pendaftaran batal: jangan tinggalkan kunci yatim
        reply(id, false, code);
    }

    private SecretKey newKey() throws Exception {
        try { return gen(true); } catch (Exception e) { return gen(false); }   // StrongBox bila tersedia, jika tidak TEE biasa
    }

    private SecretKey gen(boolean strongBox) throws Exception {
        KeyGenParameterSpec.Builder b = new KeyGenParameterSpec.Builder(ALIAS,
                KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
                .setKeySize(256)
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                .setUserAuthenticationRequired(true)
                .setInvalidatedByBiometricEnrollment(true);
        if (Build.VERSION.SDK_INT >= 30) b.setUserAuthenticationParameters(0, KeyProperties.AUTH_BIOMETRIC_STRONG);
        else b.setUserAuthenticationValidityDurationSeconds(-1);   // wajib autentikasi di setiap pemakaian
        if (strongBox) b.setIsStrongBoxBacked(true);
        KeyGenerator kg = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, KEYSTORE);
        kg.init(b.build());
        return kg.generateKey();
    }

    private void wipeLocal() {
        try {
            KeyStore ks = KeyStore.getInstance(KEYSTORE);
            ks.load(null);
            ks.deleteEntry(ALIAS);
        } catch (Exception ignored) { }
        sp.edit().clear().apply();
    }

    private static String b64(byte[] b) { return Base64.encodeToString(b, Base64.NO_WRAP); }

    private void reply(String id, boolean ok, String data) {
        final String js = "window.__bio&&window.__bio(" + JSONObject.quote(id) + "," + ok + "," + JSONObject.quote(data) + ")";
        act.runOnUiThread(() -> web.evaluateJavascript(js, null));
    }
}
