package io.github.gkthf615.mealplanner;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;

import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.Locale;

/** 앱 안에 든 웹 화면(assets/www)을 보여 주는 단 하나의 화면. */
public class MainActivity extends Activity {
    // 안드로이드가 앱 안의 파일용으로 비워 둔 주소. 실제 인터넷에는 연결되지 않는다.
    private static final String HOST = "appassets.androidplatform.net";
    private static final String HOME = "https://" + HOST + "/index.html";
    private static final int PICK_FILE = 1;
    private static final int SAVE_FILE = 2;
    private static final int ASK_NOTICE = 3;

    private FrameLayout root;
    private WebView web;
    private ValueCallback<Uri[]> picking;
    private String saving;
    private int insetTop, insetBottom;

    @SuppressLint({"SetJavaScriptEnabled"})
    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        root = new FrameLayout(this);
        web = new WebView(this);
        web.setBackgroundColor(getColor(R.color.page));
        root.addView(web, new FrameLayout.LayoutParams(-1, -1));
        setContentView(root);
        drawBehindBars();

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.addJavascriptInterface(new Bridge(), "NativeApp");
        web.setWebViewClient(new Pages());
        web.setWebChromeClient(new Files());
        if (state == null || web.restoreState(state) == null) {
            web.loadUrl(getIntent().getBooleanExtra(Notice.OPEN_MENU, false) ? HOME + "#recipe" : HOME);
        }
        Notice.schedule(this);
    }

    /** 앱이 떠 있을 때 알림을 누르면 오늘의 추천으로 옮긴다. */
    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        if (intent.getBooleanExtra(Notice.OPEN_MENU, false)) call("openMenu");
    }

    /** 휴대폰 설정에서 알림을 켜거나 끄고 돌아왔을 때 화면에 바로 보이게 한다. */
    @Override
    protected void onResume() {
        super.onResume();
        Notice.schedule(this);
        call("noticeChanged");
    }

    @Override
    public void onRequestPermissionsResult(int code, String[] permissions, int[] results) {
        super.onRequestPermissionsResult(code, permissions, results);
        if (code == ASK_NOTICE) call("noticeChanged");
    }

    /** 웹 화면이 만들어 둔 함수를 부른다. 아직 다 열리지 않았으면 아무 일도 하지 않는다. */
    private void call(String name) {
        web.evaluateJavascript("window." + name + "&&window." + name + "()", null);
    }

    @Override
    protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        web.saveState(out);
    }

    /** 화면을 상태 표시줄과 내비게이션 막대 뒤까지 넓히고, 가려지는 높이를 웹 화면에 알려 준다. */
    private void drawBehindBars() {
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
        } else {
            root.setSystemUiVisibility(View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                    | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
        }
        if (Build.VERSION.SDK_INT >= 29) getWindow().setNavigationBarContrastEnforced(false);
        root.setOnApplyWindowInsetsListener((v, in) -> {
            int left, right, keyboard;
            if (Build.VERSION.SDK_INT >= 30) {
                Insets bars = in.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
                keyboard = in.getInsets(WindowInsets.Type.ime()).bottom;
                left = bars.left;
                right = bars.right;
                insetTop = bars.top;
                insetBottom = bars.bottom;
            } else {
                left = in.getSystemWindowInsetLeft();
                right = in.getSystemWindowInsetRight();
                insetTop = in.getSystemWindowInsetTop();
                insetBottom = in.getStableInsetBottom();
                int bottom = in.getSystemWindowInsetBottom();
                keyboard = bottom > insetBottom ? bottom : 0;
            }
            if (keyboard > 0) insetBottom = 0;
            v.setPadding(left, 0, right, keyboard);
            tellInsets();
            return Build.VERSION.SDK_INT >= 30 ? WindowInsets.CONSUMED : in.consumeSystemWindowInsets();
        });
    }

    private void tellInsets() {
        float d = getResources().getDisplayMetrics().density;
        web.evaluateJavascript(String.format(Locale.ROOT,
                "(function(s){s.setProperty('--sat','%.1fpx');s.setProperty('--sab','%.1fpx')})(document.documentElement.style)",
                insetTop / d, insetBottom / d), null);
    }

    /** 뒤로 가기: 열린 대화상자, 이전 화면, 앱 나가기 순서. */
    @SuppressWarnings("deprecation")
    @Override
    public void onBackPressed() {
        web.evaluateJavascript(
                "(function(){var d=document.querySelector('dialog[open]');if(d)d.close();return !!d})()",
                closed -> {
                    if ("true".equals(closed)) return;
                    if (web.canGoBack()) web.goBack();
                    else finish();
                });
    }

    private void open(Intent intent, int code) {
        try {
            startActivityForResult(intent, code);
        } catch (ActivityNotFoundException e) {
            onActivityResult(code, RESULT_CANCELED, null);
            toast(R.string.no_app);
        }
    }

    private void toast(int text) {
        Toast.makeText(this, text, Toast.LENGTH_SHORT).show();
    }

    @Override
    protected void onActivityResult(int code, int result, Intent data) {
        super.onActivityResult(code, result, data);
        if (code == PICK_FILE && picking != null) {
            picking.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(result, data));
            picking = null;
        }
        if (code == SAVE_FILE) {
            String text = saving;
            saving = null;
            if (result != RESULT_OK || data == null || data.getData() == null || text == null) return;
            try (OutputStream out = getContentResolver().openOutputStream(data.getData(), "wt")) {
                out.write(text.getBytes(StandardCharsets.UTF_8));
                toast(R.string.saved);
            } catch (IOException | RuntimeException e) {
                toast(R.string.save_failed);
            }
        }
    }

    /** 웹 화면에서 부르는 기능: 파일로 저장하기, 테마 알려 주기, 메뉴 알림. */
    private class Bridge {
        @JavascriptInterface
        public void save(String name, String text) {
            runOnUiThread(() -> {
                saving = text;
                open(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                        .setType("application/json").putExtra(Intent.EXTRA_TITLE, name), SAVE_FILE);
            });
        }

        @JavascriptInterface
        public String notice() {
            return Notice.state(MainActivity.this);
        }

        @JavascriptInterface
        public void plan(String json) {
            Notice.plan(MainActivity.this, json);
        }

        @JavascriptInterface
        public void testNotice() {
            Notice.show(MainActivity.this);
        }

        @JavascriptInterface
        public void setNotice(boolean on, String time) {
            runOnUiThread(() -> {
                Notice.set(MainActivity.this, on, time);
                if (on && Build.VERSION.SDK_INT >= 33 && !Notice.allowed(MainActivity.this)) {
                    requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, ASK_NOTICE);
                }
                call("noticeChanged");
            });
        }

        /** 휴대폰 설정 열기: app은 알림 허용, exact는 정각 알림 허용. */
        @JavascriptInterface
        public void openNotice(String what) {
            runOnUiThread(() -> {
                Intent to = "exact".equals(what) && Build.VERSION.SDK_INT >= 31
                        ? new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, Uri.parse("package:" + getPackageName()))
                        : new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, getPackageName());
                try {
                    startActivity(to);
                } catch (ActivityNotFoundException e) {
                    toast(R.string.no_app);
                }
            });
        }

        @JavascriptInterface
        public void theme(boolean dark) {
            runOnUiThread(() -> {
                tellInsets(); // 화면이 막 열렸을 때도 여기를 거치므로 가려지는 높이를 다시 알려 준다
                web.setBackgroundColor(dark ? 0xFF0A150D : 0xFFEEF8EB);
                if (Build.VERSION.SDK_INT >= 30) {
                    int light = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS
                            | WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
                    WindowInsetsController c = getWindow().getInsetsController();
                    if (c != null) c.setSystemBarsAppearance(dark ? 0 : light, light);
                } else {
                    int light = View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
                    int now = root.getSystemUiVisibility();
                    root.setSystemUiVisibility(dark ? now & ~light : now | light);
                }
            });
        }
    }

    /** 앱 안의 파일만 내주고, 바깥 링크는 브라우저로 넘긴다. */
    private class Pages extends WebViewClient {
        @Override
        public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
            Uri uri = request.getUrl();
            String path = uri.getPath();
            if (HOST.equals(uri.getHost()) && path != null && !path.contains("..")) {
                String type = path.endsWith(".html") ? "text/html" : path.endsWith(".css") ? "text/css" : "font/woff2";
                try {
                    InputStream in = getAssets().open("www" + path);
                    return new WebResourceResponse(type, type.startsWith("text") ? "utf-8" : null, in);
                } catch (IOException ignored) {
                    // 아래에서 404로 답한다
                }
            }
            return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", null, null);
        }

        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            Uri uri = request.getUrl();
            if (HOST.equals(uri.getHost())) return false;
            if ("https".equals(uri.getScheme()) || "http".equals(uri.getScheme())) {
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, uri));
                } catch (ActivityNotFoundException e) {
                    toast(R.string.no_app);
                }
            }
            return true;
        }

        @Override
        public void onPageFinished(WebView view, String url) {
            tellInsets();
        }
    }

    /** 영수증 사진이나 저장해 둔 데이터 파일 고르기. */
    private class Files extends WebChromeClient {
        @Override
        public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> done, FileChooserParams params) {
            if (picking != null) picking.onReceiveValue(null);
            picking = done;
            String[] types = params.getAcceptTypes();
            boolean image = types.length > 0 && types[0].startsWith("image");
            // json 파일은 저장한 앱에 따라 종류가 다르게 적혀 있어서 모두 보여 준다
            open(new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE)
                    .setType(image ? "image/*" : "*/*"), PICK_FILE);
            return true;
        }
    }
}
