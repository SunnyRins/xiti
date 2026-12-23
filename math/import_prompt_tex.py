"""Export question-only prompts from the same pinned LaTeX archive used for answers.

Usage: python3 import_prompt_tex.py gaokao-companion.zip dist
Upstream attribution and adaptations are documented in dist/answer-credits.txt.
"""
import argparse
import collections
import json
import re
import zipfile
from pathlib import Path, PurePosixPath

from import_answers import value, write

STEM_END = re.compile(r"\\(?:answer\s*\{|begin\{(?:answer|solution)\}|end\{problem\})")
FIGURE = re.compile(r"\\(choicetexfigure|texfigure|texinclude|bitmapfigure|bitmapinclude|includegraphics)\b(?:\s*\[[^\]]*\])?\s*\{([^{}]+)\}")
EXTERNAL = re.compile(r"\\(?:input|include|includegraphics|write|read|openin|openout|special|directlua|usepackage|catcode|csname|href|url|bitmap\w+|exam\w+|solution|answer)\b")
VISUAL_REFERENCE = re.compile(r"如[下右左上]?图|图[中示甲乙]|[下右左上]图|图\s*[1-9一二三四①②③]")
COMMENTS = re.compile(r'(?<!\\)%[^\n]*')
TIKZ_COMMANDS = set("""
begin end usetikzlibrary coordinate draw node fill filldraw path clip foreach tikzset pic
normalsize footnotesize small scriptsize tiny large Large fraction frac dfrac tfrac sqrt
text mathrm mathbf mathbb boldsymbol cdot times div pi angle triangle perp parallel
le leq leqslant ge geq geqslant neq circ cdots ldots dots alpha beta gamma theta
lambda omega sigma varphi xi eta rho mu nu phi overline overrightarrow widehat
sin cos tan cot arcsin arccos arctan ln log lg pm infinity infty in notin to
left right quad qquad lvert rvert lt gt prime displaystyle textcircled
""".split())


def group(s, start):
    while start < len(s) and s[start].isspace():
        start += 1
    if start >= len(s) or s[start] != '{':
        raise ValueError("expected a TeX argument")
    depth = 1
    pos = start + 1
    while pos < len(s) and depth:
        if s[pos] == '\\':
            pos += 2
            continue
        if s[pos] == '{':
            depth += 1
        if s[pos] == '}':
            depth -= 1
        pos += 1
    if depth:
        raise ValueError("unbalanced TeX argument")
    return s[start+1:pos-1], pos


def rewrite(s, pattern, count, render):
    parts = []
    pos = 0
    while m := pattern.search(s, pos):
        parts.append(s[pos:m.start()])
        pos = m.end()
        args = []
        for _ in range(count(m)):
            arg, pos = group(s, pos)
            args.append(arg)
        parts.append(render(m, args))
    parts.append(s[pos:])
    return ''.join(parts)


def independent_tikz(z, filename):
    try:
        raw = z.read(filename).decode('utf-8')
    except (KeyError, UnicodeError):
        return None
    raw = COMMENTS.sub('', raw).strip()
    if (len(raw) > 5500 or r'\begin{tikzpicture}' not in raw
            or r'\end{tikzpicture}' not in raw or EXTERNAL.search(raw)):
        return None
    # Restrict to ordinary drawing primitives, math labels, and local loop variables.
    variables = set(re.findall(r'\\foreach\s+\\([a-zA-Z]+)\s+in\b', raw))
    variables.update(re.findall(r'variable\s*=\s*\\([a-zA-Z]+)', raw))
    if set(re.findall(r'(?<!\\)\\([a-zA-Z]+)', raw)) - TIKZ_COMMANDS - variables:
        return None
    if set(re.findall(r'\\(?:begin|end)\{([^}]+)\}', raw)) - {'tikzpicture','scope'}:
        return None
    return raw


