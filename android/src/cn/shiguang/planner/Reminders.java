package cn.shiguang.planner;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.os.Build;
import java.util.Map;
import org.json.JSONArray;
import org.json.JSONException;

/** Alarms are handled entirely on the device. No running WebView is required. */
public final class Reminders extends BroadcastReceiver {
    private static final String ACTION = "cn.shiguang.planner.REMIND";
    private static final String CHANNEL = "planner-reminders";
    private static final String PENDING = "pending:";
    private static final String SENT = "sent:";
    // IDs include a specific task time or focus session. A suspended page may
    // finish the same session long after the system has shown its alert.
    private static final long DUPLICATE_WINDOW = 7L * 24 * 60 * 60 * 1000;
    private static final long RESTORE_GRACE = 30L * 60 * 1000;

    private static SharedPreferences prefs(Context context) {
        return context.getSharedPreferences("local-alarms", Context.MODE_PRIVATE);
    }

    static void createChannel(Context context) {
        NotificationManager nm = context.getSystemService(NotificationManager.class);
        NotificationChannel channel = new NotificationChannel(CHANNEL, "计划与专注提醒",
                NotificationManager.IMPORTANCE_HIGH);
        channel.setLockscreenVisibility(Notification.VISIBILITY_PRIVATE);
        nm.createNotificationChannel(channel);
    }

    static boolean enabled(Context context) {
        NotificationManager nm = context.getSystemService(NotificationManager.class);
        NotificationChannel channel = nm.getNotificationChannel(CHANNEL);
        return nm.areNotificationsEnabled() && channel != null
                && channel.getImportance() != NotificationManager.IMPORTANCE_NONE;
    }

    static boolean exactAllowed(Context context) {
        return Build.VERSION.SDK_INT < 31 || context.getSystemService(AlarmManager.class).canScheduleExactAlarms();
    }

    private static PendingIntent alarm(Context context, String id, int flags) {
        Intent event = new Intent(context, Reminders.class).setAction(ACTION)
                .setData(new Uri.Builder().scheme("shiguang").authority("reminder").appendPath(id).build());
        return PendingIntent.getBroadcast(context, 0, event, flags | PendingIntent.FLAG_IMMUTABLE);
    }

    static synchronized void cancel(Context context, String id) {
        prefs(context).edit().remove(PENDING + id).apply();
        PendingIntent existing = alarm(context, id, PendingIntent.FLAG_NO_CREATE);
        if (existing != null) {
            context.getSystemService(AlarmManager.class).cancel(existing);
            existing.cancel();
        }
    }

    private static void register(Context context, String id, long when) {
        AlarmManager service = context.getSystemService(AlarmManager.class);
        PendingIntent request = alarm(context, id, PendingIntent.FLAG_UPDATE_CURRENT);
        try {
            if (exactAllowed(context)) {
                service.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, when, request);
                return;
            }
        } catch (SecurityException ignored) {
            // The special access may have changed since canScheduleExactAlarms().
        } catch (IllegalStateException ignored) {
            // Device alarm limit. Keep the pending event for later restoration.
            return;
        }
        try {
            service.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, when, request);
        } catch (SecurityException | IllegalStateException ignored) {
            // The active page may still deliver the event while the user is in the app.
        }
    }

    static synchronized void schedule(Context context, String id, long when, String title, String body) {
        if (when <= System.currentTimeMillis()) return;
        SharedPreferences db = prefs(context);
        String data = new JSONArray().put(when).put(title).put(body).toString();
        db.edit().putString(PENDING + id, data).remove(SENT + id).apply();
        register(context, id, when);
    }

    static synchronized void post(Context context, String id, String title, String body) {
        SharedPreferences db = prefs(context);
        long now = System.currentTimeMillis();
        if (!enabled(context) || Math.abs(now - db.getLong(SENT + id, 0L)) < DUPLICATE_WINDOW) return;
        PendingIntent open = PendingIntent.getActivity(context, 0, new Intent(context, MainActivity.class)
            .addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP),
            PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        Notification note = new Notification.Builder(context, CHANNEL)
                .setSmallIcon(R.drawable.ic_notification).setColor(0xff417bff)
                .setContentTitle(title).setContentText(body)
                .setStyle(new Notification.BigTextStyle().bigText(body))
                .setContentIntent(open).setAutoCancel(true)
                .setCategory(Notification.CATEGORY_REMINDER)
                .setVisibility(Notification.VISIBILITY_PRIVATE).build();
        try {
            context.getSystemService(NotificationManager.class).notify(id, 1, note);
            db.edit().putLong(SENT + id, now).apply();
        } catch (SecurityException ignored) {
            // The user may have disabled notifications since the check.
        }
    }

    private static synchronized void deliverOrRegister(Context context, String id, boolean restoring) {
        SharedPreferences db = prefs(context);
        String data = db.getString(PENDING + id, null);
        if (data == null) return;
        try {
            JSONArray alarm = new JSONArray(data);
            long when = alarm.getLong(0);
            long now = System.currentTimeMillis();
            if (when > now) {
                register(context, id, when);
                return;
            }
            if (!restoring || now - when < RESTORE_GRACE) {
                post(context, id, alarm.getString(1), alarm.getString(2));
            }
        } catch (JSONException ignored) {
            // A malformed pending record can safely be dropped.
        }
        db.edit().remove(PENDING + id).apply();
    }

    static synchronized void restore(Context context) {
        SharedPreferences db = prefs(context);
        for (Map.Entry<String, ?> record : db.getAll().entrySet()) {
            String key = record.getKey();
            if (key.startsWith(PENDING)) {
                deliverOrRegister(context, key.substring(PENDING.length()), true);
            } else if (key.startsWith(SENT) && record.getValue() instanceof Long
                    && Math.abs(System.currentTimeMillis() - (Long)record.getValue()) >= DUPLICATE_WINDOW) {
                db.edit().remove(key).apply();
            }
        }
    }

    @Override public void onReceive(Context context, Intent intent) {
        if (ACTION.equals(intent.getAction())) {
            if (intent.getData() != null) deliverOrRegister(context, intent.getData().getLastPathSegment(), false);
            return;
        }
        restore(context);
    }
}
