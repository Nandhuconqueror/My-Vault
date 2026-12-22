package com.myvault.app.sms

import android.Manifest
import android.content.pm.PackageManager
import android.net.Uri
import androidx.core.app.ActivityCompat
import androidx.core.content.ContextCompat
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod

class MyVaultSmsModule(reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {

  override fun getName(): String = "MyVaultSms"

  @ReactMethod
  fun hasSmsPermission(promise: Promise) {
    val granted =
        ContextCompat.checkSelfPermission(
            reactApplicationContext,
            Manifest.permission.READ_SMS,
        ) == PackageManager.PERMISSION_GRANTED
    promise.resolve(granted)
  }

  @ReactMethod
  fun requestSmsPermission(promise: Promise) {
    if (
        ContextCompat.checkSelfPermission(
            reactApplicationContext,
            Manifest.permission.READ_SMS,
        ) == PackageManager.PERMISSION_GRANTED
    ) {
      promise.resolve(true)
      return
    }
    val activity = reactApplicationContext.currentActivity
    if (activity == null) {
      promise.resolve(false)
      return
    }
    ActivityCompat.requestPermissions(
        activity,
        arrayOf(Manifest.permission.READ_SMS),
        4301,
    )
    promise.resolve(true)
  }

  @ReactMethod
  fun readRecentSms(sinceTimestampMs: Double, promise: Promise) {
    if (
        ContextCompat.checkSelfPermission(
            reactApplicationContext,
            Manifest.permission.READ_SMS,
        ) != PackageManager.PERMISSION_GRANTED
    ) {
      promise.reject("E_SMS_PERMISSION", "READ_SMS permission not granted")
      return
    }

    try {
      val list = Arguments.createArray()
      val uri = Uri.parse("content://sms/inbox")
      val projection = arrayOf("_id", "address", "body", "date")
      val selection = "date >= ?"
      val selectionArgs = arrayOf(sinceTimestampMs.toLong().toString())

      reactApplicationContext.contentResolver
          .query(uri, projection, selection, selectionArgs, "date ASC")
          ?.use { cursor ->
            val idIdx = cursor.getColumnIndex("_id")
            val addrIdx = cursor.getColumnIndex("address")
            val bodyIdx = cursor.getColumnIndex("body")
            val dateIdx = cursor.getColumnIndex("date")

            while (cursor.moveToNext()) {
              val map = Arguments.createMap()
              map.putString("id", if (idIdx >= 0) cursor.getString(idIdx) ?: "" else "")
              map.putString("address", if (addrIdx >= 0) cursor.getString(addrIdx) ?: "" else "")
              map.putString("body", if (bodyIdx >= 0) cursor.getString(bodyIdx) ?: "" else "")
              map.putDouble("dateMs", if (dateIdx >= 0) cursor.getLong(dateIdx).toDouble() else 0.0)
              list.pushMap(map)
            }
          }

      promise.resolve(list)
    } catch (e: Exception) {
      promise.reject("E_SMS_READ", "Failed to read SMS inbox", e)
    }
  }
}
