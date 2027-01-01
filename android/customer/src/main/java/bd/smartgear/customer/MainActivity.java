package bd.smartgear.customer;

import android.app.Activity;
import android.Manifest;
import android.content.pm.PackageManager;
import android.webkit.PermissionRequest;
import android.os.Build;
import android.app.DownloadManager;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.os.Environment;
import android.graphics.Color;
import android.view.Gravity;
import android.view.View;
import android.view.WindowManager;
import android.webkit.CookieManager;
import android.webkit.DownloadListener;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.JavascriptInterface;
import com.google.firebase.messaging.FirebaseMessaging;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.ProgressBar;
import android.widget.TextView;
import android.widget.Toast;
import android.graphics.drawable.GradientDrawable;
import android.util.TypedValue;

public class MainActivity extends Activity {
    private static final String HOME = "https://smart-gear-new.vercel.app/";
    private static final int FILE_CHOOSER = 4102;
    private static final int POST_NOTIFICATIONS_REQUEST = 4103;
    private WebView webView;
    private ValueCallback<Uri[]> fileCallback;
    private View fullscreenView;
    private WebChromeClient.CustomViewCallback fullscreenCallback;
    private PermissionRequest pendingWebPermissionRequest;
    private FrameLayout root;
    private ProgressBar progress;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().setStatusBarColor(Color.rgb(5, 20, 40));
        getWindow().setNavigationBarColor(Color.rgb(5, 20, 40));
        root = new FrameLayout(this);
        webView = new WebView(this);
        webView.setLayerType(View.LAYER_TYPE_HARDWARE, null);
        webView.addJavascriptInterface(new CustomerPushBridge(), "SGAndroidPush");
        root.addView(webView, new FrameLayout.LayoutParams(-1, -1));

