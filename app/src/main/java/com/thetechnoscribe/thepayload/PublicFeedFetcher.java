package com.thetechnoscribe.thepayload;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.concurrent.TimeUnit;
import okhttp3.OkHttpClient;
import okhttp3.Request;
import okhttp3.Response;

final class PublicFeedFetcher {
    private static final OkHttpClient CLIENT = new OkHttpClient.Builder()
            .followRedirects(false).followSslRedirects(false)
            .callTimeout(12, TimeUnit.SECONDS).build();

    private static String head;
    private static long checkedAt = -60000;
    private static long retryAt;
    private static synchronized String resolveHead() throws IOException {
        long now = android.os.SystemClock.elapsedRealtime();
        if (now < retryAt) throw new IOException("GitHub lookup temporarily throttled");
        if (head != null && now - checkedAt < 60000) return head;
        Request request = new Request.Builder()
                .url("https://api.github.com/repos/gedalyahreback/thepayloadapp/commits/main")
                .header("Accept", "application/vnd.github+json")
                .header("Cache-Control", "no-cache, no-store, max-age=0")
                .header("User-Agent", "ThePayload-Android").build();
        try (Response response = CLIENT.newCall(request).execute()) {
            if (!response.isSuccessful() || response.body() == null) {
                long delay = 60000;
                if (response.code() == 403 || response.code() == 429) {
                    delay = 3600000;
                    try {
                        String retry = response.header("Retry-After");
                        String reset = response.header("X-RateLimit-Reset");
                        if (retry != null) delay = Long.parseLong(retry) * 1000;
                        else if (reset != null && "0".equals(response.header("X-RateLimit-Remaining")))
                            delay = Long.parseLong(reset) * 1000 - System.currentTimeMillis();
                    } catch (NumberFormatException ignored) {}
                }
                retryAt = android.os.SystemClock.elapsedRealtime() + Math.max(60000, Math.min(delay, 3600000));
                throw new IOException("GitHub head HTTP " + response.code());
            }
            try {
                String sha = new org.json.JSONObject(response.body().string()).getString("sha");
                if (!sha.matches("[a-f0-9]{40}")) throw new IOException("Invalid commit SHA");
                if (BuildConfig.DEBUG) android.util.Log.i("PayloadSync", "resolved head=" + sha);
                head = sha;
                checkedAt = android.os.SystemClock.elapsedRealtime();
                return sha;
            } catch (org.json.JSONException e) {
                throw new IOException("Invalid head response", e);
            }
        }
    }

    static byte[] fetch(String feed) throws IOException {
        final int limit;
        if ("directory".equals(feed)) limit = 12000000;
        else if ("markets".equals(feed)) limit = 1000000;
        else throw new IOException("Unknown feed");
        Request request = new Request.Builder()
                .url("https://raw.githubusercontent.com/gedalyahreback/thepayloadapp/" + resolveHead() + "/" + feed + ".json")
                .header("Cache-Control", "no-cache, no-store, max-age=0")
                .header("Accept", "application/json").build();
        if (BuildConfig.DEBUG) android.util.Log.i("PayloadSync", "native request " + request.url());
        try (Response response = CLIENT.newCall(request).execute()) {
            if (BuildConfig.DEBUG) android.util.Log.i("PayloadSync", "native response " + feed + " HTTP " + response.code()
                    + " age=" + response.header("Age") + " cache=" + response.header("X-Cache")
                    + " etag=" + response.header("ETag"));
            if (!response.isSuccessful() || response.body() == null)
                throw new IOException("HTTP " + response.code());
            if (response.body().contentLength() > limit) throw new IOException("Feed too large");
            try (InputStream in = response.body().byteStream(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
                byte[] buffer = new byte[8192];
                int n;
                while ((n = in.read(buffer)) != -1) {
                    if (out.size() + n > limit) throw new IOException("Feed too large");
                    out.write(buffer, 0, n);
                }
                byte[] bytes = out.toByteArray();
                if (BuildConfig.DEBUG) try {
                    int revision = new org.json.JSONObject(new String(bytes, java.nio.charset.StandardCharsets.UTF_8)).optInt("revision", -1);
                    if (BuildConfig.DEBUG) android.util.Log.i("PayloadSync", "native received " + feed + " revision=" + revision + " bytes=" + bytes.length);
                } catch (org.json.JSONException e) {
                    if (BuildConfig.DEBUG) android.util.Log.w("PayloadSync", "native invalid JSON " + feed);
                }
                return bytes;
            }
        }
    }
}
