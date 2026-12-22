package ai.leanchest.coach;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.VibrationEffect;
import android.os.Vibrator;

import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Buttons on the lock-screen card and the home-screen widget (Set done, Skip). If the app is running
 * the action goes straight to it; otherwise it is kept and applied the next time the app opens.
 */
public class LiveReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context c, Intent i) {
        String a = i.getStringExtra("a");
        if (a == null || !a.matches("[a-z]{2,12}")) return;
        Vibrator v = c.getSystemService(Vibrator.class);
        if (v != null && v.hasVibrator()) v.vibrate(VibrationEffect.createOneShot(30, VibrationEffect.DEFAULT_AMPLITUDE));
        MainActivity m = MainActivity.live;
        if (m != null && m.deliver(a)) return;
        queue(c, a);
        if ("set".equals(a)) {
            Live.note(c, "Set logged. It's added to your workout when you next open the app.");
            CoachWidget.queued(c);
        } else if ("skip".equals(a)) {
            Live.note(c, "Exercise skipped. Saved when you next open the app.");
        }
    }

    static synchronized void queue(Context c, String a) {
        try {
            SharedPreferences p = Plan.prefs(c);
            JSONArray q = new JSONArray(p.getString("queue", "[]"));
            if (q.length() < 60) q.put(new JSONObject().put("a", a).put("t", System.currentTimeMillis()));
            p.edit().putString("queue", q.toString()).apply();
        } catch (Exception ignored) { }
    }

    static synchronized String take(Context c) {
        SharedPreferences p = Plan.prefs(c);
        String q = p.getString("queue", "[]");
        p.edit().remove("queue").apply();
        return q;
    }
}
