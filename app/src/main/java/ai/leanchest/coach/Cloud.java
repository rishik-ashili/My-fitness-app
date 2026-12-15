package ai.leanchest.coach;

import android.content.Context;
import android.util.Base64;

import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Iterator;
import java.util.Locale;

/**
 * Backs up the app's data to a private GitHub repository through the GitHub REST API.
 * Each changed file becomes a commit, so the repo keeps a dated history of everything.
 */
final class Cloud {
    private static final String API = "https://api.github.com/repos/";

    static final class Resp {
        final int code;
        final String body;
        Resp(int code, String body) { this.code = code; this.body = body; }
    }

    static JSONObject config(Context c) {
        JSONObject o = new JSONObject();
        try {
            o.put("repo", Plan.prefs(c).getString("cloud_repo", ""));
            o.put("branch", Plan.prefs(c).getString("cloud_branch", "main"));
            o.put("hasToken", Secrets.has(c, Secrets.GITHUB));
        } catch (Exception ignored) { }
        return o;
    }

    static boolean set(Context c, String repo, String branch, String token) {
        if (repo == null || !repo.matches("[A-Za-z0-9_.\\-]+/[A-Za-z0-9_.\\-]+")) return false;
        if (branch == null || !branch.matches("[A-Za-z0-9_./\\-]{1,60}")) branch = "main";
        Plan.prefs(c).edit().putString("cloud_repo", repo).putString("cloud_branch", branch).apply();
        if (token != null && token.trim().length() > 0) {
            if (token.trim().length() < 20) return false;
            try {
                Secrets.save(c, Secrets.GITHUB, token.trim());
            } catch (Exception e) {
                return false;
            }
        }
        return true;
    }

    static void clear(Context c) {
        Plan.prefs(c).edit().remove("cloud_repo").remove("cloud_branch").apply();
        Secrets.clear(c, Secrets.GITHUB);
    }

    /** Checks that the token can open the repo. */
    static Resp test(Context c) {
        String repo = Plan.prefs(c).getString("cloud_repo", "");
        String token = Secrets.load(c, Secrets.GITHUB);
        if (repo.isEmpty() || token == null) return new Resp(400, "Add the repo and token first.");
        Resp r = http("GET", API + repo, null, token, false);
        if (r.code != 200) return new Resp(r.code, message(r));
        try {
            JSONObject j = new JSONObject(r.body);
            return new Resp(200, (j.optBoolean("private") ? "Connected to private repo " : "Connected, but this repo is PUBLIC: ") + j.optString("full_name"));
        } catch (Exception e) {
            return new Resp(200, "Connected");
        }
    }

    /** payload: {"message": "...", "files": {"path": "text content", ...}}. Unchanged files are skipped. */
    static Resp backup(Context c, String payload) {
        String repo = Plan.prefs(c).getString("cloud_repo", "");
        String branch = Plan.prefs(c).getString("cloud_branch", "main");
        String token = Secrets.load(c, Secrets.GITHUB);
        if (repo.isEmpty() || token == null) return new Resp(400, "Cloud backup is not set up.");
        int written = 0, same = 0;
        try {
            JSONObject p = new JSONObject(payload);
            String msg = p.optString("message", "Backup " + new SimpleDateFormat("yyyy-MM-dd HH:mm", Locale.US).format(new Date()));
            JSONObject files = p.getJSONObject("files");
            for (Iterator<String> it = files.keys(); it.hasNext(); ) {
                String path = it.next();
                String content = files.getString(path);
                String url = API + repo + "/contents/" + encodePath(path);
                Resp g = http("GET", url + "?ref=" + URLEncoder.encode(branch, "UTF-8"), null, token, false);
                String sha = null;
                if (g.code == 200) {
                    JSONObject cur = new JSONObject(g.body);
                    sha = cur.optString("sha", null);
                    String old = new String(Base64.decode(cur.optString("content", ""), Base64.DEFAULT), StandardCharsets.UTF_8);
                    if (old.equals(content)) { same++; continue; }
                } else if (g.code != 404) {
                    return new Resp(g.code, message(g));
                }
                JSONObject b = new JSONObject();
                b.put("message", msg + " · " + path);
                b.put("content", Base64.encodeToString(content.getBytes(StandardCharsets.UTF_8), Base64.NO_WRAP));
                b.put("branch", branch);
                if (sha != null) b.put("sha", sha);
                Resp put = http("PUT", url, b.toString(), token, false);
                if (put.code == 404 || put.code == 422) {
                    // An empty repo has no branch yet: the first file creates the default one.
                    b.remove("branch");
                    put = http("PUT", url, b.toString(), token, false);
                }
                if (put.code != 200 && put.code != 201) return new Resp(put.code, message(put));
                written++;
            }
        } catch (Exception e) {
            return new Resp(0, "Backup failed: " + e.getMessage());
        }
        return new Resp(200, "{\"written\":" + written + ",\"unchanged\":" + same + "}");
    }

