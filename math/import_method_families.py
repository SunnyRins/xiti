"""Generate method routes only for recognized complete, single-task question families.

Input is the exact companion ZIP used by import_answers.py.  The selector combines
the matched source stem with its reference derivation.  Unrecognized or multipart
stems are left to manual review.
"""
import argparse
from collections import Counter
import json
from pathlib import Path
import re
import unicodedata
import zipfile

from import_answers import blocks, NAMES, pdf_key, stem, value


def step(label, *alternatives):
    return {"label": label, "match": list(alternatives)}


def compact(tex):
    s = unicodedata.normalize('NFKC', tex)
    s = re.sub(r'\\(?:left|right|displaystyle|quad|qquad)\b', '', s)
    s = s.replace(r'\(', '').replace(r'\)', '').replace(r'\[', '').replace(r'\]', '')
    s = re.sub(r'\s+', '', s)
    return s.replace('−', '-').replace('等于', '为').replace('是', '为')


def matches(pattern, text):
    return bool(re.search(pattern, text))


def near(a, b, gap=10):
    # Bind the operation to its object. Do not let the regex skip over a second
    # formula or a different sequence of named operations.
    return [f'(?:{a}).{{0,{gap}}}(?:{b})', f'(?:{b}).{{0,{gap}}}(?:{a})']


def sets(s, sol):
    # Two explicitly defined sets only; no composed complements or parameters.
    end = re.search(r'([A-Z])\\(cap|cup)([A-Z])(?:为|=)?\(?\)?[.。]?$',s)
    if not end or '条件' in s or not ('集合' in s or '\\{' in s):
        return
    a, op, b = end.groups()
    if a == b or re.search(r'\\complement|补集|\\subset|参数|\\forall|\\exists|定义域|值域|根的|复数|点集|解集为|真子集',s):
        return
    route=[]
    prefix=s[:end.start()]
    defs={}
    for sym in (a,b):
        m=re.search(re.escape(sym)+r'=\\\{(.*?)\\\}',prefix)
        if not m:return
        defs[sym]=m[1]
    for sym,expr in defs.items():
        name=sym.lower()
        if re.fullmatch(r'[\-\d,，]+',expr):
            continue
        if expr.count('|')>1 or 'vert' in expr: return
        if any(c in expr for c in ['sin','cos','tan','sqrt','ln','log','lg','frac','lvert','rvert','绝对值','∈','\\in','倍数','整数','素数','自然数']):
            return
        simple=expr.split('\\mid')[-1].split('|')[-1].split('\\vert')[-1]
        simple=re.sub(r'\\(?:leqslant|geqslant|leq|geq|le|ge)','<',simple)
        if re.fullmatch(r'[x\d\-+=<>≤≥.,{}()^]+',simple) is None:return
        nonlinear=('^' in simple or re.search(r'\)\(',simple))
        if nonlinear:
            route.append(step(f'解出集合 {sym} 中的方程或不等式',
                *near('解|求解|求根|因式分解|因式分解法|根与系数|零点分段|符号表|判别式',name+'(?:的)?(?:二次|不等式|方程)',4),
                *near(name,'分解因式|因式分解|两根|零点分段|根区间',6),
                '分别解(?:两个|两组|两集合的)(?:二次)?(?:不等式|方程)'))
    if op=='cap':
        route.append(step(f'在 {a} 与 {b} 中保留共同部分',
            '取(?:两个|两组|两集合|两区间)?(?:的)?(?:共同|公共|重叠|相交)部分',
            '保留(?:两者|两个集合|两集合|两区间|都满足|同时满足).{0,5}(?:元素|区间|部分|数)',
            *near(a.lower()+'(?:和|与|、|及)?'+b.lower(),'找共同元素|取公共部分|筛选共同元素|取重合部分'),
            '数轴.{0,10}(?:重合|重叠|交集|公共部分)',
            '列举.{0,10}(?:共同元素|公共元素|交集)'))
    else:
        route.append(step(f'合并 {a} 与 {b} 中出现的元素或区间',
            *near(a.lower()+'(?:和|与|、|及)?'+b.lower(),'合并元素|合并区间|合并范围|合并去重|所有元素合并'),
            '合并(?:两个|两组|两集合|两区间|所有|全部)(?:的)?(?:元素|区间|范围|取值)?',
            '数轴.{0,10}(?:并集|全部覆盖|合并)',
            '列举.{0,8}(?:全部元素|所有元素).{0,6}(?:去重|合并)'))
    return '集合交并', [route]


