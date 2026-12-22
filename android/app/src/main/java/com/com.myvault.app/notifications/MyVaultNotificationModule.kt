package com.myvault.app.notifications

import android.Manifest
import android.app.AlarmManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.provider.Settings
import androidx.core.app.ActivityCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod

class MyVaultNotificationModule(reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {

  override fun getName(): String = "MyVaultNotifications"

  private fun buildPendingIntent(
      notificationId: Int,
      reminderId: String,
      targetType: Int,
      targetId: String,
  ): PendingIntent {
    val intent =
        Intent(reactApplicationContext, MyVaultAlarmReceiver::class.java).apply {
          putExtra(MyVaultAlarmReceiver.EXTRA_NOTIFICATION_ID, notificationId)
          putExtra(MyVaultAlarmReceiver.EXTRA_REMINDER_ID, reminderId)
          putExtra(MyVaultAlarmReceiver.EXTRA_TARGET_TYPE, targetType)
          putExtra(MyVaultAlarmReceiver.EXTRA_TARGET_ID, targetId)
        }
    val flags =
        PendingIntent.FLAG_UPDATE_CURRENT or
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) PendingIntent.FLAG_IMMUTABLE else 0
    return PendingIntent.getBroadcast(reactApplicationContext, notificationId, intent, flags)
  }

  @ReactMethod
  fun scheduleNotification(
      notificationId: Int,
      triggerAtMs: Double,
      reminderId: String,
      targetType: Int,
      targetId: String,
      promise: Promise,
  ) {
    try {
      val alarmManager =
          reactApplicationContext.getSystemService(Context.ALARM_SERVICE) as AlarmManager
      val pendingIntent =
          buildPendingIntent(notificationId, reminderId, targetType, targetId)
      val triggerTime = triggerAtMs.toLong()

      val canExact =
          if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            alarmManager.canScheduleExactAlarms()
          } else {
            true
          }

      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
        if (canExact) {
          alarmManager.setExactAndAllowWhileIdle(
              AlarmManager.RTC_WAKEUP,
              triggerTime,
              pendingIntent,
          )
        } else {
          alarmManager.setAndAllowWhileIdle(
              AlarmManager.RTC_WAKEUP,
              triggerTime,
              pendingIntent,
          )
        }
      } else {
        alarmManager.set(AlarmManager.RTC_WAKEUP, triggerTime, pendingIntent)
      }
      promise.resolve(null)
    } catch (e: Exception) {
      promise.reject("E_NOTIF_SCHEDULE", "Failed to schedule notification", e)
    }
  }

  @ReactMethod
  fun cancelNotification(notificationId: Int, promise: Promise) {
    try {
      val alarmManager =
          reactApplicationContext.getSystemService(Context.ALARM_SERVICE) as AlarmManager
      val pendingIntent = buildPendingIntent(notificationId, "", 0, "")
      alarmManager.cancel(pendingIntent)
      NotificationManagerCompat.from(reactApplicationContext).cancel(notificationId)
      promise.resolve(null)
    } catch (e: Exception) {
      promise.reject("E_NOTIF_CANCEL", "Failed to cancel notification", e)
    }
  }

  @ReactMethod
  fun areNotificationsEnabled(promise: Promise) {
    try {
      val enabled =
          NotificationManagerCompat.from(reactApplicationContext).areNotificationsEnabled()
      val permissionGranted =
          if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            ContextCompat.checkSelfPermission(
                reactApplicationContext,
                Manifest.permission.POST_NOTIFICATIONS,
            ) == PackageManager.PERMISSION_GRANTED
          } else {
            true
          }
      promise.resolve(enabled && permissionGranted)
    } catch (_: Exception) {
      promise.resolve(false)
    }
  }

  @ReactMethod
  fun requestNotificationPermission(promise: Promise) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) {
      promise.resolve(
          NotificationManagerCompat.from(reactApplicationContext).areNotificationsEnabled(),
      )
      return
    }
    val activity = reactApplicationContext.currentActivity
    if (activity == null) {
      promise.resolve(false)
      return
    }
    ActivityCompat.requestPermissions(
        activity,
        arrayOf(Manifest.permission.POST_NOTIFICATIONS),
        4201,
    )
    promise.resolve(true)
  }

  @ReactMethod
  fun openNotificationSettings(promise: Promise) {
    try {
      val intent =
          Intent().apply {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
              action = Settings.ACTION_APP_NOTIFICATION_SETTINGS
              putExtra(Settings.EXTRA_APP_PACKAGE, reactApplicationContext.packageName)
            } else {
              action = Settings.ACTION_APPLICATION_DETAILS_SETTINGS
            }
            flags = Intent.FLAG_ACTIVITY_NEW_TASK
          }
      reactApplicationContext.startActivity(intent)
      promise.resolve(null)
    } catch (e: Exception) {
      promise.reject("E_SETTINGS", "Unable to open notification settings", e)
    }
  }
}
