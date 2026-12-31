package io.github.gkthf615.mealplanner;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;

import org.json.JSONException;
import org.json.JSONObject;

import java.time.DateTimeException;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZonedDateTime;

/**
 * 메뉴 알림. 웹 화면이 날짜별로 미리 적어 둔 문구를 정한 시간에 띄운다.
 * 서버나 인터넷을 쓰지 않는다. 휴대폰을 껐다 켜거나 시각이 바뀌면 다시 예약한다.
 */
public class Notice extends BroadcastReceiver {
    private static final String FIRE = "io.github.gkthf615.mealplanner.NOTICE";
    private static final String CHANNEL = "menu";
    private static final String TIME = "18:00";
    static final String OPEN_MENU = "openMenu";

    @Override
    public void onReceive(Context c, Intent intent) {
        if (FIRE.equals(intent.getAction())) show(c);
        schedule(c);
    }

    private static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences("notice", Context.MODE_PRIVATE);
    }

    private static NotificationManager manager(Context c) {
        NotificationManager m = c.getSystemService(NotificationManager.class);
        m.createNotificationChannel(new NotificationChannel(CHANNEL, c.getString(R.string.notice_channel),
                NotificationManager.IMPORTANCE_DEFAULT));
        return m;
    }

    static boolean allowed(Context c) {
        NotificationManager m = manager(c);
        return m.areNotificationsEnabled()
                && m.getNotificationChannel(CHANNEL).getImportance() != NotificationManager.IMPORTANCE_NONE;
    }

    private static boolean exact(Context c) {
        return Build.VERSION.SDK_INT < 31 || c.getSystemService(AlarmManager.class).canScheduleExactAlarms();
    }

    /** 웹 화면의 설정 칸에 보여 줄 지금 상태. */
    static String state(Context c) {
        try {
            return new JSONObject().put("on", prefs(c).getBoolean("on", false)).put("time", time(c).toString())
                    .put("allowed", allowed(c)).put("exact", exact(c)).toString();
        } catch (JSONException e) {
            return "null";
        }
    }

    static void set(Context c, boolean on, String time) {
        SharedPreferences.Editor e = prefs(c).edit().putBoolean("on", on);
        try {
            e.putString("time", LocalTime.parse(time).withSecond(0).withNano(0).toString());
        } catch (DateTimeException ignored) {
            // 시간이 잘못 오면 전에 정한 시간을 그대로 둔다
        }
        e.apply();
        schedule(c);
    }

    static void plan(Context c, String json) {
        prefs(c).edit().putString("plan", json).apply();
    }

    private static LocalTime time(Context c) {
        try {
            return LocalTime.parse(prefs(c).getString("time", TIME));
        } catch (DateTimeException e) {
            return LocalTime.parse(TIME);
        }
    }

    /** 다음 한 번만 예약한다. 알림이 뜰 때마다 그다음 날을 다시 예약한다. */
    static void schedule(Context c) {
        AlarmManager alarms = c.getSystemService(AlarmManager.class);
        PendingIntent fire = PendingIntent.getBroadcast(c, 0, new Intent(c, Notice.class).setAction(FIRE),
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        alarms.cancel(fire);
        if (!prefs(c).getBoolean("on", false)) return;
        ZonedDateTime now = ZonedDateTime.now(), next = now.with(time(c));
        if (!next.isAfter(now)) next = next.plusDays(1);
        long at = next.toInstant().toEpochMilli();
        try {
            if (exact(c)) {
                alarms.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, fire);
                return;
            }
        } catch (SecurityException ignored) {
            // 확인한 뒤에 권한이 꺼지면 조금 늦을 수 있는 방식으로 예약한다
        }
        alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, fire);
    }

    static void show(Context c) {
        if (!allowed(c)) return;
        String title = c.getString(R.string.notice_title), body = c.getString(R.string.notice_body);
        try {
            // 앱을 오래 열지 않아 오늘 문구가 없으면 기본 문구를 띄운다
            JSONObject today = new JSONObject(prefs(c).getString("plan", "{}")).optJSONObject(LocalDate.now().toString());
            if (today != null) {
                title = today.optString("t", title);
                body = today.optString("b", body);
            }
        } catch (JSONException ignored) {
            // 기본 문구를 그대로 쓴다
        }
        PendingIntent open = PendingIntent.getActivity(c, 0, new Intent(c, MainActivity.class)
                        .putExtra(OPEN_MENU, true).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP),
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        manager(c).notify(1, new Notification.Builder(c, CHANNEL).setSmallIcon(R.drawable.ic_notice)
                .setColor(c.getColor(R.color.icon_bg)).setContentTitle(title).setContentText(body)
                .setStyle(new Notification.BigTextStyle().bigText(body)).setContentIntent(open).setAutoCancel(true).build());
    }
}
