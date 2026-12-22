package ai.leanchest.coach;

import android.Manifest;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.os.VibrationEffect;
import android.speech.tts.TextToSpeech;
import android.os.Vibrator;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;

import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** What the page can ask of the phone. Exposed to JavaScript as window.Native. */
final class Bridge {
    private static final String DEFAULT_MODEL = "gemini-3.8-flash";
    private final MainActivity act;
    private final WebView web;
    private final ExecutorService net = Executors.newFixedThreadPool(2);
    private final Handler main = new Handler(Looper.getMainLooper());
    private Runnable restDone;

    Bridge(MainActivity act, WebView web) {
        this.act = act;
        this.web = web;
    }

    // ---------- storage: one JSON file in the app's private folder ----------
    private File stateFile() {
        return new File(act.getFilesDir(), "state.json");
    }

    @JavascriptInterface
    public synchronized String load() {
        File f = stateFile();
        if (!f.exists()) return "";
        try (InputStream in = new FileInputStream(f)) {
            return read(in);
        } catch (Exception e) {
            return "";
        }
    }

    @JavascriptInterface
    public synchronized boolean save(String json) {
        File tmp = new File(act.getFilesDir(), "state.json.tmp");
        try (OutputStream out = new FileOutputStream(tmp)) {
            out.write(json.getBytes(StandardCharsets.UTF_8));
            out.flush();
        } catch (Exception e) {
            return false;
        }
        return tmp.renameTo(stateFile());
    }

    // ---------- Gemini key and model ----------
    @JavascriptInterface
    public boolean hasKey() {
        // A key restored from a Google backup can't be decrypted on a new phone, so check that it opens.
        return Secrets.has(act) && Secrets.load(act) != null;
    }

    @JavascriptInterface
    public boolean setKey(String key) {
        if (key == null || key.trim().length() < 20) return false;
        try {
            Secrets.save(act, key.trim());
            return true;
        } catch (Exception e) {
            return false;
        }
    }

    @JavascriptInterface
    public void clearKey() {
        Secrets.clear(act);
    }

    @JavascriptInterface
    public String getModel() {
        return Plan.prefs(act).getString("model", DEFAULT_MODEL);
    }

    @JavascriptInterface
    public String getQuickModel() {
        return Plan.prefs(act).getString("quick_model", "gemini-3.5-flash-lite");
    }

    @JavascriptInterface
    public void setQuickModel(String model) {
        if (model != null && model.matches("[a-z0-9.\\-]{3,60}")) Plan.prefs(act).edit().putString("quick_model", model).apply();
    }

    @JavascriptInterface
    public void setModel(String model) {
        if (model != null && model.matches("[a-z0-9.\\-]{3,60}")) Plan.prefs(act).edit().putString("model", model).apply();
    }

    /** Sends a generateContent request; the answer comes back through window.__gem(id, status, body). */
    @JavascriptInterface
    public void gemini(final String id, final String rawBody) {
        net.execute(() -> {
            // The page may name a model for this request (the cheaper "quick" model for small jobs).
            String model = getModel();
            String body = rawBody;
            try {
                JSONObject o = new JSONObject(rawBody);
                String m = o.optString("_model", "");
                if (m.matches("[a-z0-9.\\-]{3,60}")) model = m;
                o.remove("_model");
                body = o.toString();
            } catch (Exception ignored) { }
            int code;
            String text;
            String key = Secrets.load(act);
            if (key == null) {
                code = 401;
                text = "{\"error\":{\"message\":\"Add your Gemini API key in Settings.\"}}";
            } else {
                try {
                    URL u = new URL("https://generativelanguage.googleapis.com/v1beta/models/" + model + ":generateContent");
                    HttpURLConnection h = (HttpURLConnection) u.openConnection();
                    h.setRequestMethod("POST");
                    h.setConnectTimeout(20000);
                    h.setReadTimeout(120000);
                    h.setDoOutput(true);
                    h.setRequestProperty("Content-Type", "application/json; charset=utf-8");
                    h.setRequestProperty("x-goog-api-key", key);
                    try (OutputStream out = h.getOutputStream()) {
                        out.write(body.getBytes(StandardCharsets.UTF_8));
                    }
                    code = h.getResponseCode();
                    InputStream in = code >= 400 ? h.getErrorStream() : h.getInputStream();
                    text = in == null ? "" : read(in);
                    h.disconnect();
                } catch (Exception e) {
                    code = 0;
                    text = "{\"error\":{\"message\":" + JSONObject.quote("No connection: " + e.getMessage()) + "}}";
                }
            }
            final String js = "window.__gem(" + JSONObject.quote(id) + "," + code + "," + JSONObject.quote(text) + ")";
            main.post(() -> web.evaluateJavascript(js, null));
        });
    }