def complex_numbers(s, sol):
    stop='最小|最大|轨迹|充要|取值范围|根的|若存在|方程的根|不可能|不正确|实数根|非实根'
    if len(s)>156 or not ('\\i' in s or '虚数单位' in s) or re.search(stop,s):return
    c=s.replace(r'\mathrm{i}','i').replace(r'\i','i')
    if re.search(r'关于|下列|命题|若.*则.*成立|充要条件|充分条件|方程.*根|复平面上.*距离|圆|三角形', c):return
    div=re.search(r'\\(?:dfrac|frac|tfrac)\{([+\-0-9i]+)\}\{([+\-0-9i]+)\}',c)
    if div and 'i' in div[2] and 'i'!=div[2] and 'z' not in c.replace('复数z','').replace('则z','').replace('z=',''):
        if re.search(r'[abmnxy]=|满足|未知|纯虚数|实数[abmnxy]|\^|乘积|z[+\-]|[+\-]z|\\bar|\\overline', c):return
        if '共轭' in c and '共轭' not in sol:return
        # Only numerical Gaussian fractions. No implicit addition of a second
        # fraction. An explicit target like modulus or quadrant adds a step.
        if c.count('frac')!=1 or not re.search(r'同乘|有理化|共轭|乘以|分子分母',sol):return
        route=[step('分子、分母同乘分母的共轭复数，化为实部加虚部的形式',
                    '分子分母(?:同时|都|各|分别)?(?:同乘|乘以|乘上|乘)(?:以|上)?(?:分母的?)?共轭',
                    '同乘(?:以)?(?:分母的?)?共轭(?:复数)?',
                    '用分母的?共轭.{0,7}(?:有理化|实数化|约分|化简)',
                    '分母(?:有理化|实数化).{0,8}(?:展开|标准式|实部|化简|a\\+bi)')]
        if '共轭' in c:
            route.append(step('所得复数的实部不变，虚部变号','虚部(?:系数)?(?:变号|取反|换号|取相反数)','实部不变.{0,8}虚部.{0,4}(?:相反|变号)'))
        if '复平面' in c:
            if '象限' not in sol or '点' not in c:return
            route.append(step('由实部和虚部的符号确定象限',*near('实部.{0,6}虚部|横纵坐标','符号.{0,4}象限|正负.{0,5}象限',8)))
        elif '虚部' in c:
            route.append(step('取 i 的实系数', '取i(?:的|项的)?系数','读取?虚部|取虚部|虚部为?i的系数'))
        elif '实部' in c:
            route.append(step('取化简后不含 i 的实数项','取实部|取实数项|取常数项|读取?实部|不含i的项'))
        elif '模' in c or 'lvert' in c or '|' in c:
            route.append(step('实部和虚部平方相加后开方','实部.{0,6}虚部.{0,8}平方和.{0,5}(?:开方|开根|根号)','(?:模长|复数模).{0,5}(?:平方和开方|根号)|根号.{0,8}实部.{0,8}虚部'))
        elif not re.search(r'(?:为|=|复数)[(][)]',c) or re.search(r'[+\-]\s*(?:\\)?frac',c):return
        return '复数除法', [route]
    if '复平面' in c and '象限' in sol and len(c)<95 and '共轭' not in c and not re.search(r'frac|\\sqrt|\\bar|满足|纯虚数|轨迹|\\in|[a-hj-y][+\-]i',c) and re.search(r'[-+]?\d+[+\-]\d*i',c):
        if re.search(r'共轭|sin|cos|tan|bar|overline',c):return
        prefix=[]
        if '展开' in sol or re.search(r'i\(|\)(?:\^|i)|cdot|z_?1z_?2',c):
            prefix=[step('先展开复数乘积，用 i²=−1 化简',
                         '展开.{0,10}i(?:\\^?2|²)=[-−]1','i(?:\\^?2|²)=[-−]1.{0,10}(?:展开|化简)',
                         '复数乘法.{0,8}(?:求实部|求出实部|求实虚部|化为标准式|合并实虚部)')]
        return '复数象限', [prefix+[step('将实部、虚部依次作为横纵坐标，再按符号判断象限',
                    '实部.{0,4}(?:横|x).{0,5}虚部.{0,4}(?:纵|y).{0,9}象限',
                    '实部.{0,6}虚部.{0,6}(?:正负|符号).{0,6}象限',
                    '实虚部.{0,5}(?:正负|符号).{0,6}象限')]]
    return


