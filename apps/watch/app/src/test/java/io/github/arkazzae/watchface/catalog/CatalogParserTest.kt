package io.github.arkazzae.watchface.catalog

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class CatalogParserTest {
    private val sha = "a".repeat(64)

    private fun face(id: String, extra: String = "", category: String = "gaming") = """
        {"id": "$id", "version": 1, "name": {"en": "${id.replaceFirstChar { it.uppercase() }}", "pl": "PL $id"},
         "category": "$category", "package": "io.github.arkazzae.watchface.watchfacepush.$id",
         "file": "$id.apk", "size": 916211, "sha256": "$sha", "preview": "$id.png" $extra}
    """

    private fun catalog(vararg faces: String, schema: Int = 1) =
        """{"schema": $schema, "release": "v0.1.1", "faces": [${faces.joinToString(",")}]}"""

    private fun ok(text: String) = (CatalogParser.parse(text) as ParseResult.Ok).catalog

    @Test
    fun readsTheContract() {
        val c = ok(catalog(face("redline", """, "ambient": "redline-always-on.png"""")))
        assertEquals("v0.1.1", c.release)
        val f = c.faces.single()
        assertEquals("redline", f.id)
        assertEquals(Category.GAMING, f.category)
        assertEquals(916211L, f.size)
        assertEquals("redline-always-on.png", f.ambient)
        assertEquals("io.github.arkazzae.watchface.watchfacepush.redline", f.packageName)
    }

    @Test
    fun namesFollowTheWatchLanguageWithEnglishAsFallback() {
        val f = ok(catalog(face("redline"))).faces.single()
        assertEquals("PL redline", f.name("pl"))
        assertEquals("Redline", f.name("de"))
    }

    @Test
    fun ambientIsOptional() {
        assertNull(ok(catalog(face("orbit"))).faces.single().ambient)
        assertNull(ok(catalog(face("orbit", """, "ambient": null"""))).faces.single().ambient)
    }

    @Test
    fun unknownCategoryKeepsTheFaceWithoutCategory() {
        val c = ok(catalog(face("orbit", category = "space-opera"), face("pulsar", category = "sci-fi")))
        assertEquals(2, c.faces.size)
        assertNull(c.faces[0].category)
        assertEquals(listOf(Category.SCI_FI), c.categories)
    }

    @Test
    fun unknownFieldsAreIgnored() {
        val c = ok("""{"schema": 1, "release": "v0.1.1", "future": {"x": 1}, "faces": [${face("orbit", """, "colour": "red"""")}]}""")
        assertEquals(1, c.faces.size)
    }

    @Test
    fun newerSchemaAsksForAnUpdate() {
        assertEquals(ParseResult.TooNew(2), CatalogParser.parse(catalog(face("orbit"), schema = 2)))
    }

    @Test
    fun brokenEntriesAreDroppedOneByOne() {
        val badSha = face("cathode").replace(sha, "XYZ")
        val badFile = face("perimeter").replace("perimeter.apk", "../perimeter.apk")
        val badId = face("Shelter")
        val c = ok(catalog(face("orbit"), badSha, badFile, badId, face("orbit")))
        assertEquals(listOf("orbit"), c.faces.map { it.id })
    }

    @Test
    fun notJsonIsInvalid() {
        assertTrue(CatalogParser.parse("<html>") is ParseResult.Invalid)
        assertTrue(CatalogParser.parse("""{"release": "v1", "faces": []}""") is ParseResult.Invalid)
        assertTrue(CatalogParser.parse("""{"schema": 1, "release": "../x", "faces": []}""") is ParseResult.Invalid)
    }
}
