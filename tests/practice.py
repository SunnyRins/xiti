"""Browser regression tests for both sites. No live site or stored user data is used."""
import argparse
import shutil
import subprocess
import sys
from pathlib import Path
from tempfile import TemporaryDirectory
from urllib.parse import unquote, urlsplit

from playwright.sync_api import expect, sync_playwright


ROOT = Path(__file__).resolve().parents[1]


def local_asset(route, root):
    url = urlsplit(route.request.url)
    path = (root / (unquote(url.path).lstrip("/") or "index.html")).resolve()
    if url.hostname == "practice.test" and root in path.parents and path.is_file():
        route.fulfill(path=path)
    else:
        route.abort()


def check_builder(page, english):
    select = page.locator
    toggle = select(".cartToggle")
    expect(toggle).to_be_visible()
    expect(select("#cartBody")).to_be_hidden()
    search = select("#query" if english else "#sheetQuery")
    search.fill("no_matching_questions")
    expect(select(".empty")).to_be_visible()
    reset = "resetFilters" if english else "sheetReset"
    select(f'[data-act="{reset}"]').first.click()
    expect(search).to_be_focused()
    expect(search).to_have_value("")
    if english:
        select('[data-act="nextPage"]').click()
        expect(select(".resultSummary")).to_be_focused()
        first = select("[data-add]").first
        count = 10
    else:
        search.fill("２０２５　复数")
        expect(select(".sheetRow").first).to_contain_text("2025")
        expect(select(".sheetRow").first).to_contain_text("复数")
        search.fill("")
        select("#sheetPageNumber").fill("2")
        select("#sheetPageNumber").press("Enter")
        expect(select("#sheetPageNumber")).to_have_value("2")
        expect(select("#sheetListTitle")).to_be_focused()
        first = select("[data-sheet-id]").first
        count = 12
    first.check()
    batch = "addPage" if english else "sheetAddPage"
    button = select(f'[data-act="{batch}"]')
    expect(button).to_contain_text(str(count - 1))
    button.click()
    expect(button).to_be_disabled()
    expect(toggle).to_contain_text(str(count))
    # Open the sticky control far down a short screen with a full cart.
    page.set_viewport_size({"width": 375, "height": 600})
    select("[data-add]" if english else "[data-sheet-id]").nth(7).scroll_into_view_if_needed()
    toggle.click()
    expect(select("#cartBody")).to_be_visible()
    assert toggle.bounding_box()["y"] >= 0, "Expanded cart heading must remain visible"
    expect(select(".basket>div" if english else ".sheetBasketList li")).to_have_count(count)
    page.set_viewport_size({"width": 1280, "height": 850})
    expect(toggle).to_be_hidden()
    expect(select("#cartBody")).to_be_visible()
    page.reload()
    expect(select(".basket>div" if english else ".sheetBasketList li")).to_have_count(count)
    generate = "make" if english else "makeWorksheet"
    select(f'[data-act="{generate}"]').click()
    expect(select(".sheetTitle" if english else ".mathSheet")).to_be_visible()


def check_quiz(page):
    page.locator('nav [href="#quiz"]').click()
    page.locator("#quizSource").select_option("random")
    page.locator("#quizCount").fill("2")
    page.locator('[data-act="quizStart"]').click()
    gaps = page.locator(".testPaper [data-gap]")
    expect(gaps.first).to_be_visible()
    n = gaps.count()
    for gap in gaps.all():
        gap.fill("answer")
    expect(page.locator("#filled")).to_have_text(str(n))
    page.locator('[data-act="finish"]').click()
    page.locator('dialog [data-act="findUnanswered"]').click()
    expect(page.locator("#sessionPassage")).to_have_value("1")
    expect(gaps.first).to_be_focused()
    gaps.first.fill("   ")
    expect(page.locator("#filled")).to_have_text(str(n))
    gaps.first.fill("test")
    page.locator('.testPaper [data-act="findUnanswered"]').click()
    expect(gaps.nth(1)).to_be_focused()
    page.locator('[data-act="finish"]').click()
    page.locator('[data-act="finishNow"]').click()
    expect(page.locator("#app .quizResults")).to_be_visible()


def check_papers(page):
    page.locator('nav [href="#papers"]').click()
    page.locator("#search").fill("北京 ２０２５")
    expect(page.locator(".paperRow").first).to_contain_text("2025北京")
    page.locator('[data-act="resetPapers"]').click()
    expect(page.locator("#search")).to_have_value("")
    page.locator('[data-act^="open:"]').first.click()
    expect(page.locator(".archiveImg")).to_be_visible()
    page.wait_for_function("document.querySelector('.archiveImg').naturalWidth > 0")


def test_site(browser, subject, offline_file=None):
    page = browser.new_page(viewport={"width": 375, "height": 812}, locale="zh-CN")
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.set_default_timeout(5000)
    # Serve only packaged assets, including on machines where file URLs are disabled.
    root = offline_file.parent if offline_file else ROOT / subject / "dist"
    entry = offline_file.name if offline_file else "index.html"
    page.route("**/*", lambda route: local_asset(route, root))
    page.goto(f"https://practice.test/{entry}#builder")
    english = subject == "english"
    check_builder(page, english)
    for width in [320, 375, 720, 768, 1024]:
        page.set_viewport_size({"width": width, "height": 812})
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), width
    page.set_viewport_size({"width": 375, "height": 812})
    if english:
        check_quiz(page)
    else:
        check_papers(page)
    assert not errors, errors
    page.close()
    print(subject, "offline" if offline_file else "web", "passed", flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--offline", action="store_true", help="also test the English offline file and build and test the math offline folder")
    args = parser.parse_args()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=shutil.which("chromium"))
        for subject in ("english", "math"):
            test_site(browser, subject)
        if args.offline:
            with TemporaryDirectory(dir=ROOT) as folder:
                english = Path(folder) / "english-offline.html"
                shutil.copyfile(ROOT / "english/dist/english-offline.html", english)
                test_site(browser, "english", english)
            with TemporaryDirectory(dir=ROOT) as folder:
                subprocess.run([sys.executable, ROOT / "math/build_offline.py", folder], check=True)
                test_site(browser, "math", Path(folder) / "index.html")
        browser.close()