    /** Returns the text of one file from the repo. */
    static Resp restore(Context c, String path) {
        String repo = Plan.prefs(c).getString("cloud_repo", "");
        String branch = Plan.prefs(c).getString("cloud_branch", "main");
        String token = Secrets.load(c, Secrets.GITHUB);
        if (repo.isEmpty() || token == null) return new Resp(400, "Cloud backup is not set up.");
        try {
            Resp r = http("GET", API + repo + "/contents/" + encodePath(path) + "?ref=" + URLEncoder.encode(branch, "UTF-8"), null, token, true);
            return r.code == 200 ? r : new Resp(r.code, message(r));
        } catch (Exception e) {
            return new Resp(0, e.getMessage());
        }
    }

    private static String encodePath(String path) throws Exception {
        StringBuilder b = new StringBuilder();
        for (String seg : path.split("/")) {
            if (seg.isEmpty() || seg.equals("..")) continue;
            if (b.length() > 0) b.append('/');
            b.append(URLEncoder.encode(seg, "UTF-8").replace("+", "%20"));
        }
        return b.toString();
    }

    private static String message(Resp r) {
        try {
            String m = new JSONObject(r.body).optString("message", "");
            if (r.code == 401) return "GitHub rejected the token (401). Make a new token.";
            if (r.code == 403) return "The token can't write to this repo (403). Give it Contents: Read and write.";
            if (r.code == 404) return "Repo not found (404). Check owner/name, and that the token includes this repo.";
            return "GitHub " + r.code + (m.isEmpty() ? "" : ": " + m);
        } catch (Exception e) {
            return "GitHub " + r.code;
        }
    }

    static Resp http(String method, String url, String body, String token, boolean raw) {
        try {
            HttpURLConnection h = (HttpURLConnection) new URL(url).openConnection();
            h.setRequestMethod(method);
            h.setConnectTimeout(20000);
            h.setReadTimeout(60000);
            h.setRequestProperty("Authorization", "Bearer " + token);
            h.setRequestProperty("Accept", raw ? "application/vnd.github.raw+json" : "application/vnd.github+json");
            h.setRequestProperty("X-GitHub-Api-Version", "2022-11-28");
            h.setRequestProperty("User-Agent", "LeanChestCoach-Android");
            if (body != null) {
                h.setDoOutput(true);
                h.setRequestProperty("Content-Type", "application/json; charset=utf-8");
                try (OutputStream out = h.getOutputStream()) {
                    out.write(body.getBytes(StandardCharsets.UTF_8));
                }
            }
            int code = h.getResponseCode();
            InputStream in = code >= 400 ? h.getErrorStream() : h.getInputStream();
            String text = "";
            if (in != null) {
                ByteArrayOutputStream b = new ByteArrayOutputStream();
                byte[] buf = new byte[8192];
                int n;
                while ((n = in.read(buf)) > 0) b.write(buf, 0, n);
                text = b.toString("UTF-8");
            }
            h.disconnect();
            return new Resp(code, text);
        } catch (Exception e) {
            return new Resp(0, "{\"message\":" + JSONObject.quote("No connection: " + e.getMessage()) + "}");
        }
    }

    private Cloud() { }
}
