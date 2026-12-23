"""Assemble a file-URL edition of the existing math site using local script bundles."""
import argparse
import base64
import json
import shutil
from collections import defaultdict
from pathlib import Path

SITE = Path(__file__).resolve().parent / 'dist'


def write_bundle(path, data):
    payload = json.dumps(data, ensure_ascii=False, separators=(',', ':'))
    path.write_text('mathOffline.register(' + payload + ');\n', encoding='utf-8')


def build(target):
    target.mkdir(parents=True, exist_ok=True)
    bundles = target / 'offline'
    bundles.mkdir(exist_ok=True)
    for source in SITE.iterdir():
        if source.is_file() and source.suffix in {'.html', '.js', '.css', '.txt'}:
            shutil.copyfile(source, target / source.name)
    (target / 'math').mkdir(exist_ok=True)
    for name in ['katex.min.js', 'export-typesetting.js']:
        shutil.copyfile(SITE / 'math' / name, target / 'math' / name)
    # Some browsers isolate font files at file://. Use the same embedded WOFF2 as the export.
    style_source = (SITE/'math'/'export-typesetting.js').read_text()
    css = json.loads(style_source.removeprefix('window.mathExportTypesetting=').strip().removesuffix(';'))
    (target/'math'/'katex.min.css').write_text(css)
    core = {path.name: json.loads(path.read_text()) for path in sorted(SITE.glob('*.json'))}
    write_bundle(bundles / 'core.js', core)
    papers = defaultdict(dict)
    for folder in ['paper-answers', 'prompt-tex']:
        for path in sorted((SITE / folder).glob('*.json')):
            papers[int(path.stem)][folder+'/'+path.name] = json.loads(path.read_text())
    for path in sorted((SITE / 'volumes').glob('*.webp')):
        pi = int(path.stem.split('-')[0])
        papers[pi]['volumes/'+path.name] = 'data:image/webp;base64,'+base64.b64encode(path.read_bytes()).decode()
    for pi, data in papers.items():
        write_bundle(bundles / f'p{pi}.js', data)
    shutil.copyfile(Path(__file__).with_name('math-offline-loader.js'),bundles/'loader.js')
    shutil.copyfile(Path(__file__).with_name('math-offline-instructions.txt'),target/'使用说明.txt')
    index = target / 'index.html'
    html = index.read_text().replace('<script defer src="sheet-files.js">','<script defer src="offline/loader.js"></script><script defer src="sheet-files.js">')
    index.write_text(html)
    print(f'{len(papers)} paper bundles; {len(core)} core datasets; {len(list((SITE/"volumes").glob("*.webp")))} page images')


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('directory', type=Path)
    build(parser.parse_args().directory)
