package ai.leanchest.coach;

import android.content.Context;
import android.content.SharedPreferences;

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
            String l = letterFor(Calendar.getInstance());
            s = new JSONObject();
            try {
                s.put("date", today).put("day", l).put("title", title(l)).put("target", target)
                        .put("protTarget", protTarget).put("eaten", 0).put("protein", 0)
                        .put("done", 0).put("total", exercises(l)).put("burn", burn(l));
            } catch (Exception ignored) { }
        }
        return s;
    }

    private Plan() { }
}
