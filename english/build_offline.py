"""Build the site's self-contained offline edition with the original question bank."""

import html
import json
import re
from pathlib import Path

DIST = Path(__file__).resolve().parent / "dist"


def inline_script(source):
    # HTML terminates script elements even inside JavaScript and JSON strings.
    return re.sub(r"</script", lambda _: r"<\/script", source, flags=re.IGNORECASE)


def build():
    page = (DIST / "index.html").read_text(encoding="utf-8")
    scripts = []

    def collect_script(match):
        name = match[1].split("?")[0]
        contents = (DIST / name).read_text(encoding="utf-8")
        scripts.append("<script>\n" + inline_script(contents) + "\n</script>")
        return ""

    page = re.sub(r'<script\b[^>]*\bsrc="([^"]+)"[^>]*>\s*</script>', collect_script, page)
    stylesheet = (DIST / "style.css").read_text(encoding="utf-8")
    page = re.sub(r'<link rel="stylesheet" href="[^"]+">', lambda _: "<style>" + stylesheet + "</style>", page)
    page = re.sub(r'<a\b[^>]*\bid="offlineDownload"[^>]*>[^<]*</a>', "", page)
    page = re.sub(r'<a href="credits.txt"[^>]*>([^<]*)</a>',
                  r'<button type="button" class="ghost" id="offlineCreditsButton">\1</button>', page)
    credits = html.escape((DIST / "credits.txt").read_text(encoding="utf-8"))
    source_note = '<dialog id="offlineCredits"><h2>题库来源与整理说明</h2>' + "".join(
        '<p style="white-space:pre-line;overflow-wrap:anywhere;margin:12px 0">' + para + '</p>'
        for para in credits.strip().split("\n\n")
    ) + '<form method="dialog"><button>关闭</button></form></dialog>'
    scripts.append("""<script>
document.getElementById('offlineCreditsButton').onclick = () =>
  document.getElementById('offlineCredits').showModal();
</script>""")
    passages = json.loads((DIST / "passages.json").read_text(encoding="utf-8"))
    embedded = '<script type="application/json" id="offlinePassages">' + inline_script(
        json.dumps(passages, separators=(",", ":"), ensure_ascii=False)
    ) + '</script>'
    page = page.replace("</body>", "\n" + source_note + "\n" + embedded + "\n" + "\n".join(scripts) + "\n</body>")
    (DIST / "english-offline.html").write_text(page, encoding="utf-8")


if __name__ == "__main__":
    build()
