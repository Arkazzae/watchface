package fr.xgouchet.axml;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.charset.StandardCharsets;
import java.util.ArrayDeque;
import java.util.HashMap;
import java.util.Map;

import javax.xml.parsers.DocumentBuilderFactory;

import org.w3c.dom.Document;
import org.w3c.dom.Element;
import org.w3c.dom.Node;

/**
 * Written for this project; it is not the AXML library and contains none of its code.
 *
 * The validator calls fr.xgouchet.axml.CompressedXmlParser (from com.github.xgouchet:AXML,
 * which is published only on JitPack, a repository this build does not use). This class
 * provides the same two members the validator uses: a no-arg constructor and
 * parseDOM(InputStream) returning a DOM of the binary AndroidManifest.xml, with attributes
 * named "prefix:name" (for example "android:name") and values as plain strings.
 */
public class CompressedXmlParser {

    public CompressedXmlParser() {}

    public Document parseDOM(InputStream in) throws Exception {
        byte[] data = readAll(in);
        ByteBuffer b = ByteBuffer.wrap(data).order(ByteOrder.LITTLE_ENDIAN);
        Document doc = DocumentBuilderFactory.newInstance().newDocumentBuilder().newDocument();
        String[] strings = new String[0];
        Map<String, String> uriToPrefix = new HashMap<>();
        ArrayDeque<Node> stack = new ArrayDeque<>();
        stack.push(doc);

        int fileType = b.getShort(0) & 0xffff;
        if (fileType != 0x0003) throw new IOException("Not a binary XML file: type=" + fileType);
        int pos = b.getShort(2) & 0xffff;
        int end = Math.min(b.getInt(4), data.length);
        while (pos + 8 <= end) {
            int type = b.getShort(pos) & 0xffff;
            int headerSize = b.getShort(pos + 2) & 0xffff;
            int size = b.getInt(pos + 4);
            if (size <= 0) throw new IOException("Bad chunk size at " + pos);
            switch (type) {
                case 0x0001:
                    strings = readStringPool(b, pos);
                    break;
                case 0x0100: { // start namespace
                    int prefix = b.getInt(pos + 16);
                    int uri = b.getInt(pos + 20);
                    uriToPrefix.put(str(strings, uri), str(strings, prefix));
                    break;
                }
                case 0x0102: { // start element
                    int ext = pos + headerSize;
                    String name = str(strings, b.getInt(ext + 4));
                    int attrStart = b.getShort(ext + 8) & 0xffff;
                    int attrSize = b.getShort(ext + 10) & 0xffff;
                    int attrCount = b.getShort(ext + 12) & 0xffff;
                    Element el = doc.createElementNS(null, name);
                    for (int i = 0; i < attrCount; i++) {
                        int a = ext + attrStart + i * attrSize;
                        int ns = b.getInt(a);
                        String an = str(strings, b.getInt(a + 4));
                        int raw = b.getInt(a + 8);
                        int dataType = b.get(a + 15) & 0xff;
                        int value = b.getInt(a + 16);
                        String v = raw != -1 ? str(strings, raw) : typed(dataType, value, strings);
                        if (ns != -1) {
                            String uri = str(strings, ns);
                            String p = uriToPrefix.get(uri);
                            String qn = (p != null && !p.isEmpty()) ? p + ":" + an : an;
                            el.setAttributeNS(uri, qn, v); // namespace-aware, so XPath "@android:x" works
                        } else {
                            el.setAttributeNS(null, an, v);
                        }
                    }
                    stack.peek().appendChild(el);
                    stack.push(el);
                    break;
                }
                case 0x0103: // end element
                    if (stack.size() > 1) stack.pop();
                    break;
                case 0x0104: { // CDATA
                    String t = str(strings, b.getInt(pos + headerSize));
                    if (stack.peek() != doc) stack.peek().appendChild(doc.createTextNode(t));
                    break;
                }
                default:
                    break; // resource map, end namespace, unknown: skip
            }
            pos += size;
        }
        return doc;
    }

    private static String typed(int type, int v, String[] strings) {
        switch (type) {
            case 0x03: return str(strings, v);
            case 0x01: return String.format("@0x%08x", v);
            case 0x02: return String.format("?0x%08x", v);
            case 0x04: return Float.toString(Float.intBitsToFloat(v));
            case 0x11: return String.format("0x%08x", v);
            case 0x12: return v != 0 ? "true" : "false";
            default: return Integer.toString(v); // 0x10 int dec and everything else
        }
    }

    private static String str(String[] s, int i) {
        return i >= 0 && i < s.length ? s[i] : null;
    }

    private static String[] readStringPool(ByteBuffer b, int pos) {
        int count = b.getInt(pos + 8);
        int flags = b.getInt(pos + 16);
        int stringsStart = b.getInt(pos + 20);
        boolean utf8 = (flags & 0x100) != 0;
        int headerSize = b.getShort(pos + 2) & 0xffff;
        String[] out = new String[count];
        for (int i = 0; i < count; i++) {
            int off = pos + stringsStart + b.getInt(pos + headerSize + i * 4);
            if (utf8) {
                int[] o = {off};
                lenUtf8(b, o); // utf16 length, ignored
                int len = lenUtf8(b, o);
                byte[] bytes = new byte[len];
                for (int k = 0; k < len; k++) bytes[k] = b.get(o[0] + k);
                out[i] = new String(bytes, StandardCharsets.UTF_8);
            } else {
                int len = b.getShort(off) & 0xffff;
                int p = off + 2;
                if ((len & 0x8000) != 0) {
                    len = ((len & 0x7fff) << 16) | (b.getShort(p) & 0xffff);
                    p += 2;
                }
                char[] c = new char[len];
                for (int k = 0; k < len; k++) c[k] = b.getChar(p + 2 * k);
                out[i] = new String(c);
            }
        }
        return out;
    }

    private static int lenUtf8(ByteBuffer b, int[] o) {
        int len = b.get(o[0]) & 0xff;
        o[0]++;
        if ((len & 0x80) != 0) {
            len = ((len & 0x7f) << 8) | (b.get(o[0]) & 0xff);
            o[0]++;
        }
        return len;
    }

    private static byte[] readAll(InputStream in) throws IOException {
        ByteArrayOutputStream bos = new ByteArrayOutputStream();
        byte[] buf = new byte[8192];
        int n;
        while ((n = in.read(buf)) > 0) bos.write(buf, 0, n);
        return bos.toByteArray();
    }
}
