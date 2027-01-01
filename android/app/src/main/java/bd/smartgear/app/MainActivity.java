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
import android.widget.FrameLayout;
import android.widget.TextView;
import android.view.Gravity;
import android.view.View;
import android.graphics.Color;
import android.graphics.drawable.GradientDrawable;
import android.util.TypedValue;
import com.google.firebase.messaging.FirebaseMessaging;

public class MainActivity extends Activity {
    private static final String HOME = "https://smartgears.vercel.app/admin.html";
    private WebView webView;
    private android.webkit.ValueCallback<Uri[]> fileCallback;
    private static final int FILE_CHOOSER = 4102;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        webView = new WebView(this);
        FrameLayout root = new FrameLayout(this);
        root.addView(webView, new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));
        TextView refreshButton = new TextView(this);
        refreshButton.setText("↻");
        refreshButton.setTextColor(Color.WHITE);
        refreshButton.setTextSize(TypedValue.COMPLEX_UNIT_SP, 23);
        refreshButton.setGravity(Gravity.CENTER);
        refreshButton.setContentDescription("রিফ্রেশ");
        GradientDrawable refreshBackground = new GradientDrawable();
        refreshBackground.setShape(GradientDrawable.OVAL);
        refreshBackground.setColor(Color.rgb(7, 27, 53));
        refreshBackground.setStroke(dp(1), Color.rgb(40, 160, 210));
        refreshButton.setBackground(refreshBackground);
        refreshButton.setElevation(dp(6));
        refreshButton.setOnClickListener(v -> {
            if (webView != null) webView.reload();
        });
        FrameLayout.LayoutParams refreshParams = new FrameLayout.LayoutParams(dp(42), dp(42), Gravity.TOP | Gravity.END);
        refreshParams.setMargins(0, dp(12), dp(12), 0);
        root.addView(refreshButton, refreshParams);
        setContentView(root);
        requestNotificationPermissionIfNeeded();

        WebSettings settings = webView.getSettings();
        boolean desktopMode = getSharedPreferences("smart_gear_admin", MODE_PRIVATE).getBoolean("admin_desktop_mode", false);
        if (desktopMode) settings.setUserAgentString("Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36");
        settings.setJavaScriptEnabled(true);
        settings.setSupportZoom(true);
        settings.setBuiltInZoomControls(true);
        settings.setDisplayZoomControls(false);
        settings.setUseWideViewPort(true);
        settings.setLoadWithOverviewMode(true);
        webView.setInitialScale(0);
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
                // Respect HTML input[multiple] so several gallery images can be selected at once.
                if (params.getMode() == WebChromeClient.FileChooserParams.MODE_OPEN_MULTIPLE) {
                    pick.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
                }
                try { startActivityForResult(Intent.createChooser(pick, "ছবি/ফাইল নির্বাচন করুন"), FILE_CHOOSER); }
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
                s.setLoadWithOverviewMode(true);
                webView.setInitialScale(0);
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
            + "let vp=document.querySelector('meta[name=viewport]');if(!vp){vp=document.createElement('meta');vp.name='viewport';document.head.appendChild(vp);}"
            + "if(!vp.dataset.sgOriginal)vp.dataset.sgOriginal=vp.getAttribute('content')||'width=device-width, initial-scale=1';"
            + "function setViewport(){if(mode==='desktop'){vp.setAttribute('content','width=980, initial-scale=0.40, minimum-scale=0.25, maximum-scale=3, user-scalable=yes');}else{vp.setAttribute('content',vp.dataset.sgOriginal);}}"
            + "const oldApply=apply;apply=function(){oldApply();setViewport();};apply();})();";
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

    private int dp(int value) {
        return (int) (value * getResources().getDisplayMetrics().density + 0.5f);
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