def calculus(s, sol):
    if not ('曲线' in s and '切线' in s and ('导数' in sol or "y'" in sol or "f'" in sol)):return
    if re.search(r'函数.*满足|偶函数|奇函数|周期|极值|恒成立|参数|若.*切线方程为.{2,}则|两条|曲线y=g|直线.*相',s):return
    m=re.search(r'在点[A-Z]?\(([+\-]?\d+),(?:[+\-]?\d+|[fy]\(.+?\))\)处(?:的)?切线(?:的)?(斜率|方程)(?:为|=)?\(\)',s)
    if not m:return
    x=m[1]
    def derivative_step():
        return step(f'对曲线求导，把 x={x} 代入导函数求切线斜率',
                *near('求导|导函数|导数',f'(?:代入|代)(?:切点(?:横坐标)?|x=)?{x}(?![0-9])',12),
                *near('求导|导函数|导数','代入切点横坐标.{0,5}(?:得|求|算)?斜率',14),
                f"(?:k|斜率)=(?:f|y)['′]\\(?{x}\\)?(?![0-9])")
    route=[derivative_step()]
    if m[2]=='方程':route.append(step('用切点和斜率写出点斜式','(?:已知)?切点.{0,7}(?:点斜式|点斜方程)','(?:点斜式|点斜方程).{0,7}(?:切点|切线)','点斜式(?:写|列|求).{0,4}(?:直线|切线|方程)'))
    return '切线斜率与方程',[route]


def conics(s, sol):
    if '双曲线' not in s:return
    if re.search(r'点到|切于|相交|圆|三角形|面积|距离|范围|垂直|最小|最大|共同焦点|两条双曲线',s):return
    if re.search(r'渐近线(?:的)?方程(?:为|=)?\(\)',s) and not re.search(r'[a-z]_[0-9]|经过|虚轴|实轴|离心率|焦距|斜率|一条|已知点|焦点|平移|中心',s) and not re.search(r'[abc]',re.sub(r'\\[a-zA-Z]+','',s),re.I):
        return '标准双曲线渐近线',[[step('保留标准方程的二次齐次部分，令右侧为零，分解成两条直线',
                '右(?:侧|边)(?:的)?1?.{0,4}(?:改为|变为|置|设为|换成|取|等于|令为)0.{0,10}(?:因式分解|分解|开方|解出y|解出x|两条直线)',
                '齐次(?:二次)?(?:项|部分|方程).{0,5}(?:为|等于|取|=)0.{0,10}(?:分解|开方|直线)')]]
    if not re.search(r'离心率(?:为|=)?\(\)',s) or '渐近线' not in s or re.search(r'平行|夹角|交点|等边|顶点|公共|正方形|轴的正半轴|与.*交于|相切|抛物线|垂足|垂线|椭圆',s):return
    if '焦点在y轴' in s or 'y^2' in s and s.find('y^2')<s.find('x^2'):ratio='a/b'
    elif '焦点在x轴' in s or 'x^2' in s and s.find('x^2')<s.find('y^2'):ratio='b/a'
    else:return
    if ('斜率' not in sol and '渐近线' not in sol) or len(s)>140:return
    r=ratio[0]+'(?:/|比)'+ratio[-1]
    return '渐近线求离心率',[[step('由渐近线斜率的绝对值确定 '+ratio,
                 *near('渐近线(?:方程|斜率)?|斜率',r,10)),
                 step('用双曲线 c²=a²+b² 和 e=c/a 求离心率',
                      'c(?:\\^?2|²)=a(?:\\^?2|²)\\+b(?:\\^?2|²).{0,12}(?:e=c/a|离心率)',
                      'e(?:\\^?2|²)=1\\+.{0,4}b(?:\\^?2|²).{0,3}/.{0,3}a(?:\\^?2|²)',
                      'e=(?:sqrt|√|根号).{0,3}1\\+.{0,4}b(?:\\^?2|²)/a(?:\\^?2|²)')]]


