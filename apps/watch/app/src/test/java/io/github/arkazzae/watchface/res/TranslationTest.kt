package io.github.arkazzae.watchface.res

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import org.w3c.dom.Element
import java.io.File
import javax.xml.parsers.DocumentBuilderFactory

/** Every English text has a Polish one with the same arguments, and nothing extra. */
class TranslationTest {
    // Unit tests run in the module folder.
    private val res = File("src/main/res")

    private fun strings(folder: String): Map<String, String> {
        val doc = DocumentBuilderFactory.newInstance().newDocumentBuilder().parse(File(res, "$folder/strings.xml"))
        val nodes = doc.getElementsByTagName("string")
        return (0 until nodes.length).map { nodes.item(it) as Element }
            .filter { it.getAttribute("translatable") != "false" }
            .associate { it.getAttribute("name") to it.textContent }
    }

    /** The arguments a text uses, like %1$s and %2$d, in a stable order. */
    private fun args(text: String) = Regex("""%(\d+\$)?[sdf]""").findAll(text).map { it.value }.sorted().toList()

    @Test
    fun polishHasEveryTextWithTheSameArguments() {
        val en = strings("values")
        val pl = strings("values-pl")
        assertTrue("English texts not found", en.isNotEmpty())
        assertEquals("missing in values-pl", emptySet<String>(), en.keys - pl.keys)
        assertEquals("only in values-pl", emptySet<String>(), pl.keys - en.keys)
        en.forEach { (name, text) -> assertEquals("arguments of $name", args(text), args(pl.getValue(name))) }
    }

    @Test
    fun noOtherLanguageFolders() {
        val folders = res.listFiles { f -> f.isDirectory && f.name.startsWith("values") && File(f, "strings.xml").isFile }!!.map { it.name }.sorted()
        assertEquals(listOf("values", "values-pl"), folders)
    }
}
