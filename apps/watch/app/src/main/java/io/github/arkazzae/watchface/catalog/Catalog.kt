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

/** A color has its own complete face package. Only the browser groups these packages together. */
data class Variant(val family: String, val colors: Map<String, String>, val swatch: Int, val order: Int) {
    fun color(language: String): String = colors[language] ?: colors["en"] ?: colors.values.first()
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
    val variant: Variant? = null,
) {
    /** The name in the watch's language, so it matches what the system's face picker shows. */
    fun name(language: String): String = names[language] ?: names["en"] ?: names.values.firstOrNull() ?: id

    /** Files on the watch are keyed by id and version, never by names that came from the network. */
    val key: String get() = "$id-$version"

    // Keep an unrelated or malformed standalone entry distinct even if its id matches a family.
    val pageKey: String get() = variant?.let { "family:${it.family}" } ?: id
}

/** [base], when set, is where the files are instead of next to catalog.json. */
data class Catalog(val faces: List<Face>, val base: String? = null) {
    fun face(id: String): Face? = faces.firstOrNull { it.id == id }
    fun byPackage(packageName: String): Face? = faces.firstOrNull { it.packageName == packageName }

    /** Preserve catalog order between designs. Within each design the lowest available order wins. */
    val pages: Map<String, List<Face>> = faces.groupBy { it.pageKey }.mapValues { (_, options) ->
        options.sortedBy { it.variant?.order ?: 0 }
    }

    /** A removed color falls back to the installed one or the first available in this family. */
    fun visibleFaces(
        colors: Map<String, String?>,
        onWatchId: String?,
        installing: String? = null,
        available: ((Face) -> Boolean)? = null,
    ): List<Face> =
        pages.mapNotNull { (key, family) ->
            // Offline suggestions must still find a saved color if the selected package is missing.
            val options = if (available == null) family else family.filter(available)
            options.firstOrNull { it.id == installing }
                ?: options.firstOrNull { it.id == colors[key] }
                ?: options.firstOrNull { it.id == onWatchId }
                ?: options.firstOrNull()
        }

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

    // Ids end up in file names and package names, file paths in URLs.
    private val ID = Regex("[a-z0-9_]{1,64}")
    private val SWATCH = Regex("#[0-9a-fA-F]{6}")
    private val NAME_IN_URL = Regex("[A-Za-z0-9._-]{1,128}")
    private const val MAX_SEGMENTS = 3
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
        val base = if (root.has("base")) root.str("base").takeIf(::safeBase) ?: return ParseResult.Invalid("bad base") else null
        val list = root.optJSONArray("faces") ?: return ParseResult.Invalid("no faces")
        val faces = ArrayList<Face>()
        for (i in 0 until list.length()) {
            val face = list.optJSONObject(i)?.let(::face) ?: continue
            // A broken entry or a repeated id drops that face only, not the whole catalog.
            if (faces.none { it.id == face.id || it.packageName == face.packageName }) faces += face
        }
        return ParseResult.Ok(Catalog(faces, base))
    }

    // optString turns a JSON null into the text "null".
    private fun JSONObject.str(key: String): String = if (isNull(key)) "" else (opt(key) as? String ?: "")

    private fun JSONObject.labels(key: String): Map<String, String> {
        val source = optJSONObject(key) ?: return emptyMap()
        return buildMap {
            for (lang in source.keys()) {
                val value = source.str(lang).trim()
                if (value.isNotEmpty()) put(lang, value)
            }
        }
    }

    // This metadata is optional in schema 1. A bad color must never hide an installable face.
    private fun variant(o: JSONObject): Variant? {
        val family = o.str("family")
        val colors = o.labels("color")
        val swatch = o.str("swatch")
        val order = o.opt("order") as? Int ?: return null
        if (!ID.matches(family) || colors.isEmpty() || !SWATCH.matches(swatch) || order < 0) return null
        return Variant(family, colors, swatch.substring(1).toInt(16) or 0xff000000.toInt(), order)
    }

    /** A path below the catalog's folder: up to three plain names joined by "/". */
    private fun safeInUrl(s: String): Boolean {
        val segments = s.split("/")
        return segments.size <= MAX_SEGMENTS && segments.all { NAME_IN_URL.matches(it) && it != "." && it != ".." }
    }

    private fun safeBase(s: String): Boolean {
        if (!s.startsWith("https://") || !s.endsWith("/") || s.any { it.isWhitespace() || it == '?' || it == '#' }) return false
        val uri = try {
            java.net.URI(s)
        } catch (e: java.net.URISyntaxException) {
            return false
        }
        return !uri.host.isNullOrEmpty() && uri.rawUserInfo == null && !uri.rawPath.split("/").any { it == "." || it == ".." }
    }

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
        return Face(
            id = id,
            version = version,
            names = o.labels("name"),
            category = Category.of(o.str("category")),
            packageName = pkg,
            file = file,
            size = size,
            sha256 = sha,
            preview = preview,
            ambient = ambient?.takeIf { safeInUrl(it) },
            variant = o.optJSONObject("variant")?.let(::variant),
        )
    }
}
