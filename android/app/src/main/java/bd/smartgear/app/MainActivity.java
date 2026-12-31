package bd.smartgear.app;

import android.app.Activity;
import android.app.DownloadManager;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.os.Environment;
import android.os.Build;
import android.content.pm.PackageManager;
import android.webkit.CookieManager;
import android.webkit.DownloadListener;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.webkit.JavascriptInterface;
import android.webkit.URLUtil;
import android.app.AlertDialog;
import android.content.pm.PackageInfo;
import org.json.JSONObject;
import java.net.HttpURLConnection;
import java.net.URL;
import android.widget.Toast;
import com.google.firebase.messaging.FirebaseMessaging;

public class MainActivity extends Activity {
    private static final String HOME = "https://smartgears.vercel.app/admin.html";
    private WebView webView;
    private android.webkit.ValueCallback<Uri[]> fileCallback;
    private static final int FILE_CHOOSER = 4102;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        webView = new WebView(this);
        setContentView(webView);
        requestNotificationPermissionIfNeeded();

        WebSettings settings = webView.getSettings();
        boolean desktopMode = getSharedPreferences("smart_gear_admin", MODE_PRIVATE).getBoolean("admin_desktop_mode", false);
        if (desktopMode) settings.setUserAgentString("Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36");
        settings.setJavaScriptEnabled(true);
        settings.setSupportZoom(true);
        settings.setBuiltInZoomControls(true);
        settings.setDisplayZoomControls(false);
        settings.setUseWideViewPort(true);
        settings.setLoadWithOverviewMode(!desktopMode);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setCacheMode(WebSettings.LOAD_DEFAULT);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(true);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setSupportMultipleWindows(false);
        settings.setJavaScriptCanOpenWindowsAutomatically(false);
        CookieManager.getInstance().setAcceptCookie(true);
        CookieManager.getInstance().setAcceptThirdPartyCookies(webView, false);

        webView.addJavascriptInterface(new AdminModeBridge(), "AndroidAdminMode");

