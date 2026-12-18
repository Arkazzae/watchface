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

    private fun color(id: String, order: Int, family: String = "prad", swatch: String = "#38DBE0") =
        face(id, """, "ambient":"$id/dim.png", "variant":{"family":"$family","color":{"en":"Azure","pl":"Lazur"},"swatch":"$swatch","order":$order}""")

    @Test
    fun pagesFollowTheFirstFamilyEntryButColorsFollowTheirOwnOrder() {
        val c = ok(catalog(color("pradirys", 1), face("orbit"), color("prad", 0), color("pradlimonka", 2)))
        assertEquals(4, c.faces.size)
        assertEquals(listOf("prad", "orbit"), c.visibleFaces(emptyMap(), null).map { it.id })
        val options = c.pages.getValue(c.face("prad")!!.pageKey)
        assertEquals(listOf("prad", "pradirys", "pradlimonka"), options.map { it.id })
        val variant = options.first().variant!!
        assertEquals("Lazur", variant.color("pl"))
        assertEquals("Azure", variant.color("de"))
        assertEquals(0xff38dbe0.toInt(), variant.swatch)
    }

    @Test
    fun choicesAreIndependentAndEachResolvesTheExactPackageAndArtwork() {
        val c = ok(catalog(color("prad", 0), color("gran", 0, "gran"), color("pradirys", 1), color("granlaguna", 1, "gran")))
        val colors = listOf("pradirys", "granlaguna").associateBy { c.face(it)!!.pageKey }
        val selected = c.visibleFaces(colors, onWatchId = "prad")
        assertEquals(listOf("pradirys", "granlaguna"), selected.map { it.id })
        val iris = selected.first()
        assertEquals("pradirys/pradirys-1.apk", iris.file)
        assertEquals("pradirys/pradirys-1.png", iris.preview)
        assertEquals("pradirys/dim.png", iris.ambient)
        assertEquals(iris, c.byPackage("io.github.arkazzae.watchface.watchfacepush.pradirys"))
        assertEquals("prad", c.visibleFaces(colors, null, installing = "prad").first().id)
    }

    @Test
    fun missingDefaultOrSavedVariantFallsBackWithinTheSameFamily() {
        val c = ok(catalog(color("pradlimonka", 2), color("pradirys", 1)))
        val saved = mapOf(c.faces.first().pageKey to "prad")
        assertEquals("pradirys", c.visibleFaces(saved, null).single().id)
        assertEquals("pradlimonka", c.visibleFaces(saved, "pradlimonka").single().id)
        val partial = ok(catalog(color("pradlimonka", 2)))
        assertEquals("pradlimonka", partial.visibleFaces(saved, "pradirys").single().id)
    }

    @Test
    fun offlineSuggestionsUseOneAvailablePackagePerDesign() {
        val c = ok(catalog(
            color("prad", 0), color("pradirys", 1), color("pradlimonka", 2),
            color("gran", 0, "gran"), color("granlaguna", 1, "gran"), face("orbit"), face("redline"),
        ))
        val colors = listOf("pradirys", "gran").associateBy { c.face(it)!!.pageKey }
        val suggestions = c.visibleFaces(colors, onWatchId = "prad", available = { it.id != "gran" && it.id != "redline" })
        assertEquals(listOf("pradirys", "granlaguna", "orbit"), suggestions.map { it.id })
    }

    @Test
    fun invalidColorsStayStandaloneAndNeverHideAnotherFace() {
        val c = ok(catalog(
            face("prad"), color("pradirys", 1), color("pradlimonka", 2),
            color("swatch", 3, swatch = "#bad"), color("family", 4, family = "../bad"),
            color("negative", -1), face("empty", """, "variant":{}"""),
        ))
        assertEquals(6, c.pages.size)
        c.faces.filterNot { it.id in setOf("pradirys", "pradlimonka") }.forEach { assertNull(it.variant) }
        assertEquals("prad", c.visibleFaces(emptyMap(), null).first().id)
    }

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