    /** Lists the models this key can call (GET models). The answer comes back through window.__gem(id, status, body). */
    @JavascriptInterface
    public void geminiModels(final String id) {
        net.execute(() -> {
            int code;
            String text;
            String key = Secrets.load(act);
            if (key == null) {
                code = 401;
                text = "{\"error\":{\"message\":\"Add your Gemini API key in Settings.\"}}";
            } else {
                try {
                    URL u = new URL("https://generativelanguage.googleapis.com/v1beta/models?pageSize=200");
                    HttpURLConnection h = (HttpURLConnection) u.openConnection();
                    h.setConnectTimeout(20000);
                    h.setReadTimeout(30000);
                    h.setRequestProperty("x-goog-api-key", key);
                    code = h.getResponseCode();
                    InputStream in = code >= 400 ? h.getErrorStream() : h.getInputStream();
                    text = in == null ? "" : read(in);
                    h.disconnect();
                } catch (Exception e) {
                    code = 0;
                    text = "{\"error\":{\"message\":" + JSONObject.quote("No connection: " + e.getMessage()) + "}}";
                }
            }
            final String js = "window.__gem(" + JSONObject.quote(id) + "," + code + "," + JSONObject.quote(text) + ")";
            main.post(() -> web.evaluateJavascript(js, null));
        });
    }