        progress = new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal);
        progress.setMax(100);
        FrameLayout.LayoutParams progressParams = new FrameLayout.LayoutParams(-1, dp(3), Gravity.TOP);
        root.addView(progress, progressParams);

        TextView refresh = new TextView(this);
        refresh.setText("↻");
        refresh.setTextColor(Color.WHITE);
        refresh.setTextSize(TypedValue.COMPLEX_UNIT_SP, 17);
        refresh.setGravity(Gravity.CENTER);
        refresh.setContentDescription("রিফ্রেশ");
        GradientDrawable bg = new GradientDrawable();
        bg.setShape(GradientDrawable.OVAL);
        bg.setColor(Color.rgb(8, 39, 62));
        bg.setStroke(dp(1), Color.rgb(48, 205, 190));
        refresh.setBackground(bg);
        refresh.setElevation(dp(4));
        refresh.setAlpha(0.94f);
        refresh.setOnClickListener(v -> webView.reload());
        FrameLayout.LayoutParams refreshParams = new FrameLayout.LayoutParams(dp(32), dp(32), Gravity.TOP | Gravity.END);
        refreshParams.setMargins(0, dp(9), dp(9), 0);
        root.addView(refresh, refreshParams);
        setContentView(root);
        requestNotificationPermissionIfNeeded();
        FirebaseMessaging.getInstance().getToken().addOnSuccessListener(token -> getSharedPreferences("smart_gear_customer", MODE_PRIVATE).edit().putString("fcm_token", token).apply());

        WebSettings s = webView.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setSupportZoom(true);
        s.setBuiltInZoomControls(true);
        s.setDisplayZoomControls(false);
        s.setUseWideViewPort(true);
        s.setLoadWithOverviewMode(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setSupportMultipleWindows(true);
        s.setJavaScriptCanOpenWindowsAutomatically(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(true);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_ALWAYS_ALLOW);
        s.setCacheMode(WebSettings.LOAD_DEFAULT);
        CookieManager.getInstance().setAcceptCookie(true);
        CookieManager.getInstance().setAcceptThirdPartyCookies(webView, true);

        webView.setWebViewClient(new WebViewClient() {
            @Override public void onPageFinished(WebView view, String url) {
                super.onPageFinished(view, url);
                if ("smart-gear-new.vercel.app".equalsIgnoreCase(Uri.parse(url).getHost())) {
                    view.evaluateJavascript(
                        "window.SG_GET_CUSTOMER_PUSH_TOKEN = function(){ return new Promise(function(resolve){ window.__sgResolvePushToken = resolve; window.SGAndroidPush.getTokenAsync(); }); };",
                        null
                    );
                }
            }
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return handleUrl(request.getUrl());
            }
            @Override public boolean shouldOverrideUrlLoading(WebView view, String url) {
                return handleUrl(Uri.parse(url));
            }
        });

        webView.setWebChromeClient(new WebChromeClient() {
            @Override public void onProgressChanged(WebView view, int value) {
                progress.setProgress(value);
                progress.setVisibility(value >= 100 ? View.GONE : View.VISIBLE);
            }
            @Override public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (fileCallback != null) fileCallback.onReceiveValue(null);
                fileCallback = callback;
                Intent pick = new Intent(Intent.ACTION_GET_CONTENT);
                pick.addCategory(Intent.CATEGORY_OPENABLE);
                pick.setType("*/*");
                if (params.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE) pick.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
                try { startActivityForResult(Intent.createChooser(pick, "ছবি/ফাইল নির্বাচন করুন"), FILE_CHOOSER); }
                catch (ActivityNotFoundException e) { fileCallback = null; return false; }
                return true;
            }
            @Override public boolean onCreateWindow(WebView view, boolean isDialog, boolean isUserGesture, android.os.Message resultMsg) {
                WebView popup = new WebView(MainActivity.this);
                WebSettings ps = popup.getSettings();
                ps.setJavaScriptEnabled(true);
                ps.setDomStorageEnabled(true);
                popup.setWebViewClient(new WebViewClient() {
                    @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest request) {
                        webView.loadUrl(request.getUrl().toString());
                        root.removeView(popup);
                        popup.destroy();
                        return true;
                    }
                    @Override public void onPageStarted(WebView v, String url, android.graphics.Bitmap favicon) {
                        if (url != null && !url.equals("about:blank")) {
                            webView.loadUrl(url);
                            root.removeView(popup);
                            popup.destroy();
                        }
                    }
                });
                root.addView(popup, new FrameLayout.LayoutParams(1, 1));
                WebView.WebViewTransport transport = (WebView.WebViewTransport) resultMsg.obj;
                transport.setWebView(popup);
                resultMsg.sendToTarget();
                return true;
            }
            @Override public void onShowCustomView(View view, CustomViewCallback callback) {
                if (fullscreenView != null) { callback.onCustomViewHidden(); return; }
                fullscreenView = view;
                fullscreenCallback = callback;
                root.addView(view, new FrameLayout.LayoutParams(-1, -1));
                webView.setVisibility(View.GONE);
                getWindow().addFlags(WindowManager.LayoutParams.FLAG_FULLSCREEN);
                setRequestedOrientation(android.content.pm.ActivityInfo.SCREEN_ORIENTATION_SENSOR);
            }
            @Override public void onHideCustomView() { hideFullscreen(); }
            @Override public void onPermissionRequest(PermissionRequest request) { runOnUiThread(() -> handleWebPermissionRequest(request)); }
        });

        webView.setDownloadListener((url, userAgent, disposition, mimeType, length) -> {
            try {
                DownloadManager.Request req = new DownloadManager.Request(Uri.parse(url));
                req.setMimeType(mimeType);
                req.addRequestHeader("User-Agent", userAgent);
                req.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
                req.setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS,
                    android.webkit.URLUtil.guessFileName(url, disposition, mimeType));
                ((DownloadManager)getSystemService(DOWNLOAD_SERVICE)).enqueue(req);
                Toast.makeText(this, "ডাউনলোড শুরু হয়েছে", Toast.LENGTH_SHORT).show();
            } catch (Exception e) { Toast.makeText(this, "ডাউনলোড শুরু করা যায়নি", Toast.LENGTH_SHORT).show(); }
        });

        if (state == null) webView.loadUrl(HOME); else webView.restoreState(state);
    }

    private final class CustomerPushBridge {
        @JavascriptInterface public boolean hasNotificationPermission() {
            return Build.VERSION.SDK_INT < 33
                || checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED;
        }
        @JavascriptInterface public void requestNotificationPermission() {
            runOnUiThread(() -> {
                if (hasNotificationPermission()) {
                    resolveNotificationPermission(true);
                } else if (Build.VERSION.SDK_INT >= 33) {
                    requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, POST_NOTIFICATIONS_REQUEST);
                } else {
                    resolveNotificationPermission(true);
                }
            });
        }
        @JavascriptInterface public void getTokenAsync() {
            FirebaseMessaging.getInstance().getToken().addOnSuccessListener(token -> {
                getSharedPreferences("smart_gear_customer", MODE_PRIVATE).edit().putString("fcm_token", token).apply();
                runOnUiThread(() -> {
                    if (webView != null) {
                        String js = "if(window.__sgResolvePushToken){window.__sgResolvePushToken(" + org.json.JSONObject.quote(token) + ");window.__sgResolvePushToken=null;}";
                        webView.evaluateJavascript(js, null);
                    }
                });
            }).addOnFailureListener(error -> runOnUiThread(() -> {
                if (webView != null) webView.evaluateJavascript("if(window.__sgResolvePushToken){window.__sgResolvePushToken('');window.__sgResolvePushToken=null;}", null);
            }));
        }
    }

    private void resolveNotificationPermission(boolean granted) {
        if (webView != null) {
            webView.evaluateJavascript("if(window.__sgResolveNotificationPermission){window.__sgResolveNotificationPermission(" + granted + ");window.__sgResolveNotificationPermission=null;}", null);
        }
    }

    @Override public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode == POST_NOTIFICATIONS_REQUEST) {
            boolean granted = Build.VERSION.SDK_INT < 33
                || (grantResults.length > 0 && grantResults[0] == PackageManager.PERMISSION_GRANTED)
                || checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED;

            resolveNotificationPermission(granted);
        } else if (requestCode == 4104 && pendingWebPermissionRequest != null) {
            boolean allGranted = grantResults.length > 0;
            for (int result : grantResults) allGranted &= result == PackageManager.PERMISSION_GRANTED;
            PermissionRequest request = pendingWebPermissionRequest;
            pendingWebPermissionRequest = null;
            if (allGranted) {
                java.util.ArrayList<String> allowed = new java.util.ArrayList<>();
                for (String resource : request.getResources()) {
                    if (PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(resource) && checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) allowed.add(resource);
                    if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(resource) && checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) allowed.add(resource);
                }
                if (allowed.isEmpty()) request.deny(); else request.grant(allowed.toArray(new String[0]));
            } else request.deny();
        }
    }

    private void requestNotificationPermissionIfNeeded() {
        if (Build.VERSION.SDK_INT >= 33
                && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, POST_NOTIFICATIONS_REQUEST);
        }
    }

    // Keep every normal web page inside this app; only device actions use Android handlers.
    private boolean handleUrl(Uri uri) {
        String scheme = uri.getScheme() == null ? "" : uri.getScheme().toLowerCase();
        if (scheme.equals("http") || scheme.equals("https") || scheme.equals("about") || scheme.equals("blob") || scheme.equals("data")) return false;
        try {
            if (scheme.equals("tel")) startActivity(new Intent(Intent.ACTION_DIAL, uri));
            else if (scheme.equals("mailto")) startActivity(new Intent(Intent.ACTION_SENDTO, uri));
            else if (scheme.equals("sms")) startActivity(new Intent(Intent.ACTION_SENDTO, uri));
        } catch (ActivityNotFoundException ignored) { }
        return true;
    }


    private void handleWebPermissionRequest(PermissionRequest request) {
        Uri origin = request.getOrigin();
        String host = origin == null ? "" : String.valueOf(origin.getHost()).toLowerCase();
        boolean trusted = host.equals("smart-gear-new.vercel.app") || host.equals("172.19.17.28");
        if (!trusted) { request.deny(); return; }
        java.util.ArrayList<String> resources = new java.util.ArrayList<>();
        java.util.ArrayList<String> needed = new java.util.ArrayList<>();
        for (String resource : request.getResources()) {
            if (PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(resource)) { resources.add(resource); needed.add(Manifest.permission.CAMERA); }
            else if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(resource)) { resources.add(resource); needed.add(Manifest.permission.RECORD_AUDIO); }
        }
        if (resources.isEmpty()) { request.deny(); return; }
        boolean granted = true;
        for (String permission : needed) if (checkSelfPermission(permission) != PackageManager.PERMISSION_GRANTED) granted = false;
        if (granted) request.grant(resources.toArray(new String[0]));
        else {
            if (pendingWebPermissionRequest != null) pendingWebPermissionRequest.deny();
            pendingWebPermissionRequest = request;
            requestPermissions(needed.toArray(new String[0]), 4104);
        }
    }

    private void hideFullscreen() {
        if (fullscreenView == null) return;
        root.removeView(fullscreenView);
        fullscreenView = null;
        webView.setVisibility(View.VISIBLE);
        getWindow().clearFlags(WindowManager.LayoutParams.FLAG_FULLSCREEN);
        setRequestedOrientation(android.content.pm.ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED);
        if (fullscreenCallback != null) { fullscreenCallback.onCustomViewHidden(); fullscreenCallback = null; }
    }

    @Override protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == FILE_CHOOSER && fileCallback != null) {
            Uri[] result = WebChromeClient.FileChooserParams.parseResult(resultCode, data);
            fileCallback.onReceiveValue(result);
            fileCallback = null;
        }
    }
    private int dp(int v) { return (int)(v * getResources().getDisplayMetrics().density + 0.5f); }
    @Override protected void onSaveInstanceState(Bundle out) { if (webView != null) webView.saveState(out); super.onSaveInstanceState(out); }
    @Override public void onBackPressed() {
        if (fullscreenView != null) { hideFullscreen(); return; }
        if (webView != null && webView.canGoBack()) webView.goBack(); else super.onBackPressed();
    }
    @Override protected void onDestroy() {
        if (fileCallback != null) fileCallback.onReceiveValue(null);
        if (pendingWebPermissionRequest != null) { pendingWebPermissionRequest.deny(); pendingWebPermissionRequest = null; }
        if (webView != null) { webView.stopLoading(); webView.destroy(); }
        super.onDestroy();
    }
}