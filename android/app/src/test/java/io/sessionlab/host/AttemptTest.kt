package io.sessionlab.host

import org.junit.Assert.*
import org.junit.Test

class AttemptTest {
    private val a = "a6a7a83f-7346-4bac-8d59-93cb53275cee"
    private val b = "380fad6e-0f02-4f75-9acc-f1375175e41a"
    private val store = object : AttemptStore {
        var saved: Attempt? = null
        var fail = false
        override fun load() = saved
        override fun save(attempt: Attempt): Boolean {
            if (fail) return false
            saved = attempt
            return true
        }
    }
    private var time = 1000L
    private fun coordinator(id: String = a) = AttemptCoordinator(store, { time }, { id })
    private fun link(id: String) = "sessionlab://return?attempt=$id"
    @Test fun startPersistsBeforeReturn() {
        val attempt = coordinator().start()
        assertEquals(attempt, store.saved)
        assertEquals(Phase.PENDING, attempt?.phase)
    }
    @Test fun reconstructedCoordinatorRestoresPendingAndAcceptsReturn() {
        coordinator().start()
        val recreated = coordinator()
        assertEquals(a, recreated.reopen()?.id)
        assertEquals(ReturnResult.RETURNED, recreated.accept(link(a)))
        assertEquals(Phase.RETURNED, coordinator().current()?.phase)
        assertNull(recreated.reopen())
    }
    @Test fun replayDoesNotMutate() {
        coordinator().start()
        assertEquals(ReturnResult.RETURNED, coordinator().accept(link(a)))
        val before = store.saved
        assertEquals(ReturnResult.REPLAY, coordinator().accept(link(a)))
        assertEquals(before, store.saved)
    }
    @Test fun oldAttemptDoesNotOverwriteNewAttempt() {
        coordinator().start()
        coordinator(b).start()
        assertEquals(ReturnResult.MISMATCH, coordinator().accept(link(a)))
        assertEquals(b, store.saved?.id)
    }
    @Test fun forgedExtraParametersCannotClaimApproval() {
        coordinator().start()
        for (bad in listOf(link(a)+"&approved=true", link(a)+"&attempt=$a", link(a)+"#approved",
            "https://return?attempt=$a", "sessionlab://other?attempt=$a", "sessionlab://return/path?attempt=$a",
            "sessionlab://evil@return?attempt=$a", "sessionlab://return:1?attempt=$a", "sessionlab://return?attempt=bad")) {
            assertEquals(bad, ReturnResult.INVALID, coordinator().accept(bad))
        }
        assertEquals(Phase.PENDING, store.saved?.phase)
    }
    @Test fun expiredReturnRejectedAtBoundary() {
        coordinator().start()
        time += AttemptCoordinator.TTL_MS
        assertNull(coordinator().reopen())
        assertEquals(ReturnResult.EXPIRED, coordinator().accept(link(a)))
    }
    @Test fun clockRollbackFailsClosed() {
        coordinator().start()
        time--
        assertEquals(ReturnResult.EXPIRED, coordinator().accept(link(a)))
    }
    @Test fun returnWithoutAttemptIgnored() {
        assertEquals(ReturnResult.NO_ATTEMPT, coordinator().accept(link(a)))
    }
    @Test fun failedStartDoesNotLaunch() {
        store.fail = true
        assertNull(coordinator().start())
        assertNull(store.saved)
    }
    @Test fun failedReturnPreservesPending() {
        coordinator().start()
        store.fail = true
        assertEquals(ReturnResult.SAVE_FAILED, coordinator().accept(link(a)))
        assertEquals(Phase.PENDING, store.saved?.phase)
    }
    @Test fun corruptRestoredAttemptIgnored() {
        store.saved = Attempt("bad", time, Phase.PENDING)
        assertNull(coordinator().current())
        assertEquals(ReturnResult.NO_ATTEMPT, coordinator().accept(link(a)))
    }
}
