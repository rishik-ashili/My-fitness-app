package ai.leanchest.coach;

import android.Manifest;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.graphics.drawable.Icon;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;

import org.json.JSONObject;

/**
 * The live workout card: the current exercise, set and rest countdown, shown in the notification
 * shade and on the lock screen while a session is under way, with Set done, Skip and Voice buttons.
 */
final class Live {
    static final String CH = "workout";
    static final int ID = 4300;
    private static final Handler H = new Handler(Looper.getMainLooper());
    private static Runnable restOver;
    private static String last;

    static void show(Context c, String json) {
        last = json;
        try {
            post(c.getApplicationContext(), new JSONObject(json));
        } catch (Exception ignored) { }
    }

    static void hide(Context c) {
        last = null;
        if (restOver != null) H.removeCallbacks(restOver);
        c.getSystemService(NotificationManager.class).cancel(ID);
    }

    /** Updates the card's text after a lock-screen action while the app itself is closed. */
    static void note(Context c, String text) {
        try {
            JSONObject o = last != null ? new JSONObject(last) : new JSONObject().put("title", "Workout");
            o.put("text", text).put("restEnd", 0);
            last = o.toString();
            post(c.getApplicationContext(), o);
        } catch (Exception ignored) { }
    }

    private static void post(final Context c, JSONObject s) {
        if (Build.VERSION.SDK_INT >= 33 && c.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) return;
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        NotificationChannel ch = new NotificationChannel(CH, "Workout in progress", NotificationManager.IMPORTANCE_LOW);
        ch.setDescription("Current exercise, sets and rest countdown, also on the lock screen");
        ch.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
        ch.setShowBadge(false);
        nm.createNotificationChannel(ch);

        long restEnd = s.optLong("restEnd"), now = System.currentTimeMillis();
        boolean resting = restEnd > now + 1000;
        int done = s.optInt("done"), total = s.optInt("total");
        int col = 0xFFD93A24;
        try { col = Color.parseColor(s.optString("col", "#D93A24")); } catch (Exception ignored) { }
        String text = resting ? s.optString("next", s.optString("text")) : s.optString("text");
        Notification.Builder b = new Notification.Builder(c, CH)
                .setSmallIcon(R.drawable.ic_notify)
                .setColor(col)
                .setContentTitle(resting ? "Resting" : s.optString("title", "Workout"))
                .setContentText(text)
                .setSubText(total > 0 ? done + " of " + total + " exercises" : null)
                .setStyle(new Notification.BigTextStyle().bigText(text))
                .setOngoing(true)
                .setOnlyAlertOnce(true)
                .setVisibility(Notification.VISIBILITY_PUBLIC)
                .setCategory(Notification.CATEGORY_PROGRESS)
                .setContentIntent(open(c, "workout", 1))
                .addAction(action(c, "set", "✓ Set done", 2))
                .addAction(action(c, "skip", "Skip", 3))
                .addAction(new Notification.Action.Builder((Icon) null, "Voice", open(c, "voice", 4)).build());
        if (total > 0) b.setProgress(total, done, false);
        if (resting) {
            b.setWhen(restEnd).setShowWhen(true).setUsesChronometer(true).setChronometerCountDown(true);
        } else {
            b.setShowWhen(false);
        }
        nm.notify(ID, b.build());

        if (restOver != null) H.removeCallbacks(restOver);
        restOver = null;
        if (resting) {
            restOver = () -> {
                try {
                    if (last == null) return;
                    JSONObject o = new JSONObject(last);
                    o.put("restEnd", 0);
                    post(c, o);
                } catch (Exception ignored) { }
            };
            H.postDelayed(restOver, restEnd - now);
        }
    }

    private static Notification.Action action(Context c, String a, String label, int code) {
        Intent i = new Intent(c, LiveReceiver.class).putExtra("a", a);
        PendingIntent pi = PendingIntent.getBroadcast(c, ID + code, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        return new Notification.Action.Builder((Icon) null, label, pi).build();
    }

    static PendingIntent open(Context c, String route, int code) {
        Intent i = new Intent(c, MainActivity.class).putExtra("route", route).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        return PendingIntent.getActivity(c, ID + 10 + code, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }
}
