package ai.leanchest.coach;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.widget.RemoteViews;

import org.json.JSONObject;

/** Home-screen widget: calories left, protein and today's workout. Tap to open, "+ Food" to log. */
public class CoachWidget extends AppWidgetProvider {
    @Override
    public void onUpdate(Context c, AppWidgetManager m, int[] ids) {
        for (int id : ids) m.updateAppWidget(id, views(c));
    }

    static void refresh(Context c) {
        AppWidgetManager m = AppWidgetManager.getInstance(c);
        int[] ids = m.getAppWidgetIds(new ComponentName(c, CoachWidget.class));
        for (int id : ids) m.updateAppWidget(id, views(c));
    }

    private static RemoteViews views(Context c) {
        JSONObject s = Plan.summary(c);
        int target = s.optInt("target", 1550);
        int eaten = s.optInt("eaten");
        int left = target - eaten;
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget);
        v.setTextViewText(R.id.w_day, s.optString("title", "Today"));
        v.setTextViewText(R.id.w_kcal, Math.abs(left) + (left < 0 ? " kcal over" : " kcal left"));
        v.setProgressBar(R.id.w_bar, 100, Math.max(0, Math.min(100, Math.round(eaten * 100f / Math.max(1, target)))), false);
        String sub = "R".equals(s.optString("day")) ? "Rest day · easy 30–45 min walk"
                : s.optInt("done") + " of " + s.optInt("total") + " exercises · ≈ " + s.optInt("burn") + " kcal workout";
        v.setTextViewText(R.id.w_sub, sub);
        v.setTextViewText(R.id.w_prot, "Protein " + s.optInt("protein") + " of " + s.optInt("protTarget", 145) + " g");
        v.setOnClickPendingIntent(R.id.w_root, open(c, "today", 1));
        v.setOnClickPendingIntent(R.id.w_add, open(c, "food", 2));
        return v;
    }

    private static PendingIntent open(Context c, String route, int code) {
        Intent i = new Intent(c, MainActivity.class).putExtra("route", route).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        return PendingIntent.getActivity(c, 200 + code, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }
}
