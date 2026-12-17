package com.jksporttv.nativeapp.notifications

import android.Manifest
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.widget.Toast
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import com.jksporttv.nativeapp.MainActivity
import com.jksporttv.nativeapp.R
import com.jksporttv.nativeapp.model.MatchItem
import com.jksporttv.nativeapp.model.MatchReminder

object NativeActions {

    private const val CHANNEL_ID = "jksport_match_alerts"
    private const val CHANNEL_NAME = "Match Kickoff & Live Alerts"

    fun ensureChannel(context: Context) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val mgr = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            val existing = mgr.getNotificationChannel(CHANNEL_ID)
            if (existing == null) {
                val channel = NotificationChannel(
                    CHANNEL_ID,
                    CHANNEL_NAME,
                    NotificationManager.IMPORTANCE_HIGH
                ).apply {
                    description = "Alerts when followed or reminded matches start or go live"
                }
                mgr.createNotificationChannel(channel)
            }
        }
    }

    fun hasNotificationPermission(context: Context): Boolean {
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            ContextCompat.checkSelfPermission(
                context,
                Manifest.permission.POST_NOTIFICATIONS
            ) == PackageManager.PERMISSION_GRANTED
        } else {
            true
        }
    }

    fun showMatchAlertNotification(context: Context, reminder: MatchReminder, isLiveNow: Boolean) {
        ensureChannel(context)
        if (!hasNotificationPermission(context)) return

        val intent = Intent(context, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP
        }
        val pending = PendingIntent.getActivity(
            context,
            reminder.matchId.hashCode(),
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val bodyText = if (isLiveNow) {
            "${reminder.sportLabel} match is LIVE now! Tap to watch."
        } else {
            "${reminder.sportLabel} match starts soon on JK Sport TV."
        }

        val notif = NotificationCompat.Builder(context, CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_notif_play)
            .setContentTitle("JK Sport TV: ${reminder.title}")
            .setContentText(bodyText)
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setAutoCancel(true)
            .setContentIntent(pending)
            .build()

        runCatching {
            NotificationManagerCompat.from(context).notify(reminder.matchId.hashCode(), notif)
        }
    }

    fun shareMatchScore(context: Context, match: MatchItem) {
        val scoreLine = if (match.homeScore != "–" || match.awayScore != "–") {
            "${match.homeName} ${match.homeScore} - ${match.awayScore} ${match.awayName}"
        } else {
            match.title
        }
        val text = "Watch LIVE on JK Sport TV\n${match.sportLabel} · ${match.tournament}\n$scoreLine"
        val sendIntent = Intent(Intent.ACTION_SEND).apply {
            type = "text/plain"
            putExtra(Intent.EXTRA_SUBJECT, match.title)
            putExtra(Intent.EXTRA_TEXT, text)
        }
        val chooser = Intent.createChooser(sendIntent, "Share Match")
        chooser.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        runCatching { context.startActivity(chooser) }
    }

    fun shareTitle(context: Context, title: String, subtitle: String) {
        val sendIntent = Intent(Intent.ACTION_SEND).apply {
            type = "text/plain"
            putExtra(Intent.EXTRA_SUBJECT, title)
            putExtra(Intent.EXTRA_TEXT, "$title ($subtitle) — Streaming on JK Sport TV")
        }
        val chooser = Intent.createChooser(sendIntent, "Share Stream")
        chooser.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        runCatching { context.startActivity(chooser) }
    }

    fun openInExternalPlayer(context: Context, url: String, isHls: Boolean, title: String) {
        val intent = Intent(Intent.ACTION_VIEW).apply {
            setDataAndType(
                Uri.parse(url),
                if (isHls) "application/x-mpegURL" else "video/*"
            )
            putExtra("title", title)
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        val chooser = Intent.createChooser(intent, "Open in VLC / MX Player")
        chooser.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        runCatching {
            context.startActivity(chooser)
        }.onFailure {
            Toast.makeText(context, "No external video player found", Toast.LENGTH_SHORT).show()
        }
    }
}
