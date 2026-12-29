package io.sessionlab.host

import java.net.URI
import java.util.UUID

/** UX state only. There is intentionally no native Connected/Authorized state. */
enum class Phase { PENDING, RETURNED }
data class Attempt(val id: String, val createdAt: Long, val phase: Phase)
enum class ReturnResult { RETURNED, INVALID, NO_ATTEMPT, MISMATCH, EXPIRED, REPLAY, SAVE_FAILED }
interface AttemptStore {
    fun load(): Attempt?
    fun save(attempt: Attempt): Boolean
}
class AttemptCoordinator(private val store: AttemptStore, private val now: () -> Long = System::currentTimeMillis,
                         private val newId: () -> String = { UUID.randomUUID().toString() }) {
    companion object {
        const val TTL_MS = 15 * 60 * 1000L
        private val idPattern = Regex("[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}")
        fun validId(id: String) = idPattern.matches(id)
        fun parseReturn(raw: String): String? {
            val uri = try { URI(raw) } catch (_: Exception) { return null }
            if (uri.scheme != "sessionlab" || uri.rawAuthority != "return" ||
                !uri.rawPath.isNullOrEmpty() || uri.rawFragment != null) return null
            val query = uri.rawQuery ?: return null
            if (!query.startsWith("attempt=")) return null
            return query.removePrefix("attempt=").takeIf(::validId)
        }
    }
    fun current(): Attempt? = store.load()?.takeIf { validId(it.id) && it.createdAt >= 0 }
    fun expired(attempt: Attempt): Boolean {
        val t = now()
        // Wall-clock rollback fails closed; subtraction safe once both values are non-negative.
        return t < attempt.createdAt || t - attempt.createdAt >= TTL_MS
    }
    fun start(): Attempt? {
        val id = newId()
        require(validId(id))
        val attempt = Attempt(id, now(), Phase.PENDING)
        return attempt.takeIf { store.save(it) }
    }
    fun reopen(): Attempt? = current()?.takeIf { it.phase == Phase.PENDING && !expired(it) }
    fun accept(raw: String): ReturnResult {
        val id = parseReturn(raw) ?: return ReturnResult.INVALID
        val attempt = current() ?: return ReturnResult.NO_ATTEMPT
        if (attempt.id != id) return ReturnResult.MISMATCH
        if (expired(attempt)) return ReturnResult.EXPIRED
        if (attempt.phase == Phase.RETURNED) return ReturnResult.REPLAY
        return if (store.save(attempt.copy(phase = Phase.RETURNED))) ReturnResult.RETURNED
        else ReturnResult.SAVE_FAILED
    }
}
