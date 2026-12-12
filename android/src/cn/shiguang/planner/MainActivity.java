package cn.shiguang.planner;

import android.Manifest;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.widget.FrameLayout;
import android.window.OnBackInvokedDispatcher;

public final class MainActivity extends Activity {
    private static final int NOTIFICATIONS = 33;
    private WebView page;

    @Override protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        Reminders.createChannel(this);
        Reminders.restore(this);
        FrameLayout frame = new FrameLayout(this);
        frame.setBackgroundColor(Color.WHITE);
        if (Build.VERSION.SDK_INT >= 30) installInsets(frame);
        page = new WebView(this);
        page.setBackgroundColor(Color.WHITE);
        WebSettings settings = page.getSettings();
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        page.setWebChromeClient(new WebChromeClient());
        page.setWebViewClient(new BundledAssets(getAssets()));
        page.addJavascriptInterface(new Bridge(), "ShiguangAndroid");
        frame.addView(page, ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT);
        setContentView(frame);
        if (Build.VERSION.SDK_INT >= 33) registerBackHandler();
        page.loadUrl(BundledAssets.HOME);
    }

    private void installInsets(FrameLayout frame) {
        getWindow().setDecorFitsSystemWindows(false);
        frame.setOnApplyWindowInsetsListener((view, windowInsets) -> {
            Insets insets = windowInsets.getInsets(WindowInsets.Type.systemBars()
                    | WindowInsets.Type.ime() | WindowInsets.Type.displayCutout());
            view.setPadding(insets.left, insets.top, insets.right, insets.bottom);
            return WindowInsets.CONSUMED;
        });
    }

    private void registerBackHandler() {
        getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::handleBack);
    }

    @SuppressWarnings("deprecation")
    @Override public void onBackPressed() { handleBack(); }

    private void handleBack() {
        if (page == null) return;
        page.evaluateJavascript("window.dispatchEvent(new Event('appback',{cancelable:true}))",
                result -> { if (!"false".equals(result)) moveTaskToBack(true); });
    }

    @Override protected void onPause() {
        page.onPause();
        super.onPause();
    }

    @Override protected void onResume() {
        super.onResume();
        page.onResume();
        signalPermissionChange();
    }

    @Override protected void onDestroy() {
        if (page != null) {
            ((ViewGroup) page.getParent()).removeView(page);
            page.removeJavascriptInterface("ShiguangAndroid");
            page.destroy();
            page = null;
        }
        super.onDestroy();
    }

    private void signalPermissionChange() {
        if (page != null) page.evaluateJavascript("window.dispatchEvent(new Event('notificationchange'))", null);
    }

    @Override public void onRequestPermissionsResult(int code, String[] permissions, int[] grants) {
        super.onRequestPermissionsResult(code, permissions, grants);
        if (code == NOTIFICATIONS) signalPermissionChange();
    }

    private void launchSettings(Intent intent) {
        try {
            startActivity(intent);
        } catch (ActivityNotFoundException | SecurityException unavailable) {
            try {
                startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS)
                    .setData(Uri.parse("package:" + getPackageName())));
            } catch (ActivityNotFoundException | SecurityException ignored) {
                signalPermissionChange();
            }
        }
    }

    public final class Bridge {
        @JavascriptInterface public boolean enabled() {
            return Reminders.enabled(MainActivity.this);
        }

        @JavascriptInterface public void requestPermission() {
            runOnUiThread(() -> {
                if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)
                        != PackageManager.PERMISSION_GRANTED) {
                    requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, NOTIFICATIONS);
                } else if (!enabled()) {
                    openSettings();
                } else {
                    signalPermissionChange();
                }
            });
        }

        @JavascriptInterface public void openSettings() {
            runOnUiThread(() -> launchSettings(new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS)
                .putExtra(Settings.EXTRA_APP_PACKAGE, getPackageName())));
        }

        @JavascriptInterface public boolean exactAllowed() {
            return Reminders.exactAllowed(MainActivity.this);
        }

        @JavascriptInterface public void requestExact() {
            runOnUiThread(() -> {
                if (Build.VERSION.SDK_INT >= 31 && !exactAllowed()) {
                    launchSettings(new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM)
                        .setData(Uri.parse("package:" + getPackageName())));
                } else {
                    signalPermissionChange();
                }
            });
        }

        @JavascriptInterface public void schedule(String id, long timestamp, String title, String body) {
            Reminders.schedule(MainActivity.this, id, timestamp, title, body);
        }

        @JavascriptInterface public void cancel(String id) {
            Reminders.cancel(MainActivity.this, id);
        }

        @JavascriptInterface public void notify(String id, String title, String body) {
            Reminders.post(MainActivity.this, id, title, body);
        }
    }
}
