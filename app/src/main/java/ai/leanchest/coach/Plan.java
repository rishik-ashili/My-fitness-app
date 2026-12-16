package ai.leanchest.coach;

import android.content.Context;
import android.content.SharedPreferences;

import org.json.JSONArray;
import org.json.JSONObject;

import java.text.SimpleDateFormat;
import java.util.Calendar;
import java.util.Locale;

/** The weekly rotation, kept natively so the widget and reminders work while the app is closed. */
final class Plan {
    static final String PREFS = "coach";
    // Index by Calendar.DAY_OF_WEEK - 1 (Sunday first).
    private static final String[] ROT = {"R", "A", "B", "C", "A", "B", "C"};

    static String letterFor(Calendar c) {
        return ROT[c.get(Calendar.DAY_OF_WEEK) - 1];
    }

    static String title(String l) {
        switch (l) {
            case "A": return "Day A · Chest & triceps";
            case "B": return "Day B · Back & shoulders";
            case "C": return "Day C · Legs + chest";
            default: return "Rest day · easy walk";
        }
    }

    static int exercises(String l) {
        switch (l) {
            case "A": return 9;
            case "B": case "C": return 10;
            default: return 2;
        }
    }

    static int burn(String l) {
        switch (l) {
            case "A": return 391;
            case "B": return 413;
            case "C": return 527;
            default: return 168;
        }
    }

    static String today() {
        return new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Calendar.getInstance().getTime());
    }

    static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    /** Today's summary as the page last reported it, or the plan's defaults if it is from another day. */
    static JSONObject summary(Context c) {
        JSONObject s = new JSONObject();
        try {
            String raw = prefs(c).getString("summary", null);
            if (raw != null) s = new JSONObject(raw);
        } catch (Exception ignored) { }
        String today = today();
        int target = s.optInt("target", 1550);
        int protTarget = s.optInt("protTarget", 145);
        if (!today.equals(s.optString("date"))) {
            // A new day before the app has been opened: use the week the app last reported (it follows plan edits).
            Calendar cal = Calendar.getInstance();
            JSONArray week = s.optJSONArray("week");
            JSONObject d = week != null && week.length() == 7 ? week.optJSONObject(cal.get(Calendar.DAY_OF_WEEK) - 1) : null;
            String l = d != null ? d.optString("day", letterFor(cal)) : letterFor(cal);
            JSONObject n = new JSONObject();
            try {
                n.put("date", today).put("day", l).put("target", target).put("protTarget", protTarget)
                        .put("carbTarget", s.optInt("carbTarget", 130)).put("fatTarget", s.optInt("fatTarget", 50))
                        .put("eaten", 0).put("protein", 0).put("carbs", 0).put("fat", 0).put("done", 0)
                        .put("title", d != null ? d.optString("title", title(l)) : title(l))
                        .put("name", d != null ? d.optString("name", title(l)) : title(l))
                        .put("total", d != null ? d.optInt("total", exercises(l)) : exercises(l))
                        .put("burn", d != null ? d.optInt("burn", burn(l)) : burn(l))
                        .put("col", d != null ? d.optString("col", "#C42B22") : "#C42B22")
                        .put("on", d != null ? d.optString("on", "#FFFFFF") : "#FFFFFF")
                        .put("streak", s.optInt("streak")).put("mins", 0);
                if (week != null) n.put("week", week);
                if (s.has("weight")) n.put("weight", s.optJSONObject("weight"));
            } catch (Exception ignored) { }
            s = n;
        }
        return s;
    }

    private Plan() { }
}
