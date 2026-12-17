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
         "file": "$id/$id-1.apk", "size": 916211, "sha256": "$sha", "preview": "$id/$id-1.png" $extra}
    """

    private fun catalog(vararg faces: String, schema: Int = 1, base: String? = null) =
        """{"schema": $schema, ${base?.let { "\"base\": $it, " } ?: ""}"faces": [${faces.joinToString(",")}]}"""

    private fun ok(text: String) = (CatalogParser.parse(text) as ParseResult.Ok).catalog

    @Test
    fun readsTheContract() {
        val c = ok(catalog(face("redline", """, "ambient": "redline/redline-1-always-on.png"""")))
        assertNull(c.base)
        val f = c.faces.single()
        assertEquals("redline", f.id)
        assertEquals(Category.GAMING, f.category)
        assertEquals(916211L, f.size)
        assertEquals("redline/redline-1.apk", f.file)
        assertEquals("redline/redline-1-always-on.png", f.ambient)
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
        val badFile = face("perimeter").replace("perimeter/perimeter-1.apk", "../perimeter.apk")
        val badId = face("Shelter")
        val c = ok(catalog(face("orbit"), badSha, badFile, badId, face("orbit")))
        assertEquals(listOf("orbit"), c.faces.map { it.id })
    }

    @Test
    fun notJsonIsInvalid() {
        assertTrue(CatalogParser.parse("<html>") is ParseResult.Invalid)
        assertTrue(CatalogParser.parse("""{"faces": []}""") is ParseResult.Invalid)
    }

    @Test
    fun pathsAreUpToThreePlainSegments() {
        fun kept(path: String) =
            (CatalogParser.parse(catalog(face("orbit").replace("orbit/orbit-1.apk", path))) as? ParseResult.Ok)?.catalog?.faces?.size == 1
        assertTrue(kept("Orbit-1.apk"))
        assertTrue(kept("a/b/Orbit-1.apk"))
        for (bad in listOf("a/b/c/Orbit-1.apk", "../Orbit-1.apk", "orbit/../Orbit-1.apk", "./Orbit-1.apk", "orbit//Orbit-1.apk",
            "/orbit/Orbit-1.apk", "orbit/Orbit-1.apk/", "orbit/Orbit 1.apk", "orbit\\Orbit-1.apk", "")) {
            assertTrue(bad, !kept(bad))
        }
    }

    @Test
    fun baseMustBeHttpsAndEndInASlash() {
        assertEquals("https://cdn.example.test/faces/", ok(catalog(face("orbit"), base = "\"https://cdn.example.test/faces/\"")).base)
        for (bad in listOf("\"http://cdn.example.test/faces/\"", "\"https://cdn.example.test/faces\"", "\"https:///faces/\"",
            "\"https://cdn.example.test/../\"", "\"https://user@cdn.example.test/\"", "\"https://cdn.example.test/?x=/\"",
            "\"\"", "1", "null", "\"ftp://cdn.example.test/\"")) {
            assertTrue(bad, CatalogParser.parse(catalog(face("orbit"), base = bad)) is ParseResult.Invalid)
        }
    }
}
