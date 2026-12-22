package ai.leanchest.coach;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.Typeface;
import android.os.Build;
import android.os.Bundle;
import android.text.SpannableStringBuilder;
import android.text.Spanned;
import android.text.style.ForegroundColorSpan;
import android.text.style.RelativeSizeSpan;
import android.text.style.StrikethroughSpan;
import android.text.style.StyleSpan;
import android.util.SizeF;
import android.view.View;
import android.widget.RemoteViews;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.HashMap;
import java.util.Locale;
import java.util.Map;

/**
 * Home-screen widget with three layouts picked by size:
 * small (calories and today's session), half page (macros, next exercise, week, actions)
 * and full page (also the exercise checklist, weight trend and the coach's note).
 */
public class CoachWidget extends AppWidgetProvider {
    private static final int SMALL = 0, MEDIUM = 1, LARGE = 2;
    private static final int SOFT = 0xFFA3ACB7, WHITE = 0xFFFFFFFF, CELL = 0xFF262A30, MISS = 0xFFFF8A7E;

    @Override
    public void onUpdate(Context c, AppWidgetManager m, int[] ids) {
        for (int id : ids) update(c, m, id);
    }

    @Override
    public void onAppWidgetOptionsChanged(Context c, AppWidgetManager m, int id, Bundle opts) {
        update(c, m, id);
    }

    static void refresh(Context c) {
        AppWidgetManager m = AppWidgetManager.getInstance(c);
        for (int id : m.getAppWidgetIds(new ComponentName(c, CoachWidget.class))) update(c, m, id);
    }

