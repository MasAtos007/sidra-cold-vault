package com.sidrachain.coldvault;

import android.Manifest;
import android.app.Activity;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.PackageManager;
import android.net.wifi.WifiManager;
import android.os.Bundle;
import android.os.Build;
import android.provider.Settings;
import android.view.WindowManager;
import android.webkit.*;
import androidx.webkit.WebViewAssetLoader;
import java.io.ByteArrayInputStream;
import java.util.HashMap;

public class MainActivity extends Activity {
    private static final String HOST = "appassets.androidplatform.net";
    private WebView web;
    private PermissionRequest pending;

    private final BroadcastReceiver radioReceiver = new BroadcastReceiver() {
        @Override
        public void onReceive(Context context, Intent intent) {
            syncOfflineStatusToWebView();
        }
    };

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        // [TEST-MODE] FLAG_SECURE dinonaktifkan sementara agar screen cast / floating window bisa diuji.
        // WAJIB diaktifkan kembali sebelum rilis (restore dari backup_original/).
        // ORIGINAL: // Blokir screenshot & preview recent apps
        // ORIGINAL: getWindow().setFlags(WindowManager.LayoutParams.FLAG_SECURE, WindowManager.LayoutParams.FLAG_SECURE);
        // getWindow().setFlags(WindowManager.LayoutParams.FLAG_SECURE, WindowManager.LayoutParams.FLAG_SECURE);
        web = new WebView(this);
        setContentView(web);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);                 // localStorage untuk vault terenkripsi
        s.setCacheMode(WebSettings.LOAD_NO_CACHE);    // tanpa cache jaringan
        s.setBlockNetworkLoads(true);                 // blokir semua load jaringan
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setMediaPlaybackRequiresUserGesture(false);

        // Origin https "secure context" -> crypto.subtle & getUserMedia berfungsi, murni dari assets lokal
        final WebViewAssetLoader loader = new WebViewAssetLoader.Builder()
            .setDomain(HOST)
            .addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this)).build();

        web.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                WebResourceResponse x = loader.shouldInterceptRequest(r.getUrl());
                return x != null ? x : new WebResourceResponse("text/plain", "utf-8", 403, "Blocked",
                    new HashMap<String, String>(), new ByteArrayInputStream(new byte[0]));
            }
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                return !HOST.equals(r.getUrl().getHost());
            }
            @Override public void onPageFinished(WebView v, String url) {
                super.onPageFinished(v, url);
                syncOfflineStatusToWebView();
            }
        });

        web.setWebChromeClient(new WebChromeClient() {
            @Override public void onPermissionRequest(final PermissionRequest req) {
                runOnUiThread(() -> {
                    if (!HOST.equals(req.getOrigin().getHost())) { req.deny(); return; }
                    if (checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) {
                        req.grant(new String[]{PermissionRequest.RESOURCE_VIDEO_CAPTURE});
                    } else {
                        pending = req;
                        requestPermissions(new String[]{Manifest.permission.CAMERA}, 1);
                    }
                });
            }
        });

        syncOfflineStatusToWebView();
        // Jembatan sidik jari (API 28+), dipasang sebelum loadUrl
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            web.addJavascriptInterface(new BioBridge(this, web), "SidraBio");
        }
        web.loadUrl("https://" + HOST + "/assets/index.html");
    }

    private void syncOfflineStatusToWebView() {
        if (web == null) return;
        boolean airplaneOn = Settings.Global.getInt(
            getContentResolver(), Settings.Global.AIRPLANE_MODE_ON, 0) != 0;

        boolean wifiOn = false;
        try {
            WifiManager wm = (WifiManager) getApplicationContext().getSystemService(Context.WIFI_SERVICE);
            if (wm != null) wifiOn = wm.isWifiEnabled();
        } catch (Exception ignored) {}

        // Dianggap online jika Mode Pesawat mati ATAU Wi-Fi menyala
        boolean isRadioActive = (!airplaneOn) || wifiOn;
        web.setNetworkAvailable(isRadioActive);
    }

    @Override protected void onResume() {
        super.onResume();
        IntentFilter filter = new IntentFilter();
        filter.addAction(Intent.ACTION_AIRPLANE_MODE_CHANGED);
        filter.addAction(WifiManager.WIFI_STATE_CHANGED_ACTION);
        registerReceiver(radioReceiver, filter);
        syncOfflineStatusToWebView();
    }

    @Override protected void onPause() {
        super.onPause();
        try { unregisterReceiver(radioReceiver); } catch (Exception ignored) {}
    }

    @Override public void onRequestPermissionsResult(int c, String[] p, int[] r) {
        super.onRequestPermissionsResult(c, p, r);
        if (pending == null) return;
        if (r.length > 0 && r[0] == PackageManager.PERMISSION_GRANTED)
            pending.grant(new String[]{PermissionRequest.RESOURCE_VIDEO_CAPTURE});
        else pending.deny();
        pending = null;
    }

    @Override public void onBackPressed() { moveTaskToBack(true); }
}