    /** Keeps the screen on while an exercise timer runs. */
    @JavascriptInterface
    public void keepAwake(final boolean on) {
        main.post(() -> {
            if (on) act.getWindow().addFlags(android.view.WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            else act.getWindow().clearFlags(android.view.WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        });
    }

    // ---------- cloud backup to a private GitHub repo ----------
    @JavascriptInterface
    public String cloudConfig() {
        return Cloud.config(act).toString();
    }

    @JavascriptInterface
    public boolean setCloud(String repo, String branch, String token) {
        return Cloud.set(act, repo == null ? null : repo.trim(), branch == null ? null : branch.trim(), token);
    }

    @JavascriptInterface
    public void clearCloud() {
        Cloud.clear(act);
    }

    /** op: "test", "backup" (payload = files JSON) or "restore" (payload = path). Answers via window.__cloud(id, status, text). */
    @JavascriptInterface
    public void cloud(final String id, final String op, final String payload) {
        net.execute(() -> {
            Cloud.Resp r;
            if ("backup".equals(op)) r = Cloud.backup(act, payload);
            else if ("restore".equals(op)) r = Cloud.restore(act, payload);
            else r = Cloud.test(act);
            final String js = "window.__cloud(" + JSONObject.quote(id) + "," + r.code + "," + JSONObject.quote(r.body == null ? "" : r.body) + ")";
            main.post(() -> web.evaluateJavascript(js, null));
        });
    }

    // ---------- reminders and notifications ----------
    @JavascriptInterface
    public String getReminders() {
        return Reminders.get(act);
    }

    @JavascriptInterface
    public void setReminders(String json) {
        try {
            new JSONObject(json);
        } catch (Exception e) {
            return;
        }
        Reminders.set(act, json);
        askNotifications();
    }

    @JavascriptInterface
    public String notificationState() {
        if (Build.VERSION.SDK_INT < 33) return "granted";
        return act.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED ? "granted" : "ask";
    }

    @JavascriptInterface
    public void askNotifications() {
        if (Build.VERSION.SDK_INT >= 33 && act.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            main.post(() -> act.requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, MainActivity.NOTIF_REQ));
        }
    }

    /** Rings when the rest between sets is over, also with the screen off. */
    @JavascriptInterface
    public void restTimer(int seconds) {
        restCue(seconds, "");
    }

    /** Rest timer that also says what comes next (through earphones too) when the rest is over. */
    @JavascriptInterface
    public void restCue(int seconds, final String say) {
        main.post(() -> {
            if (restDone != null) main.removeCallbacks(restDone);
            restDone = () -> {
                vibrate(400);
                ReminderReceiver.notify(act, 4242, Reminders.CH_TIMER, "Rest over", say == null || say.isEmpty() ? "Time for your next set." : say, "workout");
                if (say != null && !say.isEmpty()) speakNow(say);
            };
            main.postDelayed(restDone, Math.max(1, seconds) * 1000L);
        });
    }

    @JavascriptInterface
    public void cancelRest() {
        main.post(() -> {
            if (restDone != null) main.removeCallbacks(restDone);
            restDone = null;
        });
    }

    @JavascriptInterface
    public void vibrate(int ms) {
        Vibrator v = act.getSystemService(Vibrator.class);
        if (v != null && v.hasVibrator()) v.vibrate(VibrationEffect.createOneShot(Math.min(ms, 1500), VibrationEffect.DEFAULT_AMPLITUDE));
    }

    // ---------- voice: speech-to-text in, spoken cues out ----------
    private TextToSpeech tts;
    private boolean ttsReady;
    private String ttsPending;

    @JavascriptInterface
    public void listen(final String prompt) {
        main.post(() -> act.listen(prompt));
    }

    @JavascriptInterface
    public void speak(final String text) {
        main.post(() -> speakNow(text));
    }

    private void speakNow(String text) {
        if (text == null || text.isEmpty()) return;
        if (tts == null) {
            ttsPending = text;
            tts = new TextToSpeech(act, st -> {
                ttsReady = st == TextToSpeech.SUCCESS;
                if (!ttsReady) return;
                int r = tts.setLanguage(new Locale("en", "IN"));
                if (r < 0) tts.setLanguage(Locale.UK);
                if (ttsPending != null) tts.speak(ttsPending, TextToSpeech.QUEUE_FLUSH, null, "cue");
                ttsPending = null;
            });
            return;
        }
        if (ttsReady) tts.speak(text, TextToSpeech.QUEUE_FLUSH, null, "cue");
        else ttsPending = text;
    }

    // ---------- live workout card (notification shade and lock screen) ----------
    @JavascriptInterface
    public void live(final String json) {
        main.post(() -> Live.show(act, json));
    }

    @JavascriptInterface
    public void liveOff() {
        main.post(() -> Live.hide(act));
    }

    /** Actions tapped on the lock screen or widget while the app was closed. */
    @JavascriptInterface
    public String takeQueue() {
        return LiveReceiver.take(act);
    }

    // ---------- widget ----------
    @JavascriptInterface
    public void widget(String json) {
        try {
            new JSONObject(json);
        } catch (Exception e) {
            return;
        }
        Plan.prefs(act).edit().putString("summary", json).apply();
        CoachWidget.refresh(act);
    }

    // ---------- backup ----------
    @JavascriptInterface
    public void share(final String text, final String title) {
        main.post(() -> {
            Intent send = new Intent(Intent.ACTION_SEND).setType("text/plain")
                    .putExtra(Intent.EXTRA_SUBJECT, title)
                    .putExtra(Intent.EXTRA_TEXT, text);
            act.startActivity(Intent.createChooser(send, title));
        });
    }

    @JavascriptInterface
    public String version() {
        try {
            return act.getPackageManager().getPackageInfo(act.getPackageName(), 0).versionName;
        } catch (Exception e) {
            return "";
        }
    }

    void shutdown() {
        net.shutdown();
        cancelRest();
        if (tts != null) tts.shutdown();
    }

    private static String read(InputStream in) throws Exception {
        ByteArrayOutputStream b = new ByteArrayOutputStream();
        byte[] buf = new byte[8192];
        int n;
        while ((n = in.read(buf)) > 0) b.write(buf, 0, n);
        return b.toString("UTF-8");
    }
}
