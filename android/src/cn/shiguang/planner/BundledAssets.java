package cn.shiguang.planner;

import android.content.res.AssetManager;
import android.net.Uri;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.HashMap;
import java.util.Map;

final class BundledAssets extends WebViewClient {
    static final String HOME = "https://appassets.androidplatform.net/";
    private final AssetManager assets;
    BundledAssets(AssetManager assets) { this.assets = assets; }

    @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
        // The packaged planner is a single page. Never navigate the bridge to another document.
        return true;
    }

    private static String mimeType(String name) {
        if (name.endsWith(".html")) return "text/html";
        if (name.endsWith(".js")) return "text/javascript";
        if (name.endsWith(".css")) return "text/css";
        if (name.endsWith(".png")) return "image/png";
        if (name.endsWith(".svg")) return "image/svg+xml";
        if (name.endsWith(".webp")) return "image/webp";
        if (name.endsWith(".woff2")) return "font/woff2";
        if (name.endsWith(".webmanifest")) return "application/manifest+json";
        if (name.endsWith(".json")) return "application/json";
        if (name.endsWith(".mp3")) return "audio/mpeg";
        return null;
    }

    private static WebResourceResponse missing() {
        return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", null,
                new ByteArrayInputStream(new byte[0]));
    }

    @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
        Uri url = request.getUrl();
        String path = url.getPath();
        if (!url.toString().startsWith(HOME) || !"GET".equals(request.getMethod()) ||
                path == null || !path.startsWith("/") || path.contains("..") || path.contains("\\"))
            return missing();
        String name = path.equals("/") ? "index.html" : path.substring(1);
        String type = mimeType(name);
        if (type == null) return missing();
        try {
            Map<String, String> headers = new HashMap<>();
            headers.put("Content-Security-Policy", "default-src 'self'; script-src 'self'; "
                    + "style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; "
                    + "frame-src 'none'; object-src 'none'; base-uri 'none'; worker-src 'none'");
            headers.put("X-Content-Type-Options", "nosniff");
            headers.put("Cache-Control", "no-store");
            return new WebResourceResponse(type, type.startsWith("text/") ? "utf-8" : null,
                    200, "OK", headers, assets.open(name));
        } catch (IOException notFound) {
            return missing();
        }
    }
}
