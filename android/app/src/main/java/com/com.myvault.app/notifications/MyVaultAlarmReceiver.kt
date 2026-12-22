package com.myvault.app.notifications

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import com.myvault.app.MainActivity
import com.myvault.app.R

class MyVaultAlarmReceiver : BroadcastReceiver() {
  companion object {
    const val CHANNEL_ID = "myvault_reminders"
    const val EXTRA_NOTIFICATION_ID = "notification_id"
    const val EXTRA_REMINDER_ID = "reminder_id"
    const val EXTRA_TARGET_TYPE = "target_type"
    const val EXTRA_TARGET_ID = "target_id"
  }

  override fun onReceive(context: Context, intent: Intent) {
    ensureChannel(context)

    val notificationId = intent.getIntExtra(EXTRA_NOTIFICATION_ID, 1001)
    val reminderId = intent.getStringExtra(EXTRA_REMINDER_ID) ?: ""
    val targetType = intent.getIntExtra(EXTRA_TARGET_TYPE, 0)
    val targetId = intent.getStringExtra(EXTRA_TARGET_ID) ?: ""

    val launchIntent =
        Intent(context, MainActivity::class.java).apply {
          flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
          putExtra(EXTRA_REMINDER_ID, reminderId)
          putExtra(EXTRA_TARGET_TYPE, targetType)
          putExtra(EXTRA_TARGET_ID, targetId)
        }

    val pendingFlags =
        PendingIntent.FLAG_UPDATE_CURRENT or
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) PendingIntent.FLAG_IMMUTABLE else 0

    val contentIntent = PendingIntent.getActivity(context, notificationId, launchIntent, pendingFlags)

    // Privacy-first: never include card/document/amount details on lock-screen notifications.
    val notification =
        NotificationCompat.Builder(context, CHANNEL_ID)
            .setSmallIcon(R.mipmap.ic_launcher)
            .setContentTitle("MyVault")
            .setContentText("You have a MyVault reminder.")
            .setPriority(NotificationCompat.PRIORITY_DEFAULT)
            .setVisibility(NotificationCompat.VISIBILITY_PRIVATE)
            .setAutoCancel(true)
            .setContentIntent(contentIntent)
            .build()

    try {
      NotificationManagerCompat.from(context).notify(notificationId, notification)
    } catch (_: SecurityException) {
      // Notification permission denied on Android 13+; handled gracefully in-app.
    }
  }

  private fun ensureChannel(context: Context) {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      val manager =
          context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
      if (manager.getNotificationChannel(CHANNEL_ID) == null) {
        val channel =
            NotificationChannel(
                CHANNEL_ID,
                "MyVault Reminders",
                NotificationManager.IMPORTANCE_DEFAULT,
            ).apply {
              description = "Privacy-safe payment and occasion reminders"
            }
        manager.createNotificationChannel(channel)
      }
    }
  }
}
