package ai.leanchest.coach;

import android.app.AlarmManager;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;

import org.json.JSONObject;

import java.util.Calendar;

/** Daily reminders (workout, weigh-in, food log) on inexact daily alarms, so no special permission is needed. */
final class Reminders {
    static final String CH_REMIND = "reminders";
    static final String CH_TIMER = "timer";
    static final String[] TYPES = {"workout", "weigh", "food"};
    static final String DEFAULTS = "{\"workout\":{\"on\":true,\"time\":\"18:00\"},\"weigh\":{\"on\":true,\"time\":\"07:30\"},\"food\":{\"on\":true,\"time\":\"21:00\"}}";

    static String get(Context c) {
        return Plan.prefs(c).getString("reminders", DEFAULTS);
    }

    static void set(Context c, String json) {
        Plan.prefs(c).edit().putString("reminders", json).apply();
        schedule(c);
    }

    static void channels(Context c) {
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        NotificationChannel r = new NotificationChannel(CH_REMIND, "Daily reminders", NotificationManager.IMPORTANCE_DEFAULT);
        r.setDescription("Workout, weigh-in and food-log reminders");
        NotificationChannel t = new NotificationChannel(CH_TIMER, "Rest timer", NotificationManager.IMPORTANCE_HIGH);
        t.setDescription("Tells you when your rest between sets is over");
        t.enableVibration(true);
        t.setVibrationPattern(new long[]{0, 250, 120, 250});
        nm.createNotificationChannel(r);
        nm.createNotificationChannel(t);
    }

    static void schedule(Context c) {
        channels(c);
        AlarmManager am = c.getSystemService(AlarmManager.class);
        JSONObject all;
        try {
            all = new JSONObject(get(c));
        } catch (Exception e) {
            return;
        }
        for (int i = 0; i < TYPES.length; i++) {
            String type = TYPES[i];
            Intent in = new Intent(c, ReminderReceiver.class).setAction("ai.leanchest.coach.REMIND." + type).putExtra("type", type);
            PendingIntent pi = PendingIntent.getBroadcast(c, 100 + i, in, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
            am.cancel(pi);
            JSONObject o = all.optJSONObject(type);
            if (o == null || !o.optBoolean("on", false)) continue;
            String[] hm = o.optString("time", "18:00").split(":");
            Calendar at = Calendar.getInstance();
            at.set(Calendar.HOUR_OF_DAY, parse(hm[0], 18));
            at.set(Calendar.MINUTE, hm.length > 1 ? parse(hm[1], 0) : 0);
            at.set(Calendar.SECOND, 0);
            at.set(Calendar.MILLISECOND, 0);
            if (at.getTimeInMillis() <= System.currentTimeMillis()) at.add(Calendar.DAY_OF_YEAR, 1);
            am.setInexactRepeating(AlarmManager.RTC_WAKEUP, at.getTimeInMillis(), AlarmManager.INTERVAL_DAY, pi);
        }
    }

    private static int parse(String s, int d) {
        try {
            return Integer.parseInt(s.trim());
        } catch (Exception e) {
            return d;
        }
    }

    private Reminders() { }
}