        webView.setWebViewClient(new WebViewClient() {
            @Override public void onPageFinished(WebView view, String url) {
                super.onPageFinished(view, url);
                if (url != null && url.startsWith("https://smartgears.vercel.app/")) {
                    registerSignedInAdminDevice();
                    installAdminDisplayMode();
                }
            }

            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                String scheme = uri.getScheme() == null ? "" : uri.getScheme();
                String host = uri.getHost() == null ? "" : uri.getHost().toLowerCase();
                if (!"https".equalsIgnoreCase(scheme)) {
                    try { startActivity(new Intent(Intent.ACTION_VIEW, uri)); }
                    catch (ActivityNotFoundException ignored) { }
                    return true;
                }
                if (host.equals("smartgears.vercel.app") || host.endsWith(".smartgears.vercel.app")) return false;
                try { startActivity(new Intent(Intent.ACTION_VIEW, uri)); }
                catch (ActivityNotFoundException ignored) { }
                return true;
            }
        });

        webView.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView view,
                    android.webkit.ValueCallback<Uri[]> callback,
                    FileChooserParams params) {
                if (fileCallback != null) fileCallback.onReceiveValue(null);
                fileCallback = callback;
                Intent pick = new Intent(Intent.ACTION_GET_CONTENT);
                pick.addCategory(Intent.CATEGORY_OPENABLE);
                pick.setType("*/*");
                try { startActivityForResult(Intent.createChooser(pick, "ফাইল নির্বাচন করুন"), FILE_CHOOSER); }
                catch (ActivityNotFoundException e) { fileCallback = null; return false; }
                return true;
            }
        });

        webView.setDownloadListener((url, userAgent, contentDisposition, mimeType, contentLength) -> {
            try {
                DownloadManager.Request request = new DownloadManager.Request(Uri.parse(url));
                request.setMimeType(mimeType);
                request.addRequestHeader("User-Agent", userAgent);
                request.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
                request.setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS,
                        URLUtil.guessFileName(url, contentDisposition, mimeType));
                ((DownloadManager) getSystemService(DOWNLOAD_SERVICE)).enqueue(request);
                Toast.makeText(this, "ডাউনলোড শুরু হয়েছে", Toast.LENGTH_SHORT).show();
            } catch (Exception e) {
                Toast.makeText(this, "ডাউনলোড শুরু করা যায়নি", Toast.LENGTH_LONG).show();
            }
        });

        if (state == null) webView.loadUrl(HOME);
        else webView.restoreState(state);
        checkForAppUpdate();
    }



    private class AdminModeBridge {
        @JavascriptInterface public void setDesktopMode(boolean enabled) {
            getSharedPreferences("smart_gear_admin", MODE_PRIVATE).edit().putBoolean("admin_desktop_mode", enabled).apply();
            runOnUiThread(() -> {
                WebSettings s = webView.getSettings();
                if (enabled) s.setUserAgentString("Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36");
                else s.setUserAgentString(null);
                s.setUseWideViewPort(true);
                s.setLoadWithOverviewMode(!enabled);
                webView.reload();
            });
        }
    }

    // APK-only display switch. This script is injected by the native WebView and
    // is limited to the hosted Admin page; website source files remain untouched.
    private void installAdminDisplayMode() {
        if (webView == null) return;
        String script = "(function(){"
            + "if(!location.pathname.endsWith('/admin.html'))return;"
            + "const key='sg_apk_admin_mode';"
            + "let mode=localStorage.getItem(key)||'mobile';"
            + "const css=document.createElement('style');css.id='sg-apk-mode-style';"
            + "css.textContent='"
            + "body.sg-apk-desktop .admin-wrap{max-width:none!important;margin:0!important;padding:20px 20px 20px 285px!important}"
            + "body.sg-apk-desktop nav#nav.admin-nav{position:fixed!important;left:14px!important;top:86px!important;bottom:14px!important;width:245px!important;max-height:calc(100vh - 100px)!important;overflow-y:auto!important;display:flex!important;flex-direction:column!important;grid-template-columns:none!important;z-index:9998!important;padding:12px!important;background:#f4f7fc!important;border:1px solid #d9e5f3!important;border-radius:16px!important;box-shadow:0 10px 30px #173d5c22!important}"
            + "body.sg-apk-desktop nav#nav.admin-nav button{width:100%!important;min-height:48px!important;flex:0 0 auto!important}"
            + "body.sg-apk-desktop .stats{grid-template-columns:repeat(4,minmax(0,1fr))!important}"
            + "body.sg-apk-desktop .admin-form{grid-template-columns:repeat(3,minmax(0,1fr))!important}"
            + "body.sg-apk-desktop .admin-panel{margin:14px 0!important}"
            + "#sg-apk-mode-switch{position:fixed;bottom:14px;right:14px;z-index:10000;display:flex;gap:4px;padding:4px;border-radius:12px;background:#071b35;box-shadow:0 5px 18px #0003}"
            + "#sg-apk-mode-switch button{border:0;border-radius:8px;padding:9px 12px;font-size:13px;font-weight:800;color:#e7f3ff;background:transparent}"
            + "#sg-apk-mode-switch button.active{background:#0e8b72;color:#fff}';"
            + "document.head.appendChild(css);"
            + "let bar=document.getElementById('sg-apk-mode-switch');"
            + "if(!bar){bar=document.createElement('div');bar.id='sg-apk-mode-switch';"
            + "bar.innerHTML='<button type=\"button\" data-mode=\"mobile\">মোবাইল</button><button type=\"button\" data-mode=\"desktop\">ডেস্কটপ</button>';"
            + "document.body.appendChild(bar);"
            + "bar.addEventListener('click',function(e){const b=e.target.closest('button[data-mode]');if(!b)return;mode=b.dataset.mode;localStorage.setItem(key,mode);if(window.AndroidAdminMode){window.AndroidAdminMode.setDesktopMode(mode==='desktop');}else{apply();}});}"
            + "function apply(){document.body.classList.toggle('sg-apk-desktop',mode==='desktop');"
            + "bar.querySelectorAll('button').forEach(b=>b.classList.toggle('active',b.dataset.mode===mode));}"
            + "apply();})();";
        webView.evaluateJavascript(script, null);
    }

    private void registerSignedInAdminDevice() {
        if (webView == null) return;
        String script = "(function(){try{for(let i=0;i<localStorage.length;i++){let k=localStorage.key(i);if(k&&k.startsWith('sb-')&&k.endsWith('-auth-token')){let o=JSON.parse(localStorage.getItem(k)||'{}');if(o.access_token)return o.access_token;}}return '';}catch(e){return '';}})()";
        webView.evaluateJavascript(script, value -> {
            try {
                Object parsed = new org.json.JSONTokener(value).nextValue();
                String accessToken = parsed instanceof String ? (String) parsed : "";
                if (accessToken != null && !accessToken.isEmpty()) registerPushToken(accessToken);
            } catch (Exception ignored) { }
        });
    }

    private void registerPushToken(String accessToken) {
        FirebaseMessaging.getInstance().getToken().addOnCompleteListener(task -> {
            if (!task.isSuccessful() || task.getResult() == null) return;
            String fcmToken = task.getResult();
            new Thread(() -> {
                HttpURLConnection connection = null;
                try {
                    URL endpoint = new URL("https://pubtafzkxgmzudtagftu.supabase.co/functions/v1/admin-order-push");
                    connection = (HttpURLConnection) endpoint.openConnection();
                    connection.setRequestMethod("POST");
                    connection.setConnectTimeout(10000);
                    connection.setReadTimeout(10000);
                    connection.setDoOutput(true);
                    connection.setRequestProperty("Content-Type", "application/json");
                    connection.setRequestProperty("apikey", "sb_publishable_tYwTGaR3C0hH-G6QbRYYGQ_5IDmT1MN");
                    connection.setRequestProperty("Authorization", "Bearer " + accessToken);
                    JSONObject payload = new JSONObject();
                    payload.put("action", "register_device");
                    payload.put("token", fcmToken);
                    try (java.io.OutputStream out = connection.getOutputStream()) {
                        out.write(payload.toString().getBytes(java.nio.charset.StandardCharsets.UTF_8));
                    }
                    int status = connection.getResponseCode();
                    if (status >= 200 && status < 300) {
                        getSharedPreferences("smart_gear_admin", MODE_PRIVATE)
                                .edit().putBoolean("push_registered", true).apply();
                    } else {
                        getSharedPreferences("smart_gear_admin", MODE_PRIVATE)
                                .edit().putBoolean("push_registered", false).apply();
                    }
                } catch (Exception ignored) {
                    getSharedPreferences("smart_gear_admin", MODE_PRIVATE)
                            .edit().putBoolean("push_registered", false).apply();
                } finally {
                    if (connection != null) connection.disconnect();
                }
            }).start();
        });
    }

    @Override protected void onResume() {
        super.onResume();
        if (webView != null) registerSignedInAdminDevice();
    }

    private void requestNotificationPermissionIfNeeded() {
        if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(new String[]{android.Manifest.permission.POST_NOTIFICATIONS}, 7301);
        }
    }

    private void checkForAppUpdate() {
        new Thread(() -> {
            HttpURLConnection connection = null;
            try {
                connection = (HttpURLConnection) new URL("https://api.github.com/repos/mdmashud040404-ship-it/smart-gear-new/releases/latest").openConnection();
                connection.setConnectTimeout(5000);
                connection.setReadTimeout(5000);
                connection.setRequestProperty("Accept", "application/vnd.github+json");
                if (connection.getResponseCode() != 200) return;
                java.io.BufferedReader reader = new java.io.BufferedReader(new java.io.InputStreamReader(connection.getInputStream()));
                StringBuilder body = new StringBuilder();
                String line;
                while ((line = reader.readLine()) != null) body.append(line);
                reader.close();
                JSONObject release = new JSONObject(body.toString());
                String latest = release.optString("tag_name", "").replace("app-v", "");
                String current = getPackageManager().getPackageInfo(getPackageName(), 0).versionName;
                if (isNewerVersion(latest, current)) {
                    runOnUiThread(() -> new AlertDialog.Builder(this)
                        .setTitle("SMART GEAR আপডেট পাওয়া গেছে")
                        .setMessage("নতুন সংস্করণ " + latest + " পাওয়া গেছে। এখন ডাউনলোড করবেন?")
                        .setNegativeButton("পরে", null)
                        .setPositiveButton("আপডেট", (dialog, which) -> downloadLatestApk())
                        .show());
                }
            } catch (Exception ignored) {
            } finally {
                if (connection != null) connection.disconnect();
            }
        }).start();
    }

    private boolean isNewerVersion(String latest, String current) {
        try {
            String[] a = latest.split("\\.");
            String[] b = current.split("\\.");
            for (int i = 0; i < Math.max(a.length, b.length); i++) {
                int x = i < a.length ? Integer.parseInt(a[i]) : 0;
                int y = i < b.length ? Integer.parseInt(b[i]) : 0;
                if (x != y) return x > y;
            }
        } catch (Exception ignored) { }
        return false;
    }

    private void downloadLatestApk() {
        try {
            String url = "https://github.com/mdmashud040404-ship-it/smart-gear-new/releases/latest/download/SMART-GEAR.apk";
            DownloadManager.Request request = new DownloadManager.Request(Uri.parse(url));
            request.setTitle("SMART GEAR আপডেট");
            request.setDescription("নতুন APK ডাউনলোড হচ্ছে");
            request.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
            request.setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, "SMART-GEAR.apk");
            ((DownloadManager) getSystemService(DOWNLOAD_SERVICE)).enqueue(request);
            Toast.makeText(this, "ডাউনলোড শুরু হয়েছে। ডাউনলোড শেষ হলে APK খুলে ইনস্টল করুন।", Toast.LENGTH_LONG).show();
        } catch (Exception e) {
            Toast.makeText(this, "আপডেট ডাউনলোড করা যায়নি", Toast.LENGTH_LONG).show();
        }
    }

    @Override protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == FILE_CHOOSER && fileCallback != null) {
            Uri[] result = WebChromeClient.FileChooserParams.parseResult(resultCode, data);
            fileCallback.onReceiveValue(result);
            fileCallback = null;
        }
    }

    @Override protected void onSaveInstanceState(Bundle outState) {
        webView.saveState(outState);
        super.onSaveInstanceState(outState);
    }

    @Override public void onBackPressed() {
        if (webView != null && webView.canGoBack()) webView.goBack();
        else super.onBackPressed();
    }

    @Override protected void onDestroy() {
        if (fileCallback != null) fileCallback.onReceiveValue(null);
        if (webView != null) { webView.stopLoading(); webView.destroy(); }
        super.onDestroy();
    }
}
