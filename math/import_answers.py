"""Match archive papers to the CC BY-SA 4.0 LaTeX companion; see dist/answer-credits.txt."""
import argparse
import collections
from difflib import SequenceMatcher
import json
import re
import unicodedata
import zipfile
from pathlib import Path


def title_key(name):
    name = unicodedata.normalize('NFKC', name).replace('年','').replace('秋','')
    name = re.sub(r'\(.*?(?:省|,|河南|江苏|海南|安徽|四川).*?\)', '', name)
    for a, b in [('III','3'),('IV','4'),('II','2'),('I','1'),('春季','春')]:
        name = name.replace(a,b)
    spring = '春' in name
    name = re.sub(r'[（）()、,卷春]|\.pdf$', '', name)
    return name + ('春' if spring else '')


def latex_key(title):
    return title_key(title)


def pdf_key(path):
    name=Path(path).stem
    name=name.split('(')[0]
    if name[4:] in ('','文','理'):
        name=name[:4]+'全国'+name[4:]
    return title_key(name)


def blocks(z):
    out={}
    for name in z.namelist():
        if not re.search(r'/content/[\d]{4}/[^/]+\.tex$',name):continue
        raw=z.read(name).decode('utf8')
        title=re.search(r'\\chapter\{([^}]+)\}',raw)
        if not title:continue
        title=title[1]
        body=re.split(r'\\begin\{problem\}',raw)[1:]
        out[latex_key(title)] = (title,name,body)
    return out


# Some file names use historical exam districts instead of province names.
NAMES = {'1958不明':'1958地区不明','1958华东':'1958沪闽','1958黑龙江吉林辽宁':'1958黑吉辽',
         '1977四川':'1977重庆','1977江苏农垦系统初试':'1977江苏省农垦系统初试','1977江苏南通':'1977江苏南通地区试点',
         '1977湖南株洲':'1977湖南株洲试点','1993新科目组':'1993京湘鄂云琼贵文',
         '1993新科目组理':'1993京湘鄂云琼贵理','2001广东河南':'2001豫粤','2002广东河南江苏广西':'2002苏豫粤桂',
         '2003广东广西':'2003粤桂','2009新课标理':'2009海南宁夏新课标理'}
for track in '文理':
    for original,source in [('1993旧科目组','1993全国'),('1994上海试点教材','1994上海'),('1994全国新科目组','1994新科目组'),('2024全国','2024全国甲')]:
        NAMES[original+track]=source+track
    for year in range(2000,2004):
        y=str(year)
        NAMES[y+'全国新课程'+track]=y+('天津' if year==2003 else '新课标')+track
        NAMES[y+'全国旧课程'+track]=y+'大纲'+track
        NAMES[y+('北京安徽' if year==2000 else '北京安徽内蒙古')+track+'春']=y+('京皖' if year==2000 else '京蒙皖')+track+'春'

SOURCE='DxAThing / Gaokao-Math-Problems-Compilation'
ROOT_URL='https://github.com/DxAThing/Gaokao-Math-Problems-Compilation'


def value(block, key):
    env=re.search(r'\\begin\{'+key+r'\}(.*?)\\end\{'+key+r'\}',block,re.S)
    if env: return env[1].strip()
    m=re.search(r'\\'+key+r'\s*\{',block)
    if not m:return ''
    start=m.end()
    depth=1
    for token in re.finditer(r'(?<!\\)[{}]',block[start:]):
        depth+=1 if token[0]=='{' else -1
        if not depth:return block[start:start+token.start()].strip()
    return ''


def format_tex(s):
    s=re.sub(r'(?<!\\)%[^\n]*', '', s)
    # Normalize document-only layout commands; retain the mathematical content.
    s=re.sub(r'\\begin\{tikzpicture\}.*?\\end\{tikzpicture\}', '（图见解析来源）',s,flags=re.S)
    s=re.sub(r'\\(?:texfigure|texinclude|bitmapfigure|bitmapinclude|includegraphics)(?:\[[^\]]*\])?\{[^}]+\}', '（图见原卷）',s)
    s=re.sub(r'\\Figure(?:Layout|Trim)Declare[^\n]*', '', s)
    s=re.sub(r'\\begin\{align\*\}(.+?)\\end\{align\*\}',lambda m:r'\[\begin{aligned}'+m[1]+r'\end{aligned}\]',s,flags=re.S)
    s=re.sub(r'\\begin\{tabular\}\{[^\n]*?\}(.*?)\\end\{tabular\}',lambda m:'\n'+m[1].replace(r'\hline','').replace(r'\\','\n').replace('&','　|　')+'\n',s,flags=re.S)
    stack=[]
    def list_item(m):
        a=m[0]
        if a.startswith(r'\begin'):stack.append(0);return ''
        if a.startswith(r'\end'):
            if stack:stack.pop()
            return ''
        if stack:
            stack[-1]+=1
            return '\n'+(m[1] or '（'+str(stack[-1])+'）')
        return '\n'
    s=re.sub(r'\\(?:begin|end)\{(?:enumerate|circlelist)\}(?:\[[^\]]*\])?|\\item(?:\[([^\]]*)\])?\s*',list_item,s)
    s=re.sub(r'\\(?:begin|end)\{center\}|\\(?:noindent|medskip|smallskip|bigskip)\b','',s)
    trans={'R':r'\mathbb{R}','N':r'\mathbb{N}','Z':r'\mathbb{Z}','i':r'\mathrm{i}','e':r'\mathrm{e}',
           'd':r'\mathrm{d}','degree':r'^\circ','bs':r'\boldsymbol','myarc':r'\overset{\frown}'}
    s=re.sub(r'\\(R|N|Z|i|e|d|degree|bs|myarc)\b',lambda m:trans[m[1]],s)
    s=s.replace(r'\(', '$').replace(r'\)','$').replace(r'\[','$$').replace(r'\]','$$')
    s=s.replace(r'\textbf{解：}','解：').replace(r'\textbf{证明：}','证明：')
    s=re.sub(r'\n[ \t]+','\n',s)
    return re.sub(r'(\s*\n){3,}','\n\n',s).strip()


