# The validator finds Xerces by class name (JAXP service files), and the javax.xml and org.w3c
# classes bundled by xml-apis must keep their names. Without these rules a minified build fails
# to validate any face.
-keep class org.apache.xerces.** { *; }
-keep class javax.xml.** { *; }
-keep class org.w3c.** { *; }
-keep class org.xml.** { *; }
# The validator calls our AXML replacement by its original name.
-keep class fr.xgouchet.axml.CompressedXmlParser { *; }
# The validator and its dependencies refer to desktop Java classes that Android does not have.
-dontwarn **
