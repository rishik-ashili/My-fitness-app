package ai.leanchest.coach;

import android.Manifest;
import android.app.Notification;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Build;

import org.json.JSONObject;

/** Posts the daily reminder that an alarm asked for. */
public class ReminderReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context c, Intent intent) {
        String type = intent.getStringExtra("type");
        if (type == null) return;
        JSONObject s = Plan.summary(c);
        String day = s.optString("day", "R");
        String title;
        String text;
        String route;
        switch (type) {
            case "workout":
                if ("R".equals(day)) return; // no workout nudge on the rest day
                int left = s.optInt("total") - s.optInt("done");
                if (left <= 0) return;        // already trained today
                title = s.optString("title", "Workout today");
                text = left + " exercises to go · about " + s.optInt("burn") + " kcal. Warm up first.";
                route = "today";
                break;
            case "weigh":
                title = "Weigh-in";
                text = "Step on the scale before breakfast, after the toilet, and log it.";
                route = "progress";
                break;
            default:
                int kcalLeft = s.optInt("target", 1550) - s.optInt("eaten");
                int protLeft = s.optInt("protTarget", 145) - s.optInt("protein");
                title = "Log today's food";
                text = kcalLeft + " kcal left · " + Math.max(0, protLeft) + " g protein still to get.";
                route = "food";
        }
        notify(c, type.hashCode(), Reminders.CH_REMIND, title, text, route);
    }

    static void notify(Context c, int id, String channel, String title, String text, String route) {
        if (Build.VERSION.SDK_INT >= 33 && c.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) return;
        Reminders.channels(c);
        Intent open = new Intent(c, MainActivity.class).putExtra("route", route).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent pi = PendingIntent.getActivity(c, id, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        Notification n = new Notification.Builder(c, channel)
                .setSmallIcon(R.drawable.ic_notify)
                .setColor(0xFFD93A24)
                .setContentTitle(title)
                .setContentText(text)
                .setStyle(new Notification.BigTextStyle().bigText(text))
                .setContentIntent(pi)
                .setAutoCancel(true)
                .build();
        c.getSystemService(NotificationManager.class).notify(id, n);
    }
}
