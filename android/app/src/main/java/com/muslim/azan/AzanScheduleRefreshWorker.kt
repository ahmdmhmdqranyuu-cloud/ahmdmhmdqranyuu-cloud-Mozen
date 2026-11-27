package com.muslim.azan

import android.content.Context
import android.util.Log
import androidx.work.CoroutineWorker
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.util.concurrent.TimeUnit

/**
 * Background maintenance Worker ensuring the 7-day rolling AlarmManager Azan & reminder
 * schedule stays topped up automatically every 12 hours under Android 12-16 Doze & App Standby,
 * even if the user hasn't opened the app recently.
 */
class AzanScheduleRefreshWorker(
    appContext: Context,
    params: WorkerParameters
) : CoroutineWorker(appContext, params) {

    override suspend fun doWork(): Result = withContext(Dispatchers.IO) {
        return@withContext try {
            BootReceiver.recalculateAndScheduleAll(applicationContext)
            Result.success()
        } catch (t: Throwable) {
            Log.e(TAG, "AzanScheduleRefreshWorker failed", t)
            Result.retry()
        }
    }

    companion object {
        private const val TAG = "AzanRefreshWorker"
    }
}

object AzanScheduleRefreshScheduler {
    private const val UNIQUE_WORK_NAME = "rafeeq_azan_schedule_refresh"
    private const val TAG = "AzanRefreshScheduler"

    fun ensureScheduled(context: Context) {
        try {
            val request = PeriodicWorkRequestBuilder<AzanScheduleRefreshWorker>(
                12, TimeUnit.HOURS,
                2, TimeUnit.HOURS
            ).build()
            WorkManager.getInstance(context.applicationContext).enqueueUniquePeriodicWork(
                UNIQUE_WORK_NAME,
                ExistingPeriodicWorkPolicy.KEEP,
                request
            )
        } catch (t: Throwable) {
            Log.w(TAG, "Unable to enqueue periodic Azan schedule refresh worker", t)
        }
    }
}