def binomial(s, sol):
    if '展开式' not in s or '通项' not in sol and '一般项' not in sol and '第' not in sol:return
    if re.search(r'各项|所有|系数的和|若|如果|已知.*系数|最小|最大|乘积|之和|有理数|非零|正整数|求和|展开式.*则',s):return
    parts=s.split('展开式')
    if len(parts)!=2:return
    form,tail=parts
    # Exclude products and sums of multiple binomial powers.
    if len(re.findall(r'\)\^',form))!=1 or re.search(r'\)\^\{?[a-z]|\)\^\{?\d+\}?[+\-*(]|\)\(',form) or 'y' in form:return
    n=0 if '常数项' in tail else None
    xmatch=re.search(r'x(?:\^\{?(\d+)\}?)?(?:的?项)?的?系数',tail)
    if xmatch:n=int(xmatch[1] or 1)
    if n is None or len(tail)>37:return
    exponent=r'0(?!\d)' if n==0 else str(n)+r'(?!\d)'
    return '二项式指定幂次项',[[step('写出二项展开式含组合数的通项',
                 *near('二项式(?:定理)?|组合数','通项|第k\\+1项|第r\\+1项',6),
                 '写(?:出|下)?(?:展开式的?)?通项|列(?:出)?(?:展开式的?)?通项|通项公式.{0,5}展开'),
                 step('令 x 的总指数为 '+str(n)+'，解出取项次数再代入',
                      '(?:x的?)?(?:总?指数|幂次|次数).{0,5}(?:等于|为|=|取)'+exponent,
                      '令.{0,10}(?:x的幂|x的次数|指数)'+exponent,
                      *(['令不含x|令x消去|常数项.{0,5}零次'] if not n else []))]]



def numeric_sequences(s, sol):
    if not '等差数列' in s or any(t in s for t in ['等比','函数','向量','中项','平方','\\over','b_','积']):return
    z=re.sub(r'_\{(\d+)\}',r'_\1',s)
    if '则' not in z:return
    cond,question=z.rsplit('则',1)
    target=re.search(r'(?:^|前\d+项(?:的)?和|数列前\d+项(?:的)?和|项的和|项和|项的和)([aS])_(\d+)(?:=|为)?\(\)$',question)
    if not target:return
    pairs=re.findall(r'(?<![\d+\-])([aS])_(\d+)=([\-]?\d+)(?![\\\w.+\-])',cond)
    # Only two known, scalar term/sum values. Distinct indices are needed
    # to determine both parameters with independent equations.
    if len(pairs)!=2 or pairs[0][1]==pairs[1][1] or cond.count('=')!=2:return
    for typ,n,num in pairs:
        if len(re.findall(rf'{typ}_{n}(?!\d)',cond))!=1:return
    mode_a='a' in [x[0] for x in pairs];mode_s='S' in [x[0] for x in pairs]
    term=step('用首项和公差表示已知项',
            'a_?n=a_?1\\+.{0,3}n[-−]1.{0,3}d',
            *near('通项(?:公式)?','代入(?:已知|两项)|表示(?:已知|两项)|列方程'))
    sumstep=step('用等差数列求和式表示已知前缀和',
            *near('求和公式|前n项和公式','代入(?:已知|条件)|表示.{0,4}(?:已知|条件)|列方程|列式'))
    solve=step('由两条已知关系确定首项与公差',
               '联立.{0,6}(?:方程|条件|两式)?.{0,6}(?:首项.{0,3}公差|a_?1.{0,3}d)',
               '用两项(?:的)?差.{0,8}(?:下标差|序号差).{0,8}公差',
               '解(?:出|得|方程求)?(?:首项.{0,3}公差|a_?1.{0,3}d)')
    typ,n=target.groups(); tgt=typ.lower()+'_?'+n+'(?![0-9])'
    last=step('用已求参数求 '+typ+'_'+n,
              *near('通项公式|代入通项|用通项|代回','(?:算|求)?'+tgt,10) if typ=='a' else
              near('求和公式|前n项和|首尾项求和|等差求和','(?:算|求)?'+tgt,10))
    return '等差数列的已知项与目标项',[[*([term] if mode_a else []),*([sumstep] if mode_s else []),solve,last]]


