package com.myvault.app.security

import android.app.Activity
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import android.view.WindowManager
import androidx.biometric.BiometricManager
import androidx.biometric.BiometricPrompt
import androidx.core.content.ContextCompat
import androidx.core.content.FileProvider
import androidx.fragment.app.FragmentActivity
import com.facebook.react.bridge.ActivityEventListener
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.BaseActivityEventListener
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.UiThreadUtil
import java.io.File
import java.nio.charset.StandardCharsets
import java.security.KeyStore
import java.security.SecureRandom
import java.util.UUID
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.SecretKeyFactory
import javax.crypto.spec.GCMParameterSpec
import javax.crypto.spec.PBEKeySpec
import javax.crypto.spec.SecretKeySpec

class MyVaultSecurityModule(reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {

  companion object {
    private const val ANDROID_KEYSTORE = "AndroidKeyStore"
    private const val KEYSTORE_ALIAS = "myvault_master_kek_v1"
    private const val PREFS_NAME = "myvault_vault_meta"
    private const val GCM_IV_LENGTH = 12
    private const val GCM_TAG_LENGTH_BITS = 128
    private const val GCM_TAG_LENGTH_BYTES = 16
    private const val ATTACHMENTS_DIR = "vault_attachments"
    private const val PICK_ATTACHMENT_REQUEST = 4102
    private const val EXPORT_BACKUP_REQUEST = 4103
    private const val IMPORT_BACKUP_REQUEST = 4104
    private const val PICK_PROFILE_PHOTO_REQUEST = 4105
  }

  private val secureRandom = SecureRandom()
  private var pendingAttachmentPromise: Promise? = null
  private var pendingAttachmentDek: String? = null
  private var pendingExportPromise: Promise? = null
  private var pendingExportContent: String? = null
  private var pendingImportPromise: Promise? = null
  private var pendingProfilePhotoPromise: Promise? = null

  private val activityEventListener: ActivityEventListener =
      object : BaseActivityEventListener() {
        override fun onActivityResult(
            activity: Activity,
            requestCode: Int,
            resultCode: Int,
            data: Intent?,
        ) {
          if (requestCode == EXPORT_BACKUP_REQUEST) {
            val promise = pendingExportPromise ?: return
            val content = pendingExportContent
            pendingExportPromise = null
            pendingExportContent = null
            if (resultCode != Activity.RESULT_OK || data?.data == null || content == null) {
              promise.resolve(false)
              return
            }
            try {
              reactApplicationContext.contentResolver
                  .openOutputStream(data.data!!)
                  ?.use { it.write(content.toByteArray(StandardCharsets.UTF_8)) }
              promise.resolve(true)
            } catch (e: Exception) {
              promise.reject("E_BACKUP_WRITE", "Failed to write backup file", e)
            }
            return
          }

          if (requestCode == IMPORT_BACKUP_REQUEST) {
            val promise = pendingImportPromise ?: return
            pendingImportPromise = null
            if (resultCode != Activity.RESULT_OK || data?.data == null) {
              promise.resolve(null)
              return
            }
            try {
              val text =
                  reactApplicationContext.contentResolver
                      .openInputStream(data.data!!)
                      ?.bufferedReader(StandardCharsets.UTF_8)
                      ?.use { it.readText() }
              promise.resolve(text)
            } catch (e: Exception) {
              promise.reject("E_BACKUP_READ", "Failed to read backup file", e)
            }
            return
          }

          if (requestCode == PICK_PROFILE_PHOTO_REQUEST) {
            val promise = pendingProfilePhotoPromise ?: return
            pendingProfilePhotoPromise = null
            if (resultCode != Activity.RESULT_OK || data?.data == null) {
              promise.resolve(null)
              return
            }
            try {
              val uri = data.data!!
              val resolver = reactApplicationContext.contentResolver
              val mimeType = resolver.getType(uri) ?: "image/jpeg"
              val bytes =
                  resolver.openInputStream(uri)?.use { it.readBytes() }
                      ?: run {
                        promise.resolve(null)
                        return
                      }
              val b64 = Base64.encodeToString(bytes, Base64.NO_WRAP)
              promise.resolve("data:$mimeType;base64,$b64")
            } catch (e: Exception) {
              promise.reject("E_PROFILE_PHOTO", "Failed to read profile photo", e)
            }
            return
          }

          if (requestCode != PICK_ATTACHMENT_REQUEST) {
            return
          }
          val promise = pendingAttachmentPromise ?: return
          val dek = pendingAttachmentDek
          pendingAttachmentPromise = null
          pendingAttachmentDek = null

          if (resultCode != Activity.RESULT_OK || data?.data == null || dek.isNullOrEmpty()) {
            promise.resolve(null)
            return
          }

          try {
            val uri = data.data!!
            val resolver = reactApplicationContext.contentResolver
            val mimeType = resolver.getType(uri) ?: "application/octet-stream"
            val plainBytes =
                resolver.openInputStream(uri)?.use { it.readBytes() }
                    ?: run {
                      promise.reject("E_ATTACH_READ", "Unable to read selected file")
                      return
                    }

            val keyBytes = Base64.decode(dek, Base64.NO_WRAP)
            val keySpec = SecretKeySpec(keyBytes, "AES")
            val iv = ByteArray(GCM_IV_LENGTH)
            secureRandom.nextBytes(iv)

            val cipher = Cipher.getInstance("AES/GCM/NoPadding")
            cipher.init(
                Cipher.ENCRYPT_MODE,
                keySpec,
                GCMParameterSpec(GCM_TAG_LENGTH_BITS, iv),
            )
            val encrypted = cipher.doFinal(plainBytes)

            val dir = File(reactApplicationContext.filesDir, ATTACHMENTS_DIR)
            if (!dir.exists()) {
              dir.mkdirs()
            }
            val opaqueName = "${UUID.randomUUID()}.enc"
            val outFile = File(dir, opaqueName)
            outFile.outputStream().use { out ->
              out.write(iv)
              out.write(encrypted)
            }

            val result =
                Arguments.createMap().apply {
                  putString("encryptedFileName", opaqueName)
                  putString("mimeType", mimeType)
                  putInt("fileSizeBytes", plainBytes.size)
                }
            promise.resolve(result)
          } catch (e: Exception) {
            promise.reject("E_ATTACH_ENCRYPT", "Failed to encrypt attachment", e)
          }
        }
      }

  init {
    reactContext.addActivityEventListener(activityEventListener)
  }

  override fun getName(): String = "MyVaultSecurity"

  private fun getOrCreateKeystoreKey(): SecretKey {
    val keyStore = KeyStore.getInstance(ANDROID_KEYSTORE).apply { load(null) }
    val existing = keyStore.getKey(KEYSTORE_ALIAS, null) as? SecretKey
    if (existing != null) {
      return existing
    }

    val keyGenerator =
        KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, ANDROID_KEYSTORE)
    val spec =
        KeyGenParameterSpec.Builder(
                KEYSTORE_ALIAS,
                KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT,
            )
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
            .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
            .setKeySize(256)
            .setRandomizedEncryptionRequired(true)
            .build()
    keyGenerator.init(spec)
    return keyGenerator.generateKey()
  }

  @ReactMethod
  fun generateRandomBytes(length: Int, promise: Promise) {
    try {
      val bytes = ByteArray(length)
      secureRandom.nextBytes(bytes)
      promise.resolve(Base64.encodeToString(bytes, Base64.NO_WRAP))
    } catch (e: Exception) {
      promise.reject("E_RANDOM", "Failed to generate random bytes", e)
    }
  }

  @ReactMethod
  fun deriveKeyPbkdf2(
      passcode: String,
      saltBase64: String,
      iterations: Int,
      promise: Promise,
  ) {
    try {
      val salt = Base64.decode(saltBase64, Base64.NO_WRAP)
      val spec = PBEKeySpec(passcode.toCharArray(), salt, iterations, 256)
      val factory = SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256")
      val derived = factory.generateSecret(spec).encoded
      spec.clearPassword()
      promise.resolve(Base64.encodeToString(derived, Base64.NO_WRAP))
    } catch (e: Exception) {
      promise.reject("E_KDF", "Failed to derive key", e)
    }
  }

  @ReactMethod
  fun wrapKeyWithKeystore(plainKeyBase64: String, promise: Promise) {
    try {
      val plainBytes = Base64.decode(plainKeyBase64, Base64.NO_WRAP)
      val kek = getOrCreateKeystoreKey()
      val cipher = Cipher.getInstance("AES/GCM/NoPadding")
      cipher.init(Cipher.ENCRYPT_MODE, kek)
      val iv = cipher.iv
      val encrypted = cipher.doFinal(plainBytes)

      val combined = ByteArray(iv.size + encrypted.size)
      System.arraycopy(iv, 0, combined, 0, iv.size)
      System.arraycopy(encrypted, 0, combined, iv.size, encrypted.size)
      promise.resolve(Base64.encodeToString(combined, Base64.NO_WRAP))
    } catch (e: Exception) {
      promise.reject("E_KEYSTORE_WRAP", "Failed to wrap key with Keystore", e)
    }
  }

  @ReactMethod
  fun unwrapKeyWithKeystore(wrappedBase64: String, promise: Promise) {
    try {
      val combined = Base64.decode(wrappedBase64, Base64.NO_WRAP)
      if (combined.size <= GCM_IV_LENGTH) {
        promise.reject("E_KEYSTORE_UNWRAP", "Invalid wrapped key payload")
        return
      }
      val iv = combined.copyOfRange(0, GCM_IV_LENGTH)
      val encrypted = combined.copyOfRange(GCM_IV_LENGTH, combined.size)

      val kek = getOrCreateKeystoreKey()
      val cipher = Cipher.getInstance("AES/GCM/NoPadding")
      cipher.init(Cipher.DECRYPT_MODE, kek, GCMParameterSpec(GCM_TAG_LENGTH_BITS, iv))
      val plainBytes = cipher.doFinal(encrypted)
      promise.resolve(Base64.encodeToString(plainBytes, Base64.NO_WRAP))
    } catch (e: Exception) {
      promise.reject("E_KEYSTORE_UNWRAP", "Failed to unwrap key with Keystore", e)
    }
  }

  @ReactMethod
  fun encryptAesGcm(plaintext: String, keyBase64: String, promise: Promise) {
    try {
      val keyBytes = Base64.decode(keyBase64, Base64.NO_WRAP)
      val keySpec = SecretKeySpec(keyBytes, "AES")
      val iv = ByteArray(GCM_IV_LENGTH)
      secureRandom.nextBytes(iv)

      val cipher = Cipher.getInstance("AES/GCM/NoPadding")
      cipher.init(Cipher.ENCRYPT_MODE, keySpec, GCMParameterSpec(GCM_TAG_LENGTH_BITS, iv))
      val output = cipher.doFinal(plaintext.toByteArray(StandardCharsets.UTF_8))

      val cipherLen = output.size - GCM_TAG_LENGTH_BYTES
      val ciphertext = output.copyOfRange(0, cipherLen)
      val tag = output.copyOfRange(cipherLen, output.size)

      val result =
          Arguments.createMap().apply {
            putString("ciphertext", Base64.encodeToString(ciphertext, Base64.NO_WRAP))
            putString("nonce", Base64.encodeToString(iv, Base64.NO_WRAP))
            putString("tag", Base64.encodeToString(tag, Base64.NO_WRAP))
          }
      promise.resolve(result)
    } catch (e: Exception) {
      promise.reject("E_ENCRYPT", "AES-GCM encryption failed", e)
    }
  }

  @ReactMethod
  fun decryptAesGcm(
      ciphertextBase64: String,
      nonceBase64: String,
      tagBase64: String,
      keyBase64: String,
      promise: Promise,
  ) {
    try {
      val keyBytes = Base64.decode(keyBase64, Base64.NO_WRAP)
      val iv = Base64.decode(nonceBase64, Base64.NO_WRAP)
      val ciphertext = Base64.decode(ciphertextBase64, Base64.NO_WRAP)
      val tag = Base64.decode(tagBase64, Base64.NO_WRAP)

      val combined = ByteArray(ciphertext.size + tag.size)
      System.arraycopy(ciphertext, 0, combined, 0, ciphertext.size)
      System.arraycopy(tag, 0, combined, ciphertext.size, tag.size)

      val keySpec = SecretKeySpec(keyBytes, "AES")
      val cipher = Cipher.getInstance("AES/GCM/NoPadding")
      cipher.init(Cipher.DECRYPT_MODE, keySpec, GCMParameterSpec(GCM_TAG_LENGTH_BITS, iv))
      val plainBytes = cipher.doFinal(combined)
      promise.resolve(String(plainBytes, StandardCharsets.UTF_8))
    } catch (e: Exception) {
      promise.reject("E_DECRYPT", "AES-GCM decryption failed", e)
    }
  }

  @ReactMethod
  fun setScreenSecurity(enabled: Boolean, promise: Promise) {
    UiThreadUtil.runOnUiThread {
      try {
        val window = reactApplicationContext.currentActivity?.window
        if (window != null) {
          if (enabled) {
            window.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
          } else {
            window.clearFlags(WindowManager.LayoutParams.FLAG_SECURE)
          }
        }
        promise.resolve(null)
      } catch (e: Exception) {
        promise.reject("E_SCREEN_SEC", "Failed to update screen security", e)
      }
    }
  }

  @ReactMethod
  fun isBiometricAvailable(promise: Promise) {
    try {
      val manager = BiometricManager.from(reactApplicationContext)
      val canAuth =
          manager.canAuthenticate(
              BiometricManager.Authenticators.BIOMETRIC_STRONG or
                  BiometricManager.Authenticators.BIOMETRIC_WEAK,
          )
      promise.resolve(canAuth == BiometricManager.BIOMETRIC_SUCCESS)
    } catch (e: Exception) {
      promise.resolve(false)
    }
  }

  @ReactMethod
  fun getBiometricType(promise: Promise) {
    try {
      val manager = BiometricManager.from(reactApplicationContext)
      val canAuth =
          manager.canAuthenticate(
              BiometricManager.Authenticators.BIOMETRIC_STRONG or
                  BiometricManager.Authenticators.BIOMETRIC_WEAK,
          )
      if (canAuth != BiometricManager.BIOMETRIC_SUCCESS) {
        promise.resolve("none")
        return
      }
      val pm = reactApplicationContext.packageManager
      val hasFace =
          Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q &&
              pm.hasSystemFeature(PackageManager.FEATURE_FACE)
      val hasFingerprint = pm.hasSystemFeature(PackageManager.FEATURE_FINGERPRINT)
      when {
        hasFace -> promise.resolve("face")
        hasFingerprint -> promise.resolve("fingerprint")
        else -> promise.resolve("biometric")
      }
    } catch (_: Exception) {
      promise.resolve("none")
    }
  }

  @ReactMethod
  fun authenticateBiometric(title: String, subtitle: String, promise: Promise) {
    UiThreadUtil.runOnUiThread {
      val activity = reactApplicationContext.currentActivity as? FragmentActivity
      if (activity == null) {
        promise.reject("E_NO_ACTIVITY", "No active FragmentActivity for biometric prompt")
        return@runOnUiThread
      }

      val executor = ContextCompat.getMainExecutor(activity)
      var settled = false
      val prompt =
          BiometricPrompt(
              activity,
              executor,
              object : BiometricPrompt.AuthenticationCallback() {
                override fun onAuthenticationSucceeded(
                    result: BiometricPrompt.AuthenticationResult,
                ) {
                  if (!settled) {
                    settled = true
                    promise.resolve(true)
                  }
                }

                override fun onAuthenticationError(errorCode: Int, errString: CharSequence) {
                  if (!settled) {
                    settled = true
                    promise.reject("E_BIOMETRIC_AUTH", errString.toString())
                  }
                }
              },
          )

      val promptInfo =
          BiometricPrompt.PromptInfo.Builder()
              .setTitle(title)
              .setSubtitle(subtitle)
              .setNegativeButtonText("Use Passcode")
              .build()

      prompt.authenticate(promptInfo)
    }
  }

  @ReactMethod
  fun setSecurePreference(key: String, value: String, promise: Promise) {
    try {
      val prefs =
          reactApplicationContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
      prefs.edit().putString(key, value).apply()
      promise.resolve(null)
    } catch (e: Exception) {
      promise.reject("E_PREFS_WRITE", "Failed to save preference", e)
    }
  }

  @ReactMethod
  fun getSecurePreference(key: String, promise: Promise) {
    try {
      val prefs =
          reactApplicationContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
      promise.resolve(prefs.getString(key, null))
    } catch (e: Exception) {
      promise.reject("E_PREFS_READ", "Failed to read preference", e)
    }
  }

  @ReactMethod
  fun clearSecurePreferences(promise: Promise) {
    try {
      val prefs =
          reactApplicationContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
      prefs.edit().clear().apply()
      val keyStore = KeyStore.getInstance(ANDROID_KEYSTORE).apply { load(null) }
      if (keyStore.containsAlias(KEYSTORE_ALIAS)) {
        keyStore.deleteEntry(KEYSTORE_ALIAS)
      }
      val attachDir = File(reactApplicationContext.filesDir, ATTACHMENTS_DIR)
      if (attachDir.exists()) {
        attachDir.deleteRecursively()
      }
      promise.resolve(null)
    } catch (e: Exception) {
      promise.reject("E_RESET", "Failed to clear vault security state", e)
    }
  }

  @ReactMethod
  fun pickAndEncryptAttachment(dekBase64: String, promise: Promise) {
    val activity = reactApplicationContext.currentActivity
    if (activity == null) {
      promise.reject("E_NO_ACTIVITY", "No active activity for file picker")
      return
    }
    if (pendingAttachmentPromise != null) {
      promise.reject("E_PICKER_BUSY", "Attachment picker is already open")
      return
    }

    pendingAttachmentPromise = promise
    pendingAttachmentDek = dekBase64

    val intent =
        Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
          addCategory(Intent.CATEGORY_OPENABLE)
          type = "*/*"
          putExtra(Intent.EXTRA_MIME_TYPES, arrayOf("image/*", "application/pdf"))
        }
    activity.startActivityForResult(intent, PICK_ATTACHMENT_REQUEST)
  }

  @ReactMethod
  fun decryptAttachmentToBase64(
      encryptedFileName: String,
      dekBase64: String,
      promise: Promise,
  ) {
    try {
      val dir = File(reactApplicationContext.filesDir, ATTACHMENTS_DIR)
      val file = File(dir, encryptedFileName)
      if (!file.exists()) {
        promise.reject("E_ATTACH_MISSING", "Encrypted attachment file not found")
        return
      }
      val raw = file.readBytes()
      if (raw.size <= GCM_IV_LENGTH) {
        promise.reject("E_ATTACH_CORRUPT", "Invalid encrypted attachment format")
        return
      }
      val iv = raw.copyOfRange(0, GCM_IV_LENGTH)
      val encrypted = raw.copyOfRange(GCM_IV_LENGTH, raw.size)

      val keyBytes = Base64.decode(dekBase64, Base64.NO_WRAP)
      val keySpec = SecretKeySpec(keyBytes, "AES")
      val cipher = Cipher.getInstance("AES/GCM/NoPadding")
      cipher.init(Cipher.DECRYPT_MODE, keySpec, GCMParameterSpec(GCM_TAG_LENGTH_BITS, iv))
      val plainBytes = cipher.doFinal(encrypted)
      promise.resolve(Base64.encodeToString(plainBytes, Base64.NO_WRAP))
    } catch (e: Exception) {
      promise.reject("E_ATTACH_DECRYPT", "Failed to decrypt attachment", e)
    }
  }

  @ReactMethod
  fun deleteEncryptedAttachment(encryptedFileName: String, promise: Promise) {
    try {
      val dir = File(reactApplicationContext.filesDir, ATTACHMENTS_DIR)
      val file = File(dir, encryptedFileName)
      if (file.exists()) {
        file.delete()
      }
      promise.resolve(null)
    } catch (e: Exception) {
      promise.reject("E_ATTACH_DELETE", "Failed to delete encrypted attachment", e)
    }
  }

  @ReactMethod
  fun writeEncryptedAttachmentFromBase64(
      plainBase64: String,
      dekBase64: String,
      promise: Promise,
  ) {
    try {
      val plainBytes = Base64.decode(plainBase64, Base64.NO_WRAP)
      val keyBytes = Base64.decode(dekBase64, Base64.NO_WRAP)
      val keySpec = SecretKeySpec(keyBytes, "AES")
      val iv = ByteArray(GCM_IV_LENGTH)
      secureRandom.nextBytes(iv)

      val cipher = Cipher.getInstance("AES/GCM/NoPadding")
      cipher.init(Cipher.ENCRYPT_MODE, keySpec, GCMParameterSpec(GCM_TAG_LENGTH_BITS, iv))
      val encrypted = cipher.doFinal(plainBytes)

      val dir = File(reactApplicationContext.filesDir, ATTACHMENTS_DIR)
      if (!dir.exists()) {
        dir.mkdirs()
      }
      val opaqueName = "${UUID.randomUUID()}.enc"
      File(dir, opaqueName).outputStream().use { out ->
        out.write(iv)
        out.write(encrypted)
      }
      promise.resolve(opaqueName)
    } catch (e: Exception) {
      promise.reject("E_ATTACH_WRITE", "Failed to restore encrypted attachment", e)
    }
  }

  @ReactMethod
  fun exportBackupFile(
      suggestedName: String,
      contentUtf8: String,
      promise: Promise,
  ) {
    val activity = reactApplicationContext.currentActivity
    if (activity == null) {
      promise.reject("E_NO_ACTIVITY", "No active activity for export")
      return
    }
    pendingExportPromise = promise
    pendingExportContent = contentUtf8
    val intent =
        Intent(Intent.ACTION_CREATE_DOCUMENT).apply {
          addCategory(Intent.CATEGORY_OPENABLE)
          type = "application/octet-stream"
          putExtra(Intent.EXTRA_TITLE, suggestedName)
        }
    activity.startActivityForResult(intent, EXPORT_BACKUP_REQUEST)
  }

  @ReactMethod
  fun importBackupFile(promise: Promise) {
    val activity = reactApplicationContext.currentActivity
    if (activity == null) {
      promise.reject("E_NO_ACTIVITY", "No active activity for import")
      return
    }
    pendingImportPromise = promise
    val intent =
        Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
          addCategory(Intent.CATEGORY_OPENABLE)
          type = "*/*"
        }
    activity.startActivityForResult(intent, IMPORT_BACKUP_REQUEST)
  }

  @ReactMethod
  fun pickProfilePhotoDataUri(promise: Promise) {
    val activity = reactApplicationContext.currentActivity
    if (activity == null) {
      promise.reject("E_NO_ACTIVITY", "No active activity for photo picker")
      return
    }
    pendingProfilePhotoPromise = promise
    val intent =
        Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
          addCategory(Intent.CATEGORY_OPENABLE)
          type = "image/*"
        }
    activity.startActivityForResult(intent, PICK_PROFILE_PHOTO_REQUEST)
  }

  @ReactMethod
  fun copyToClipboard(text: String, promise: Promise) {
    try {
      val clipboard =
          reactApplicationContext.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
      clipboard.setPrimaryClip(ClipData.newPlainText("MyVault", text))
      promise.resolve(null)
    } catch (e: Exception) {
      promise.reject("E_CLIPBOARD", "Failed to copy to clipboard", e)
    }
  }

  @ReactMethod
  fun shareDecryptedAttachment(
      encryptedFileName: String,
      mimeType: String,
      title: String,
      dekBase64: String,
      promise: Promise,
  ) {
    try {
      val srcDir = File(reactApplicationContext.filesDir, ATTACHMENTS_DIR)
      val srcFile = File(srcDir, encryptedFileName)
      if (!srcFile.exists()) {
        promise.reject("E_SHARE_MISSING", "Encrypted file not found")
        return
      }
      val raw = srcFile.readBytes()
      if (raw.size <= GCM_IV_LENGTH) {
        promise.reject("E_SHARE_CORRUPT", "Invalid encrypted file")
        return
      }
      val iv = raw.copyOfRange(0, GCM_IV_LENGTH)
      val encrypted = raw.copyOfRange(GCM_IV_LENGTH, raw.size)
      val keyBytes = Base64.decode(dekBase64, Base64.NO_WRAP)
      val keySpec = SecretKeySpec(keyBytes, "AES")
      val cipher = Cipher.getInstance("AES/GCM/NoPadding")
      cipher.init(Cipher.DECRYPT_MODE, keySpec, GCMParameterSpec(GCM_TAG_LENGTH_BITS, iv))
      val plainBytes = cipher.doFinal(encrypted)

      val shareDir = File(reactApplicationContext.cacheDir, "shared_docs")
      if (!shareDir.exists()) {
        shareDir.mkdirs()
      }
      val ext =
          when {
            mimeType.contains("pdf") -> "pdf"
            mimeType.contains("png") -> "png"
            else -> "jpg"
          }
      val safeTitle = title.replace(Regex("[^A-Za-z0-9_-]"), "_").ifEmpty { "MyVault_Doc" }
      val tempFile = File(shareDir, "$safeTitle.$ext")
      tempFile.writeBytes(plainBytes)

      val uri =
          FileProvider.getUriForFile(
              reactApplicationContext,
              "${reactApplicationContext.packageName}.fileprovider",
              tempFile,
          )
      val shareIntent =
          Intent(Intent.ACTION_SEND).apply {
            type = mimeType
            putExtra(Intent.EXTRA_STREAM, uri)
            putExtra(Intent.EXTRA_SUBJECT, title)
            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
          }
      val chooser =
          Intent.createChooser(shareIntent, "Share $title").apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
          }
      reactApplicationContext.startActivity(chooser)
      promise.resolve(null)
    } catch (e: Exception) {
      promise.reject("E_SHARE_FILE", "Failed to share document", e)
    }
  }
}