def stem(block):
    return re.split(r'\\(?:choices(?:five)?|answer\s*\{|begin\{(?:answer|solution)\}|end\{problem\})',block,maxsplit=1)[0]


def signature(s):
    s=unicodedata.normalize('NFKC',s)
    # Keep common symbols and their TeX spellings comparable across typesetting.
    for macro,sym in [('leqslant','≤'),('geqslant','≥'),('leq','≤'),('geq','≥'),('times','×'),('cdot','·'),('in','∈'),('forall','∀'),('exists','∃'),('cup','∪'),('cap','∩'),('mid','|'),('complement','∁'),('ne','≠'),('circ','°')]:
        s=re.sub(r'\\'+macro+r'\b',sym,s)
    s=re.sub(r'\\(?:texfigure|bitmapfigure|choicetexfigure|includegraphics)(?:\[[^\]]*\])?\{[^}]*\}', '', s)
    s=re.sub(r'\\(?:FigureLayoutDeclare|FigureTrimDeclare)[^\n]*','',s)
    s=re.sub(r'\\begin\{[^}]*\}|\\end\{[^}]*\}|\\(?:item|text|mathbb|mathrm|boldsymbol|dfrac|tfrac|frac|left|right|fillinblank|quad|qquad|displaystyle|overrightarrow|sqrt|bs)\b','',s)
    names={'π':'pi','ω':'omega','α':'alpha','β':'beta','γ':'gamma','μ':'mu','θ':'theta','φ':'varphi','λ':'lambda','ρ':'rho','τ':'tau','△':'triangle'}
    s=''.join(names.get(c,c) for c in s).lower().replace('图象','图像')
    return ''.join(re.findall(r'[a-z0-9\u4e00-\u9fff]',s))


def match_score(pdf,tex):
    left=signature(pdf); right=signature(tex)[:230]
    if not right or not left:return 0
    if len(right)>5 and right[:80] in left:return 1.
    # Independent checks on Chinese wording and the sequence of math symbols.
    chars=lambda x: ''.join(re.findall(r'[\u4e00-\u9fff]',x))
    cl,cr=chars(left),chars(right)
    if len(cr)>=7 and cr[:75] in cl:return .96
    def overlap(a,b):
        size=min(3,len(b))
        tokens={b[i:i+size] for i in range(len(b)-size+1)}
        return sum(t in a for t in tokens)/max(1,len(tokens))
    scores=[overlap(left,right)] if len(right)>=6 else [0.]
    if len(cr)>=8:scores.append(overlap(cl,cr))
    if len(right)>=8 and SequenceMatcher(None,right,left[:max(30,int(len(right)*1.5))],autojunk=False).ratio()>.78:scores.append(.81)
    return max(scores)


def classify(answer,section,body):
    letters=re.fullmatch(r'(?:\$)?\s*([A-E](?:[ A-E、,，和]*[A-E])?)[.。]?\s*(?:\$)?',answer)
    if letters and ('选择' in section or '选题' in section or r'\choices' in body):
        keys=''.join(re.findall('[A-E]',letters[1]))
        return keys,'multi' if len(keys)>1 or '多选' in section else 'single'
    return answer,'text'


def write(path,data):
    path.write_text(json.dumps(data,ensure_ascii=False,separators=(',',':')),encoding='utf8')