def simple_period(s, sol):
    if not s.startswith('函数') or not re.search(r'最小正周期(?:为|=)?\(\)$',s):return
    fns=re.findall(r'\\(cos|sin|tan)',s)
    if len(fns)!=1 or not '周期' in sol:return
    p=re.search(r'\\(?:sin|cos|tan)(?:\\!)?\(((?:-?\d*|\\(?:d?frac)\{\d+\}\{\d+\})x|\\(?:d?frac)\{x\}\{\d+\})(?:[+\-][^()x]*)?\)',s)
    if not p or re.search(r'[|^]|lvert|rvert|\\omega|最值|极值',s):return
    expr=p[1];w=expr.replace('x','')
    if 'frac'in w:
        vals=re.findall(r'\{(\d+)\}',expr)
        w='/'.join(vals) if len(vals)==2 else '1/'+vals[0]
    w=w or '1'
    base='π' if fns==['tan'] else '2π'
    b=r'(?:π|pi)' if base=='π' else r'2(?:π|pi)'
    return '标准三角函数周期',[[step('读出自变量系数 ω='+w,
                    *near('x的系数|角频率|ω=|omega=|w=',re.escape(w)+r'(?!\d)',4)),
                    step('周期取 '+base+' 除以系数的绝对值',
                         '(?:周期|t)=(?:'+b+')/(?:[|]?ω|[|]?omega|[|]?w|'+re.escape(w)+')',
                         '(?:'+b+')(?:除以|/)(?:绝对值|系数|角频率)')]]
FAMILIES=[sets,complex_numbers,calculus,conics,binomial,numeric_sequences,simple_period]


def build(archive_path,dist):
    read=lambda filename:json.loads((dist/filename).read_text())
    archive=read('archive.json'); answers=read('answers.json'); data={}
    counts=Counter()
    with zipfile.ZipFile(archive_path) as z:
        companion=blocks(z)
    for pi,p in enumerate(archive):
        key=pdf_key(p['path']); _,_,source=companion[NAMES.get(key,key)]
        full=read(f'paper-answers/{pi}.json')['items']
        source=[b for b in source if value(b,'answer') or value(b,'solution')]
        assert len(source)==len(full)
        for j,q in enumerate(p['items']):
            ident=f'r{pi}-{j}';k=answers.get(ident)
            if not k or k['mode']!='single':continue
            idx=k['detailIndex']; sol=full[idx]['solution'];s=compact(stem(source[idx]))
            if not sol or not s or '如图' in s or '下列' in s or len(s)>360:continue
            for fn in FAMILIES:
                parsed=fn(s,sol)
                if parsed:
                    family,routes=parsed
                    data[ident]=routes;counts[family]+=1
                    break
    print(counts,'total',len(data))
    (dist/'method-families.json').write_text(json.dumps(data,ensure_ascii=False,separators=(',',':')))


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source_zip',type=Path);parser.add_argument('dist',type=Path)
    args=parser.parse_args();build(args.source_zip,args.dist)
