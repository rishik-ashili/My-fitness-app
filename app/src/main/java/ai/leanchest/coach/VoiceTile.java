package ai.leanchest.coach;

import android.app.PendingIntent;
import android.content.Intent;
import android.os.Build;
import android.service.quicksettings.Tile;
import android.service.quicksettings.TileService;

/** Quick Settings tile: one tap from the notification shade opens voice logging. */
public class VoiceTile extends TileService {
    @Override
    public void onStartListening() {
        Tile t = getQsTile();
        if (t == null) return;
        t.setState(Tile.STATE_INACTIVE);
        t.setLabel("Voice log");
        if (Build.VERSION.SDK_INT >= 29) t.setSubtitle("Sets, food, weight");
        t.updateTile();
    }

    @Override
    public void onClick() {
        Runnable go = this::open;
        if (isLocked()) unlockAndRun(go);
        else go.run();
    }

    @SuppressWarnings("deprecation")
    private void open() {
        Intent i = new Intent(this, MainActivity.class).putExtra("route", "voice")
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        if (Build.VERSION.SDK_INT >= 34) {
            startActivityAndCollapse(PendingIntent.getActivity(this, 4390, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
        } else {
            startActivityAndCollapse(i);
        }
    }
}
