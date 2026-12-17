package io.github.arkazzae.watchface.catalog

import org.json.JSONException
import org.json.JSONObject

/** Categories the app knows. A face with any other category is kept, without a category. */
enum class Category(val key: String) {
    GAMING("gaming"),
    SCI_FI("sci-fi"),
    FANTASY("fantasy"),
    USEFUL("useful"),
    SPORT("sport"),
    CLASSIC("classic");

    companion object {
        fun of(key: String?): Category? = entries.firstOrNull { it.key == key }
    }
}

data class Face(
    val id: String,
    val version: Long,
    val names: Map<String, String>,
    val category: Category?,
    val packageName: String,
    val file: String,
    val size: Long,
    val sha256: String,
    val preview: String,
    val ambient: String?,
) {
    /** The name in the watch's language, so it matches what the system's face picker shows. */
    fun name(language: String): String = names[language] ?: names["en"] ?: names.values.firstOrNull() ?: id

    /** Files on the watch are keyed by id and version, never by names that came from the network. */
    val key: String get() = "$id-$version"
}

data class Catalog(val release: String, val faces: List<Face>) {
    fun face(id: String): Face? = faces.firstOrNull { it.id == id }
    fun byPackage(packageName: String): Face? = faces.firstOrNull { it.packageName == packageName }

    /** Only categories that contain faces, in a fixed order. */
    val categories: List<Category> get() = Category.entries.filter { c -> faces.any { it.category == c } }
}

sealed interface ParseResult {
    data class Ok(val catalog: Catalog) : ParseResult
    data class TooNew(val schema: Int) : ParseResult
    data class Invalid(val reason: String) : ParseResult
}

object CatalogParser {
    const val SCHEMA = 1

    // Ids end up in file names and package names, release and file names in URLs.
    private val ID = Regex("[a-z0-9_]{1,64}")
    private val NAME_IN_URL = Regex("[A-Za-z0-9._-]{1,128}")
    private val SHA256 = Regex("[0-9a-f]{64}")
    private val PACKAGE = Regex("[A-Za-z][A-Za-z0-9_]*(\\.[A-Za-z][A-Za-z0-9_]*)+")

    fun parse(text: String): ParseResult {
        val root = try {
            JSONObject(text)
        } catch (e: JSONException) {
            return ParseResult.Invalid("not JSON: ${e.message}")
        }
        val schema = root.optInt("schema", -1)
        if (schema < 1) return ParseResult.Invalid("no schema")
        if (schema > SCHEMA) return ParseResult.TooNew(schema)
        val release = root.str("release")
        if (!safeInUrl(release)) return ParseResult.Invalid("bad release")
        val list = root.optJSONArray("faces") ?: return ParseResult.Invalid("no faces")
        val faces = ArrayList<Face>()
        for (i in 0 until list.length()) {
            val face = list.optJSONObject(i)?.let(::face) ?: continue
            // A broken entry or a repeated id drops that face only, not the whole catalog.
            if (faces.none { it.id == face.id || it.packageName == face.packageName }) faces += face
        }
        return ParseResult.Ok(Catalog(release, faces))
    }

    // optString turns a JSON null into the text "null".
    private fun JSONObject.str(key: String): String = if (isNull(key)) "" else (opt(key) as? String ?: "")

    private fun safeInUrl(s: String) = NAME_IN_URL.matches(s) && s != "." && s != ".."

    private fun face(o: JSONObject): Face? {
        val id = o.str("id")
        val version = o.optLong("version", -1)
        val pkg = o.str("package")
        val file = o.str("file")
        val size = o.optLong("size", -1)
        val sha = o.str("sha256")
        val preview = o.str("preview")
        val ambient = o.str("ambient").ifEmpty { null }
        if (!ID.matches(id) || version < 0 || !PACKAGE.matches(pkg)) return null
        if (!safeInUrl(file) || !safeInUrl(preview) || size <= 0 || !SHA256.matches(sha)) return null
        val names = LinkedHashMap<String, String>()
        o.optJSONObject("name")?.let { n ->
            for (lang in n.keys()) {
                val v = n.str(lang).trim()
                if (v.isNotEmpty()) names[lang] = v
            }
        }
        return Face(
            id = id,
            version = version,
            names = names,
            category = Category.of(o.str("category")),
            packageName = pkg,
            file = file,
            size = size,
            sha256 = sha,
            preview = preview,
            ambient = ambient?.takeIf { safeInUrl(it) },
        )
    }
}