    private static void update(Context c, AppWidgetManager m, int id) {
        JSONObject s = Plan.summary(c);
        if (Build.VERSION.SDK_INT >= 31) {
            // The launcher picks the largest layout that fits, and switches as the person resizes.
            Map<SizeF, RemoteViews> map = new HashMap<>();
            map.put(new SizeF(110f, 100f), views(c, s, SMALL));
            map.put(new SizeF(250f, 230f), views(c, s, MEDIUM));
            map.put(new SizeF(250f, 400f), views(c, s, LARGE));
            m.updateAppWidget(id, new RemoteViews(map));
        } else {
            Bundle o = m.getAppWidgetOptions(id);
            int w = o.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 250);
            int h = o.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT, 180);
            int size = w < 250 || h < 230 ? SMALL : h < 400 ? MEDIUM : LARGE;
            m.updateAppWidget(id, views(c, s, size));
        }
    }

    private static int color(String hex, int fallback) {
        try { return Color.parseColor(hex); } catch (Exception e) { return fallback; }
    }

    private static int pct(int v, int t) {
        return Math.max(0, Math.min(100, Math.round(v * 100f / Math.max(1, t))));
    }

    private static RemoteViews views(Context c, JSONObject s, int size) {
        int layout = size == SMALL ? R.layout.widget : size == MEDIUM ? R.layout.widget_m : R.layout.widget_l;
        RemoteViews v = new RemoteViews(c.getPackageName(), layout);
        String day = s.optString("day", "A");
        boolean rest = "R".equals(day);
        int total = s.optInt("total"), done = s.optInt("done");
        boolean finished = s.optBoolean("finished") || (!rest && total > 0 && done >= total);

        // header: plate-coloured day badge and the session name
        v.setInt(R.id.w_badge_bg, "setColorFilter", color(s.optString("col"), 0xFFC42B22));
        v.setTextViewText(R.id.w_badge, rest ? "–" : day);
        v.setTextColor(R.id.w_badge, color(s.optString("on"), WHITE));
        v.setTextViewText(R.id.w_day, rest ? "Rest day" : s.optString("name", s.optString("title", "Today")));

        // calories
        int target = s.optInt("target", 1550), eaten = s.optInt("eaten"), left = target - eaten;
        v.setTextViewText(R.id.w_kcal, String.format(Locale.US, "%,d", Math.abs(left)) + (left < 0 ? " kcal over" : " kcal left"));
        v.setProgressBar(R.id.w_bar, 100, pct(eaten, target), false);
        int streak = s.optInt("streak"), bank = s.optInt("bank"), queued = s.optInt("queued");
        // the calorie bank (food over target and skipped exercise) beats the streak for this spot
        v.setTextViewText(R.id.w_streak, bank >= 60 ? bank + " kcal to make up" : streak >= 2 ? streak + "-day streak" : "");
        v.setTextColor(R.id.w_streak, bank >= 60 ? 0xFFFFB86B : 0xFFF4C842);
        v.setOnClickPendingIntent(R.id.w_mic, open(c, "voice", 6));
        boolean going = !rest && !finished && (done > 0 || s.optBoolean("started"));
        String nextSet = s.optString("nextSet");

        if (size == SMALL) {
            String sub = rest ? "Rest day: easy 30–45 min walk"
                    : finished ? "Workout done, about " + s.optInt("burned") + " kcal burned"
                    : done + " of " + total + " exercises, about " + s.optInt("burn") + " kcal";
            if (queued > 0) sub = "✓ " + queued + (queued == 1 ? " set" : " sets") + " logged, open to save";
            else if (going && !nextSet.isEmpty()) sub = nextSet;
            v.setTextViewText(R.id.w_sub, sub + "\nProtein " + s.optInt("protein") + " of " + s.optInt("protTarget", 145) + " g");
            v.setOnClickPendingIntent(R.id.w_root, open(c, "today", 1));
            v.setOnClickPendingIntent(R.id.w_add, open(c, "log-food", 2));
            return v;
        }

        v.setTextViewText(R.id.w_count, rest ? "Rest" : done + "/" + total);
        macro(v, R.id.w_p, R.id.w_p_bar, "Protein", s.optInt("protein"), s.optInt("protTarget", 145));
        macro(v, R.id.w_c, R.id.w_c_bar, "Carbs", s.optInt("carbs"), s.optInt("carbTarget", 130));
        macro(v, R.id.w_f, R.id.w_f_bar, "Fat", s.optInt("fat"), s.optInt("fatTarget", 50));

        // week strip, Monday first
        JSONArray st = s.optJSONArray("strip");
        int[] cells = {R.id.w_s0, R.id.w_s1, R.id.w_s2, R.id.w_s3, R.id.w_s4, R.id.w_s5, R.id.w_s6};
        int[] bgs = {R.id.w_s0bg, R.id.w_s1bg, R.id.w_s2bg, R.id.w_s3bg, R.id.w_s4bg, R.id.w_s5bg, R.id.w_s6bg};
        for (int i = 0; i < 7; i++) {
            JSONObject d = st != null ? st.optJSONObject(i) : null;
            String lbl = d != null ? d.optString("lbl") : "MTWTFSS".substring(i, i + 1);
            String l = d != null ? d.optString("day") : "";
            String state = d != null ? d.optString("st") : "next";
            int bg = CELL, fg = WHITE;
            String mark = "R".equals(l) ? "–" : l;
            if ("done".equals(state)) { bg = color(d.optString("col"), 0xFF1D7A3B); fg = "#F2B705".equalsIgnoreCase(d.optString("col")) || "#D9DEE4".equalsIgnoreCase(d.optString("col")) ? 0xFF16191D : WHITE; mark = "✓"; }
            else if ("today".equals(state)) { bg = WHITE; fg = 0xFF16191D; }
            else if ("missed".equals(state)) { fg = MISS; }
            else if ("rest".equals(state)) { fg = SOFT; }
            SpannableStringBuilder b = new SpannableStringBuilder(lbl + "\n" + mark);
            b.setSpan(new RelativeSizeSpan(0.85f), 0, lbl.length(), Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
            b.setSpan(new StyleSpan(Typeface.BOLD), lbl.length() + 1, b.length(), Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
            v.setTextViewText(cells[i], b);
            v.setTextColor(cells[i], fg);
            v.setInt(bgs[i], "setColorFilter", bg);
        }

        // the main action follows the state of today's session
        // while a session is under way the main button logs the next set without opening the app
        String go = rest ? "Log walk" : finished ? "Done ✓ Review" : going ? "✓ Set done" : "Start workout";
        v.setTextViewText(R.id.w_go, go);
        v.setOnClickPendingIntent(R.id.w_root, open(c, "today", 1));
        v.setOnClickPendingIntent(R.id.w_go, going ? broadcast(c, "set", 7) : open(c, "workout", 3));
        v.setOnClickPendingIntent(R.id.w_food, open(c, "log-food", 2));
        v.setOnClickPendingIntent(R.id.w_weigh, open(c, "log-weight", 4));

        JSONObject next = s.optJSONObject("next");
        if (size == MEDIUM) {
            if (rest) {
                v.setTextViewText(R.id.w_nextl, "Today");
                v.setTextViewText(R.id.w_next, "Easy walk, stretching, 8–10k steps");
            } else if (next != null && !finished) {
                v.setTextViewText(R.id.w_nextl, queued > 0 ? "✓ " + queued + (queued == 1 ? " set" : " sets") + " logged, open the app to save" : going && !nextSet.isEmpty() ? "Now · " + nextSet : done > 0 ? "Next up" : "First up");
                v.setTextViewText(R.id.w_next, next.optString("n") + "  ·  " + next.optString("d"));
            } else {
                v.setTextViewText(R.id.w_nextl, "Workout");
                v.setTextViewText(R.id.w_next, "Finished, about " + s.optInt("burned") + " kcal burned");
            }
            return v;
        }

        // LARGE: checklist, weight and the coach's note
        v.setOnClickPendingIntent(R.id.w_coach, open(c, "coach", 5));
        String shape = s.optString("mode");
        v.setTextViewText(R.id.w_listh, rest ? "Recovery" : queued > 0 ? "✓ " + queued + " logged from here, open to save" : going && !nextSet.isEmpty() ? "Now · " + nextSet : "Workout, about " + s.optInt("mins") + " min, " + s.optInt("burn") + " kcal" + (shape.isEmpty() ? "" : " · " + shape));
        JSONArray list = s.optJSONArray("list");
        int[] rows = {R.id.w_e0, R.id.w_e1, R.id.w_e2, R.id.w_e3, R.id.w_e4, R.id.w_e5, R.id.w_e6, R.id.w_e7};
        int n = list != null ? list.length() : 0;
        boolean nextMarked = false;
        for (int i = 0; i < rows.length; i++) {
            if (i >= n) { v.setViewVisibility(rows[i], View.GONE); continue; }
            v.setViewVisibility(rows[i], View.VISIBLE);
            JSONObject e = list.optJSONObject(i);
            if (i == rows.length - 1 && n > rows.length) {
                v.setTextViewText(rows[i], "+ " + (n - rows.length + 1) + " more");
                v.setTextColor(rows[i], SOFT);
                continue;
            }
            boolean ok = e.optBoolean("ok");
            String name = e.optString("n"), det = e.optString("d");
            String icon = ok ? "✓  " : (!nextMarked ? "▶  " : "○  ");
            SpannableStringBuilder b = new SpannableStringBuilder(icon + name + "  " + det);
            int ns = icon.length(), ne = ns + name.length();
            b.setSpan(new ForegroundColorSpan(SOFT), ne, b.length(), Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
            if (ok) {
                b.setSpan(new StrikethroughSpan(), ns, ne, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
                b.setSpan(new ForegroundColorSpan(SOFT), 0, ne, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
            } else if (!nextMarked) {
                b.setSpan(new StyleSpan(Typeface.BOLD), 0, ne, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
                nextMarked = true;
            }
            v.setTextViewText(rows[i], b);
            v.setTextColor(rows[i], WHITE);
        }

        JSONObject w = s.optJSONObject("weight");
        if (w != null) {
            v.setTextViewText(R.id.w_wt, fmt(w.optDouble("now")) + " kg");
            StringBuilder sub = new StringBuilder();
            if (w.has("week") && !w.isNull("week")) {
                double wk = w.optDouble("week");
                sub.append(wk <= 0 ? "▼ " : "▲ ").append(fmt(Math.abs(wk))).append(" kg this week\n");
            }
            double fromStart = w.optDouble("now") - w.optDouble("start", w.optDouble("now"));
            if (Math.abs(fromStart) >= 0.1) sub.append(fromStart < 0 ? "−" : "+").append(fmt(Math.abs(fromStart))).append(" kg since start\n");
            sub.append("About ").append(fmt(w.optDouble("fc"))).append(" kg by ").append(w.optString("by"));
            v.setTextViewText(R.id.w_wsub, sub.toString());
        } else {
            v.setTextViewText(R.id.w_wt, "–");
            v.setTextViewText(R.id.w_wsub, "Log a weigh-in to see your trend");
        }
        String tip = s.optString("tip");
        v.setTextViewText(R.id.w_tip, tip.isEmpty() ? "Open the app for today's note from your coach." : tip);
        return v;
    }

    private static String fmt(double d) {
        return String.format(Locale.US, "%.1f", d);
    }

    private static void macro(RemoteViews v, int text, int bar, String name, int val, int target) {
        SpannableStringBuilder b = new SpannableStringBuilder(name + "  " + val + "/" + target + "g");
        b.setSpan(new ForegroundColorSpan(WHITE), name.length() + 2, b.length(), Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
        b.setSpan(new StyleSpan(Typeface.BOLD), name.length() + 2, b.length(), Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
        v.setTextViewText(text, b);
        v.setProgressBar(bar, 100, pct(val, target), false);
    }

    private static PendingIntent broadcast(Context c, String a, int code) {
        Intent i = new Intent(c, LiveReceiver.class).putExtra("a", a);
        return PendingIntent.getBroadcast(c, 200 + code, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    /** A set was logged from the widget or lock screen while the app was closed: show it right away. */
    static void queued(Context c) {
        try {
            JSONObject s = Plan.summary(c);
            s.put("queued", s.optInt("queued") + 1);
            Plan.prefs(c).edit().putString("summary", s.toString()).apply();
        } catch (Exception ignored) { }
        refresh(c);
    }

    private static PendingIntent open(Context c, String route, int code) {
        Intent i = new Intent(c, MainActivity.class).putExtra("route", route).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        return PendingIntent.getActivity(c, 200 + code, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }
}