def question(raw, z, root):
    text = COMMENTS.sub('', raw)
    text = STEM_END.split(text, maxsplit=1)[0].strip()
    text = re.sub(r'^\[[^\]]+\]\s*', '', text)
    diagrams = []
    missing = False
    # Layout declarations do not form part of the question itself.
    text = re.sub(r'\\Figure(?:Layout|Trim)Declare[^\n]*', '', text)

    def figure(m):
        nonlocal missing
        macro, path = m.groups()
        label = '图' + str(len(diagrams)+1)
        code = None
        if macro in {'texfigure','texinclude','choicetexfigure'} and path.startswith('img_repaint/') and '..' not in PurePosixPath(path).parts and 'solution' not in path.lower():
            code = independent_tikz(z, root+'/'+path)
        if not code:
            missing = True
        diagrams.append((label,code))
        return '〔'+label+'〕'

    text = FIGURE.sub(figure,text)
    text = rewrite(text, re.compile(r'\\examfiguregroup\b(?:\[[^\]]*\])?'), lambda m:2, lambda m,x:x[1])
    text = rewrite(text, re.compile(r'\\examdisplaycases\b'), lambda m:2, lambda m,x:r'\['+x[0]+r'\begin{cases}'+x[1]+r'\end{cases}\]')
    text = rewrite(text, re.compile(r'\\examdisplayarray\b'), lambda m:4, lambda m,x:r'\['+x[0]+r'\begin{array}{'+x[1]+'}'+x[2]+r'\end{array}'+x[3]+r'\]')
    text = rewrite(text, re.compile(r'\\examstatpanels\b'), lambda m:2, lambda m,x:'\n'.join(x))
    choice_layout = re.compile(r'\\choices(five)?\b(?:\s*\[[^\]]*\])?')
    text = rewrite(text, choice_layout, lambda m:5 if m[1] else 4, lambda m,x:'\n'+'\n'.join(f'{chr(65+i)}. {v.strip()}' for i,v in enumerate(x))+'\n')
    text = re.sub(r'\\fillinblank(?:\[[^\]]*\])?\{\}', '____', text)
    text = re.sub(r'\\circled\{([1-9])\}', lambda m:'①②③④⑤⑥⑦⑧⑨'[int(m[1])-1],text)
    text = re.sub(r'\\(?:begin|end)\{center\}|\\(?:FloatBarrier|noindent|smallskip|medskip|bigskip|centering|problemresetlayout)\b','',text)
    text = re.sub(r'\\(?:R|N|Z|i|d|e|bs|degree|myarc)\b',lambda m:{
        r'\R':r'\mathbb{R}',r'\N':r'\mathbb{N}',r'\Z':r'\mathbb{Z}',r'\i':r'\mathrm{i}',
        r'\d':r'\mathrm{d}',r'\e':r'\mathrm{e}',r'\bs':r'\boldsymbol',r'\degree':r'^\circ',r'\myarc':r'\overset{\frown}'
    }[m[0]],text)
    text = text.replace(r'\begin{circlelist}',r'\begin{enumerate}').replace(r'\end{circlelist}',r'\end{enumerate}')
    if not diagrams and VISUAL_REFERENCE.search(text):
        missing = True
    if re.search(r'\\(?:texfigure|bitmapfigure|texinclude|bitmapinclude|choicetexfigure|includegraphics|input|include)\b',text):
        missing=True
    output=re.sub(r'\n\s*\n+', '\n\n', text).strip()
    if not output:
        return None
    for label,code in diagrams:
        if code:
            output+='\n\n〔'+label+' · TikZ 图形源码，按标注与文字条件读图〕\n'+code
    return {'text':output,'needsImage':missing}


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('zipfile')
    parser.add_argument('dest',type=Path)
    args=parser.parse_args()
    dest=args.dest/'prompt-tex'
    dest.mkdir(exist_ok=True)
    counts=collections.Counter()
    with zipfile.ZipFile(args.zipfile) as z:
        sha=z.comment.decode(); root=z.namelist()[0].split('/')[0]
        singles=json.loads((args.dest/'answers.json').read_text())
        per_paper=collections.defaultdict(list)
        for key, match in singles.items():
            pi, _ = key[1:].split('-')
            per_paper[int(pi)].append(match['detailIndex'])
        for f in sorted((args.dest/'paper-answers').glob('*.json')):
            pi=int(f.stem); book=json.loads(f.read_text())
            marker='/blob/'+sha+'/'
            if marker not in book['url']:
                raise ValueError(f'{f}: answer mapping and companion revisions differ')
            path=book['url'].split(marker)[1]
            raw=z.read(root+'/'+path).decode('utf-8')
            blocks=re.split(r'\\begin\{problem\}',raw)[1:]
            items=[]
            for block in blocks:
                if not value(block,'answer') and not value(block,'solution'):
                    continue  # Same indexing rule as import_answers.py.
                try:
                    parsed=question(block,z,root)
                except ValueError:
                    parsed=None
                items.append(parsed)
            assert len(items)==len(book['items']), f
            write(dest/f.name, items)
            counts['papers']+=1;counts['rows']+=len(items)
            for pos in per_paper[pi]:
                item=items[pos]
                counts['matched']+=1
                if item:
                    counts['available']+=1
                    counts['needsImage']+=item['needsImage']
                    counts['containsTikZ']+=(r'\begin{tikzpicture}' in item['text'])
                else:counts['unsupported']+=1
    print(dict(counts))
if __name__=='__main__':
    main()
