package io.sessionlab.host

import android.app.Activity
import android.content.ActivityNotFoundException
import android.content.Intent
import android.graphics.Color
import android.net.Uri
import android.os.Bundle
import android.widget.Button
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import android.util.AtomicFile
import java.io.File
import androidx.browser.customtabs.CustomTabsIntent

class MainActivity : Activity() {
    private lateinit var coordinator: AttemptCoordinator
    private lateinit var status: TextView
    private lateinit var notice: TextView
    private lateinit var reopen: Button
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val record = AtomicFile(File(filesDir, "attempt-v1"))
        coordinator = AttemptCoordinator(object : AttemptStore {
            override fun load(): Attempt? = runCatching {
                val fields = record.readFully().toString(Charsets.UTF_8).split('|')
                require(fields.size == 3)
                Attempt(fields[0], fields[1].toLong(), Phase.valueOf(fields[2]))
            }.getOrNull()
            override fun save(attempt: Attempt): Boolean {
                val output = runCatching { record.startWrite() }.getOrNull() ?: return false
                try {
                    output.write("${attempt.id}|${attempt.createdAt}|${attempt.phase.name}".toByteArray(Charsets.UTF_8))
                    output.fd.sync()
                    record.finishWrite(output)
                } catch (_: Exception) {
                    record.failWrite(output)
                    return false
                }
                return load() == attempt
            }
        })
        val layout = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundColor(Color.rgb(243, 247, 245))
            setPadding(dp(23), dp(32), dp(23), dp(24))
        }
        fun line(text: String, size: Float = 16f) = TextView(this).apply {
            this.text = text
            textSize = size
            setTextColor(Color.rgb(24,45,50))
            setPadding(0, dp(8), 0, dp(8))
            layout.addView(this)
        }
        line("SESSION RELAY", 13f)
        line("Browser handoff", 28f)
        line("A lifecycle lab using TensorPass AI Connect. The native app only tracks navigation, never wallet approval.")
        status = line("", 20f)
        val start = Button(this).apply { text = "Start new browser attempt" }
        layout.addView(start)
        start.setOnClickListener {
            val attempt = coordinator.start()
            if (attempt == null) notice.text = "Could not persist the attempt; nothing was launched."
            else open(attempt)
            render()
        }
        reopen = Button(this).apply { text = "Reopen pending attempt" }
        layout.addView(reopen)
        reopen.setOnClickListener {
            val attempt = coordinator.reopen()
            if (attempt == null) notice.text = "No unexpired pending attempt. Start a new one."
            else open(attempt)
            render()
        }
        notice = line("")
        line("After approval, the browser may remain open. Return using its link, Android Back, or the app switcher. Reopening may create a new browser tab. Connection status must be checked there.")
        line("Configured site: ${BuildConfig.LAB_URL}", 13f)
        setContentView(ScrollView(this).apply { addView(layout) })
        receive(intent)
        render()
    }
    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        receive(intent)
        render()
    }
    override fun onResume() {
        super.onResume()
        if (::status.isInitialized) render()
    }
    private fun receive(intent: Intent) {
        if (intent.action != Intent.ACTION_VIEW) return
        // The exported scheme can be invoked by any app. Even a matching ID does not prove approval.
        val result = coordinator.accept(intent.dataString.orEmpty())
        notice.text = when (result) {
            ReturnResult.RETURNED -> "Return recorded. Browser connection remains unknown to this app."
            ReturnResult.REPLAY -> "Duplicate return ignored."
            ReturnResult.EXPIRED -> "Expired return ignored."
            ReturnResult.MISMATCH, ReturnResult.INVALID, ReturnResult.NO_ATTEMPT -> "Unmatched or invalid return ignored."
            ReturnResult.SAVE_FAILED -> "Return could not be recorded. Status is unknown."
        }
    }
    private fun render() {
        val attempt = coordinator.current()
        val expired = attempt != null && coordinator.expired(attempt)
        status.text = when {
            attempt == null -> "No attempt"
            expired -> "Attempt expired · browser status unknown"
            attempt.phase == Phase.RETURNED -> "Returned · browser status unknown"
            else -> "Pending · browser status unknown"
        }
        reopen.isEnabled = attempt != null && !expired && attempt.phase == Phase.PENDING
    }
    private fun open(attempt: Attempt) {
        val uri = Uri.parse(BuildConfig.LAB_URL).buildUpon().appendQueryParameter("attempt", attempt.id).build()
        try {
            CustomTabsIntent.Builder().build().launchUrl(this, uri)
            notice.text = "Browser launched. Approval is not implied."
        } catch (_: ActivityNotFoundException) {
            notice.text = "No browser available. Install a supported browser and reopen."
        } catch (_: SecurityException) {
            notice.text = "Browser launch blocked. Reopen when available."
        }
    }
    private fun dp(value: Int) = (value * resources.displayMetrics.density + .5f).toInt()
}
