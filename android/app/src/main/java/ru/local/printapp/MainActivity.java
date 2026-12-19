package ru.local.printapp;

import android.app.Activity;
import android.content.*;
import android.graphics.Insets;
import android.net.Uri;
import android.net.nsd.*;
import android.os.*;
import android.util.Base64;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsAnimation;
import android.webkit.*;
import java.io.*;
import java.net.*;
import java.util.*;
import org.json.JSONObject;
import android.view.WindowManager;
import android.widget.FrameLayout;

public class MainActivity extends Activity {
    WebView web;
    ValueCallback<Uri[]> file;
    NsdManager manager;
    NsdManager.DiscoveryListener scan;
    volatile Ipp job;
    volatile boolean stopped;
    byte[] pdf;
    SharedPreferences known;
    static final String ROOT = "https://appassets.androidplatform.net/";

    @Override
    public void onCreate(Bundle state) {
        super.onCreate(state);
        manager = getSystemService(NsdManager.class);
        known = getSharedPreferences("printers", MODE_PRIVATE);

        web = new WebView(this);
        web.setBackgroundColor(0xff101114);

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            getWindow().setDecorFitsSystemWindows(false);
        }

        web.setOnApplyWindowInsetsListener((view, insets) -> {
            applyWebInsets(view, insets);
            return insets;
        });

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            web.setWindowInsetsAnimationCallback(
                new WindowInsetsAnimation.Callback(
                    WindowInsetsAnimation.Callback.DISPATCH_MODE_CONTINUE_ON_SUBTREE
                ) {
                    @Override
                    public WindowInsets onProgress(
                        WindowInsets insets,
                        List<WindowInsetsAnimation> runningAnimations
                    ) {
                        applyWebInsets(web, insets);
                        return insets;
                    }
                }
            );
        }

                FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(0xff101114);
        root.addView(web, new FrameLayout.LayoutParams(
            FrameLayout.LayoutParams.MATCH_PARENT,
            FrameLayout.LayoutParams.MATCH_PARENT
        ));

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            getWindow().setDecorFitsSystemWindows(false);
        }
        getWindow().setStatusBarColor(0xff101114);
        getWindow().setNavigationBarColor(0xff101114);

        root.setOnApplyWindowInsetsListener((view, insets) -> {
            applyWebInsets(view, insets);
            return insets;
        });

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            root.setWindowInsetsAnimationCallback(
                new WindowInsetsAnimation.Callback(
                    WindowInsetsAnimation.Callback.DISPATCH_MODE_CONTINUE_ON_SUBTREE
                ) {
                    @Override
                    public WindowInsets onProgress(
                        WindowInsets insets,
                        List<WindowInsetsAnimation> runningAnimations
                    ) {
                        applyWebInsets(root, insets);
                        return insets;
                    }
                }
            );
        }

        setContentView(root);
        getWindow().setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE);

        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);

        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                return true;
            }

            @Override
            public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                String url = r.getUrl().toString();
                for (String name : new String[]{"index.html", "printer.svg", "iceland.jpg"}) {
                    if (url.equals(ROOT + name)) {
                        try {
                            String mime = name.endsWith("html")
                                ? "text/html"
                                : name.endsWith("jpg")
                                    ? "image/jpeg"
                                    : "image/svg+xml";
                            return new WebResourceResponse(mime, "UTF-8", getAssets().open(name));
                        } catch (IOException ignored) {
                        }
                    }
                }
                return new WebResourceResponse("text/plain", "UTF-8", null);
            }
        });

        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(
                WebView v,
                ValueCallback<Uri[]> callback,
                FileChooserParams params
            ) {
                if (file != null) file.onReceiveValue(null);
                file = callback;
                startActivityForResult(
                    new Intent(Intent.ACTION_OPEN_DOCUMENT)
                        .setType("*/*")
                        .addCategory(Intent.CATEGORY_OPENABLE),
                    1
                );
                return true;
            }
        });

        web.addJavascriptInterface(this, "Android");
        web.loadUrl(ROOT + "index.html");

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            View decor = getWindow().getDecorView();
            decor.post(decor::requestApplyInsets);
        }
    }

    private void applyWebInsets(View view, WindowInsets insets) {
        if (view == null || insets == null) return;
        int left, top, right, bottom, imeBottom = 0;

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            Insets bars = insets.getInsets(
                WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout()
            );
            Insets ime = insets.getInsets(WindowInsets.Type.ime());
            left = bars.left;
            top = bars.top;
            right = bars.right;
            imeBottom = ime.bottom;
            bottom = Math.max(bars.bottom, ime.bottom);
        } else {
            @SuppressWarnings("deprecation") int l = insets.getSystemWindowInsetLeft();
            @SuppressWarnings("deprecation") int t = insets.getSystemWindowInsetTop();
            @SuppressWarnings("deprecation") int r = insets.getSystemWindowInsetRight();
            @SuppressWarnings("deprecation") int b = insets.getSystemWindowInsetBottom();
            left = l;
            top = t;
            right = r;
            bottom = b;
        }

        view.setPadding(left, top, right, bottom);

        if (web != null) {
            float density = getResources().getDisplayMetrics().density;
            int kbCss = Math.round(imeBottom / density);
            int topCss = Math.round(top / density);
            String scrollJs = imeBottom > 0
                ? "var el=document.activeElement;if(el&&(el.tagName==='INPUT'||el.tagName==='TEXTAREA'||el.tagName==='SELECT'))el.scrollIntoView({block:'center'});"
                : "";
            String script =
                "document.documentElement.style.setProperty('--kb','" + kbCss + "px');"
                + "document.documentElement.style.setProperty('--sat','" + topCss + "px');"
                + scrollJs;
            web.post(() -> {
                if (!isDestroyed()) web.evaluateJavascript(script, null);
            });
        }
    }

    void js(String script) {
        runOnUiThread(() -> {
            if (!isDestroyed()) web.evaluateJavascript(script, null);
        });
    }

    void report(String text, boolean end) {
        js("window.onJob(" + JSONObject.quote(text) + "," + end + ")");
    }

    @Override
    protected void onActivityResult(int code, int result, Intent data) {
        super.onActivityResult(code, result, data);
        if (code == 1 && file != null) {
            file.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(result, data));
            file = null;
        }
        if (code == 2) {
            byte[] bytes = pdf;
            pdf = null;
            if (result != RESULT_OK || data == null || bytes == null) {
                report("Сохранение отменено", true);
                return;
            }
            new Thread(() -> {
                try (OutputStream stream = getContentResolver().openOutputStream(data.getData())) {
                    stream.write(bytes);
                } catch (Exception e) {
                    report("Ошибка сохранения", true);
                    return;
                }
                report("Запись PDF завершена", true);
            }).start();
        }
    }

    @JavascriptInterface
    public void send(String params, String base64) {
        job = null;
        stopped = false;
        new Thread(() -> {
            try {
                JSONObject cfg = new JSONObject(params);
                byte[] bytes = Base64.decode(base64, Base64.DEFAULT);
                String url = cfg.getString("url");
                if (stopped) {
                    report("Отправка остановлена", true);
                    return;
                }
                if (url.isEmpty()) {
                    pdf = bytes;
                    runOnUiThread(() -> startActivityForResult(
                        new Intent(Intent.ACTION_CREATE_DOCUMENT)
                            .setType("application/pdf")
                            .addCategory(Intent.CATEGORY_OPENABLE)
                            .putExtra(Intent.EXTRA_TITLE, cfg.optString("name")),
                        2
                    ));
                    return;
                }
                if (!known.contains(url)) throw new IOException();
                Ipp task = new Ipp(url, cfg, this::report);
                job = task;
                if (stopped) {
                    report("Отправка остановлена", true);
                    return;
                }
                task.print(bytes);
            } catch (Exception e) {
                report("Не удалось отправить документ. Повторите поиск принтера.", true);
            }
        }).start();
    }

    @JavascriptInterface
    public void stop() {
        stopped = true;
        Ipp task = job;
        if (task != null) task.stop();
    }

    void stopScan() {
        if (scan != null) {
            try {
                manager.stopServiceDiscovery(scan);
            } catch (Exception ignored) {
            }
            scan = null;
        }
    }

    @JavascriptInterface
    public void search() {
        runOnUiThread(() -> {
            stopScan();
            Handler main = new Handler(Looper.getMainLooper());
            scan = new NsdManager.DiscoveryListener() {
                final Queue<NsdServiceInfo> queue = new ArrayDeque<>();
                boolean resolving;

                public void onDiscoveryStarted(String t) {}
                public void onDiscoveryStopped(String t) {}
                public void onStartDiscoveryFailed(String t, int e) {}
                public void onStopDiscoveryFailed(String t, int e) {}
                public void onServiceLost(NsdServiceInfo i) {}

                public void onServiceFound(NsdServiceInfo i) {
                    main.post(() -> {
                        queue.add(i);
                        if (!resolving) next();
                    });
                }

                void next() {
                    resolving = false;
                    if (queue.isEmpty() || scan != this) return;
                    resolving = true;
                    manager.resolveService(queue.remove(), new NsdManager.ResolveListener() {
                        public void onResolveFailed(NsdServiceInfo i, int e) {
                            main.post(() -> next());
                        }

                        public void onServiceResolved(NsdServiceInfo i) {
                            try {
                                InetAddress a = i.getHost();
                                if (!(a.isSiteLocalAddress() || a.isLinkLocalAddress())) return;
                                byte[] rp = i.getAttributes().get("rp");
                                String path = rp == null ? "ipp/print" : new String(rp, "UTF-8");
                                String url = new URI(
                                    "http",
                                    null,
                                    a.getHostAddress(),
                                    i.getPort(),
                                    "/" + path.replaceFirst("^/+", ""),
                                    null,
                                    null
                                ).toASCIIString();
                                known.edit().putBoolean(url, true).apply();
                                js("window.onPrinter(" + JSONObject.quote(i.getServiceName()) + "," + JSONObject.quote(url) + ")");
                            } catch (Exception ignored) {
                            } finally {
                                main.post(() -> next());
                            }
                        }
                    });
                }
            };
            manager.discoverServices("_ipp._tcp.", NsdManager.PROTOCOL_DNS_SD, scan);
            NsdManager.DiscoveryListener session = scan;
            main.postDelayed(() -> {
                if (session == scan) stopScan();
            }, 10000);
        });
    }

    @Override
    public void onBackPressed() {
        web.evaluateJavascript(
            "(function(){if(document.querySelector('.shade,.full')){window.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}));return true}return false})()",
            v -> {
                if (!"true".equals(v)) finish();
            }
        );
    }

    @Override
    protected void onDestroy() {
        stopScan();
        web.destroy();
        super.onDestroy();
    }
}
