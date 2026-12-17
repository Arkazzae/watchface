package io.github.arkazzae.watchface.ui

import org.junit.Assert.assertEquals
import org.junit.Test

class WedgeTest {
    @Test
    fun fullTurnCoversTheWholeDial() {
        assertEquals(WedgeShape.FULL, wedgeShape(360f))
        assertEquals(WedgeShape.FULL, wedgeShape(359.95f))
        assertEquals(WedgeShape.FULL, wedgeShape(1f * 360f))
        assertEquals(WedgeShape.FULL, wedgeShape(400f))
    }

    @Test
    fun nothingTurnedShowsNothing() {
        assertEquals(WedgeShape.EMPTY, wedgeShape(0f))
        assertEquals(WedgeShape.EMPTY, wedgeShape(-10f))
    }

    @Test
    fun anythingBetweenIsASlice() {
        assertEquals(WedgeShape.SLICE, wedgeShape(0.5f))
        assertEquals(WedgeShape.SLICE, wedgeShape(180f))
        assertEquals(WedgeShape.SLICE, wedgeShape(359f))
    }
}