def mark_original_pages(zip_path,papers,dest):
    import fitz
    headings = ('参考答案','试题答案','试题解答及评分')
    answers,exams={},{}
    with zipfile.ZipFile(zip_path) as original:
        root = original.namelist()[0].split('/')[0]
        for pi,p in enumerate(papers):
            with fitz.open(stream=original.read(root+'/'+p['path']),filetype='pdf') as doc:
                for i,page in enumerate(doc):
                    raw=page.get_text()
                    token=next((h for h in headings if h in raw),None)
                    if not token:continue
                    boxes=page.search_for(token)
                    if not boxes:continue
                    top=min(b.y0/page.rect.height for b in boxes)
                    # Keep mixed pages accessible up to the answer heading.
                    has_questions=top>.18
                    answers[str(pi)]=list(range(i,len(doc)))
                    exams[str(pi)]={'lastQuestionPage':i if has_questions else i-1}
                    if has_questions:exams[str(pi)]['bottom']=max(0,round(top-.008,4))
                    break
    write(dest/'answer-pages.json',answers);write(dest/'exam-pages.json',exams)


def main():
    ap=argparse.ArgumentParser()
    ap.add_argument('zipfile');ap.add_argument('dest',type=Path)
    ap.add_argument('--original-zip',type=Path,help='Locate explicit answer headings within original pages')
    args=ap.parse_args()
    dest=args.dest; aggregate={};index={}; details=dest/'paper-answers'; details.mkdir(exist_ok=True)
    papers=json.loads((dest/'archive.json').read_text())
    archive=zipfile.ZipFile(args.zipfile);comp=blocks(archive)
    sha=archive.comment.decode()
    checked=set(); unmatched=[]; review=[];counts=collections.Counter()
    for pi,paper in enumerate(papers):
        key=pdf_key(paper['path']); source_key=NAMES.get(key,key)
        title,path,rows=comp[source_key]
        assert source_key not in checked,key
        checked.add(source_key)
        url=ROOT_URL+'/blob/'+sha+'/'+path.split('/',1)[1]
        entries=[]; paper_rows=collections.defaultdict(list); number=1; section=''
        for block in rows:
            question=stem(block);answer=format_tex(value(block,'answer'));solution=format_tex(value(block,'solution'))
            answer,mode=classify(answer,section,block)
            entry={'n':number,'mode':mode,'answer':answer,'solution':solution}
            label=re.match(r'^\s*\[([^\]]+)\]',block)
            if label:entry['label']=str(number)+label[1]
            if not answer and not solution:
                review.append((title,number,'empty'));continue
            pos=len(entries);entries.append(entry)
            paper_rows[number].append((pos,question))
            if solution:counts['solution']+=1
            if mode!='text':counts['select']+=1
            next_num=re.findall(r'\\setcounter\{probnum\}\{(\d+)\}',block)
            number=int(next_num[-1])+1 if next_num else number+1-(r'\reuseproblemnumber' in block)
            labels=re.findall(r'\\section\{([^}]+)\}',block)
            if labels:section=labels[-1]
        for j,q in enumerate(paper['items']):
            candidates=paper_rows.get(q['n'],[])
            pdf=re.sub(r'^\s*\d+[.．、]\s*','',q['text'])
            ranks=sorted([(match_score(pdf,question),pos) for pos,question in candidates],reverse=True)
            if not ranks or ranks[0][0]<.52 or len(ranks)>1 and ranks[0][0]-ranks[1][0]<.08:
                unmatched.append((key,q['n'],ranks[0][0] if ranks else None,pdf[:100],stem(candidates[0][1])[:100] if candidates else ''));continue
            score,pos=ranks[0];e=entries[pos];short=e['answer']
            out={'n':q['n'],'detailIndex':pos,'mode':e['mode'],'hasDetail':True}
            if short and len(short)<=200:out['answer']=short
            aggregate[f'r{pi}-{j}']=out
        write(details/f'{pi}.json',{'title':title,'source':SOURCE,'url':url,'items':entries})
        index[pi]=True;counts['paper']+=1;counts['question']+=len(entries)
    if args.original_zip:
        mark_original_pages(args.original_zip,papers,dest)
    assert len(checked)==len(comp)==len(papers)==777
    write(dest/'answers.json',aggregate)
    write(dest/'paper-answer-index.json',index)
    (dest/'answer-credits.txt').write_text('数学真题答案与解析\n来源：DxAThing / Gaokao-Math-Problems-Compilation 及贡献者。\n'+ROOT_URL+'\n源码版本：'+sha+'\n试题上游：deekur / gaokaomath 及原卷各命题方。\nhttps://github.com/deekur/gaokaomath\n本网站对答案与解析做了配卷、题干匹配、分题索引与网页排版调整。除另行标明的第三方内容外，对应的答案、解析及改编内容以 CC BY-SA 4.0 共享。\nhttps://creativecommons.org/licenses/by-sa/4.0/\n原题、题图及其他既有资料的权利按各自来源说明。\n')
    print(counts,'matched',len(aggregate),'unmatched',len(unmatched),'missing',review[:10]);write(Path('/tmp/xt-ans-unmatched.json'),unmatched)
    write(Path('/tmp/xt-ans-missing.json'),review)


if __name__=='__main__':main()
