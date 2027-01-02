package io.github.ccalice07.dailyrecord

import android.content.Intent
import android.net.Uri
import androidx.activity.result.ActivityResult
import androidx.health.connect.client.HealthConnectClient
import androidx.health.connect.client.PermissionController
import androidx.health.connect.client.permission.HealthPermission
import androidx.health.connect.client.records.SleepSessionRecord
import androidx.health.connect.client.request.ReadRecordsRequest
import androidx.health.connect.client.time.TimeRangeFilter
import com.getcapacitor.JSArray
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.ActivityCallback
import com.getcapacitor.annotation.CapacitorPlugin
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.launch
import java.time.Instant
import java.time.OffsetDateTime
import java.time.ZoneId
import java.time.ZoneOffset
import java.time.format.DateTimeFormatter
import java.time.temporal.ChronoUnit

/**
 * 健康日誌 — reads sleep from Health Connect (Samsung Health, Google 健康, watches) for js/healthconnect.js.
 * Read only, and only sleep sessions. The web side turns the result into "start,end" lines and hands them to the
 * same import as Apple 健康 (js/day.js importHealthSleep), which only fills days that have no sleep yet.
 *   status()        → { available: "ok" | "update" | "none", granted }
 *   request()       → { granted }   (Health Connect's own permission screen)
 *   read({ days })  → { sessions: [{ start, end }] }   asleep parts only (awake / out-of-bed stages left out)
 *   openSettings()  → Health Connect's settings, or its Play Store page when it must be installed or updated
 *   launchReason()  → { reason: "rationale" | "" }   opened from Health Connect's 「為什麼要這個權限」 link
 * Event "rationale" when that link opens the running app.
 */
@CapacitorPlugin(name = "HealthSleep")
class HealthSleepPlugin : Plugin() {
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main)
    private val perms = setOf(HealthPermission.getReadPermission(SleepSessionRecord::class))
    private val awake = setOf(
        SleepSessionRecord.STAGE_TYPE_AWAKE,
        SleepSessionRecord.STAGE_TYPE_OUT_OF_BED,
        SleepSessionRecord.STAGE_TYPE_AWAKE_IN_BED,
    )
    private val fmt = DateTimeFormatter.ofPattern("yyyy-MM-dd'T'HH:mm:ssXXX")

    private fun sdk() = HealthConnectClient.getSdkStatus(context)
    private fun client() = HealthConnectClient.getOrCreate(context)

    override fun handleOnDestroy() { scope.cancel() }

    override fun handleOnNewIntent(intent: Intent) {
        super.handleOnNewIntent(intent)
        if (isRationale(intent)) notifyListeners("rationale", JSObject())
    }

    private fun isRationale(i: Intent?) = i != null &&
        (i.action == "androidx.health.ACTION_SHOW_PERMISSIONS_RATIONALE" || i.action == "android.intent.action.VIEW_PERMISSION_USAGE")

    @PluginMethod
    fun launchReason(call: PluginCall) {
        call.resolve(JSObject().put("reason", if (isRationale(activity?.intent)) "rationale" else ""))
    }

    @PluginMethod
    fun status(call: PluginCall) {
        val s = sdk()
        val available = when (s) {
            HealthConnectClient.SDK_AVAILABLE -> "ok"
            HealthConnectClient.SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED -> "update"
            else -> "none"
        }
        if (s != HealthConnectClient.SDK_AVAILABLE) {
            call.resolve(JSObject().put("available", available).put("granted", false)); return
        }
        scope.launch {
            try {
                val granted = client().permissionController.getGrantedPermissions().containsAll(perms)
                call.resolve(JSObject().put("available", available).put("granted", granted))
            } catch (e: Exception) { call.reject(e.message ?: "status failed", "failed", e) }
        }
    }

    @PluginMethod
    fun request(call: PluginCall) {
        if (sdk() != HealthConnectClient.SDK_AVAILABLE) { call.reject("Health Connect is not available", "unavailable"); return }
        val intent = PermissionController.createRequestPermissionResultContract().createIntent(context, perms)
        startActivityForResult(call, intent, "onPermissionResult")
    }

    @ActivityCallback
    private fun onPermissionResult(call: PluginCall?, result: ActivityResult) {
        if (call == null) return
        val got = PermissionController.createRequestPermissionResultContract().parseResult(result.resultCode, result.data)
        if (got.containsAll(perms)) { call.resolve(JSObject().put("granted", true)); return }
        // Some versions return nothing here even after 允許: ask Health Connect itself.
        scope.launch {
            val granted = try { client().permissionController.getGrantedPermissions().containsAll(perms) } catch (e: Exception) { false }
            call.resolve(JSObject().put("granted", granted))
        }
    }

    @PluginMethod
    fun read(call: PluginCall) {
        if (sdk() != HealthConnectClient.SDK_AVAILABLE) { call.reject("Health Connect is not available", "unavailable"); return }
        val days = (call.getInt("days") ?: 30).coerceIn(1, 90)
        scope.launch {
            try {
                val end = Instant.now()
                val start = end.minus(days.toLong(), ChronoUnit.DAYS)
                val out = JSArray()
                var token: String? = null
                do {
                    val resp = client().readRecords(
                        ReadRecordsRequest(SleepSessionRecord::class, TimeRangeFilter.between(start, end), pageToken = token)
                    )
                    for (r in resp.records) for ((a, b) in asleep(r)) {
                        out.put(JSObject().put("start", iso(a, r.startZoneOffset)).put("end", iso(b, r.endZoneOffset)))
                    }
                    token = resp.pageToken
                } while (token != null)
                call.resolve(JSObject().put("sessions", out))
            } catch (e: SecurityException) {
                call.reject("Permission to read sleep not granted", "not_granted")
            } catch (e: Exception) {
                call.reject(e.message ?: "read failed", "failed", e)
            }
        }
    }

    @PluginMethod
    fun openSettings(call: PluginCall) {
        try {
            val intent = if (sdk() == HealthConnectClient.SDK_AVAILABLE) Intent(HealthConnectClient.ACTION_HEALTH_CONNECT_SETTINGS)
            else Intent(Intent.ACTION_VIEW, Uri.parse("market://details?id=com.google.android.apps.healthdata&url=healthconnect%3A%2F%2Fonboarding"))
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            context.startActivity(intent)
            call.resolve()
        } catch (e: Exception) { call.reject(e.message ?: "cannot open", "failed", e) }
    }

    // The asleep parts of a session: its stages without the awake ones, or the whole session when it has no stages.
    private fun asleep(r: SleepSessionRecord): List<Pair<Instant, Instant>> {
        if (r.stages.isEmpty()) return listOf(r.startTime to r.endTime)
        return r.stages.filter { it.stage !in awake && it.endTime > it.startTime }.sortedBy { it.startTime }.map { it.startTime to it.endTime }
    }

    private fun iso(t: Instant, off: ZoneOffset?): String =
        OffsetDateTime.ofInstant(t, off ?: ZoneId.systemDefault().rules.getOffset(t)).format(fmt)
}
