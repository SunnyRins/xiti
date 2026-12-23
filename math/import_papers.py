"""Import the complete gaokaomath ZIP into local page assets and a question index."""
import argparse
import json
import re
import zipfile
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import fitz
from PIL import Image

TOPICS = [
    ('圆锥曲线','双曲线','双曲线'),('圆锥曲线','抛物线','抛物线'),('圆锥曲线','椭圆','椭圆'),
    ('数列','等差数列','等差数列'),('数列','等比数列','等比数列'),('数列','数列的通项与求和','数列'),
    ('复数','复数的运算','复数|虚部|纯虚数|共轭'),
    ('集合与常用逻辑用语','集合的运算','集合'),('集合与常用逻辑用语','充分必要条件','必要条件|充分条件|充要条件'),
    ('立体几何','空间角','二面角|异面直线|平面.*所成角'),('立体几何','空间几何体','棱锥|棱柱|正方体|长方体|圆柱|四面体|棱台|三视图|圆锥'),
    ('平面向量','向量运算','向量'),('概率与统计','数学期望','期望|分布列'),('概率与统计','概率','概率|随机|独立事件'),
    ('概率与统计','统计分析','标准差|中位数|方差|频率分布|统计|回归'),
    ('导数及其应用','导数与切线','导数|切线的斜率|切点|曲线.*切线|极值点|极大值点|极小值点'),
    ('计数原理','二项式定理','二项式|展开式'),('计数原理','排列与组合','种不同|排列|种方案|不同的排法'),
    ('直线和圆','圆的方程与性质','圆心|半径|圆的方程|与圆.*相切'),
    ('三角函数','三角函数与恒等变换','sin|cos|tan|正弦|余弦|正切'),('函数的概念与性质','奇偶性与周期性','奇函数|偶函数|周期'),
    ('函数的概念与性质','函数的性质','单调|定义域|值域'),('指数函数与对数函数','指数与对数','对数|指数函数'),
    ('不等式','不等式的求解','不等式'),('平面解析几何','直线方程','直线的方程|两条直线|直线的斜率'),
]
MARK = re.compile(r'^(\d{1,2})[.．、](?!\d)')
TABLE = [0 if i < 180 else 255 for i in range(256)]


def open_archive(path, dest):
    global archive, output
    archive = zipfile.ZipFile(path)
    output = Path(dest)


def import_one(spec):
    ix, name = spec
    path = name.split('/', 1)[1]
    result = dict(path=path, pages=[], sizes=[], items=[])
    area = []
    markers = []
    seq = 1
    with fitz.open(stream=archive.read(name), filetype='pdf') as doc:
        for page_no, page in enumerate(doc):
            width, height = page.rect.width, page.rect.height
            scale = min(2.6, max(1.8, 1050 / width))
            pix = page.get_pixmap(matrix=fitz.Matrix(scale, scale), colorspace=fitz.csGRAY)
            image = Image.frombytes('L', (pix.width, pix.height), pix.samples).point(TABLE, mode='1')
            url = f'volumes/{ix:03d}-{page_no+1}.webp'
            image.save(output / url, lossless=True, method=1)
            result['pages'].append(url)
            result['sizes'].append([pix.width, pix.height])
            # Horizontal A3 layouts use three stable columns. Other selectable-text
            # papers use one column. The scan-only documents keep their full pages.
            wide = 1180 < width < 1200 and height < width
            edges = [38, 411, 783, 1155] if wide else [0, width]
            words = page.get_text('words')
            for col, (left, right) in enumerate(zip(edges, edges[1:])):
                inside = [w for w in words if left <= (w[0]+w[2])/2 < right]
                candidates = []
                for w in inside:
                    m = MARK.match(w[4])
                    if not m:
                        continue
                    x, y = w[:2]
                    if wide and -1 <= x-left <= 21 or not wide and width*.035 <= x < width*.2:
                        candidates.append((y,int(m.group(1))))
                for y, n in sorted(candidates):
                    if n == seq:
                        seq += 1
                        markers.append((n,len(area),y))
                area.append((page_no,left,right,width,height,inside,wide))
    if len(markers) < 3:
        return result
    for mi,(number,start,y0) in enumerate(markers):
        if mi+1 < len(markers):
            _,end,y1 = markers[mi+1]
        else:
            end,y1 = start,area[start][4] * .948
        parts = []
        content = []
        for i in range(start, end+1):
            page_no,left,right,width,height,words,wide = area[i]
            top = max(0, y0-6) if i==start else (25 if wide else 15)
            bottom = y1-6 if i==end and mi+1<len(markers) else height*(.95 if wide else .97)
            if bottom <= top:
                continue
            inside = [w[4] for w in words if top <= (w[1]+w[3])/2 < bottom]
            if i!=start and not inside:
                continue
            box=[round(k,5) for k in (left/width, top/height, (right-left)/width,(bottom-top)/height)]
            parts.append(dict(page=page_no,box=box))
            content.extend(inside)
        if not parts:
            continue
        line = ' '.join(content)
        clean = line.replace(' ','')
        chapter, topic = '综合题','综合练习'
        for ch, tp, pat in TOPICS:
            if re.search(pat,clean[:480]):
                chapter,topic=ch,tp
                break
        item=dict(n=number,**parts[0],chapter=chapter,topic=topic,text=line[:650])
        if len(parts)>1:
            item['parts']=parts
        result['items'].append(item)
    return result


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('zip');parser.add_argument('output')
    args=parser.parse_args()
    dest=Path(args.output)
    (dest/'volumes').mkdir(parents=True,exist_ok=True)
    with zipfile.ZipFile(args.zip) as z:
        paths=[name for name in z.namelist() if name.lower().endswith('.pdf')]
    data=[]
    with ProcessPoolExecutor(max_workers=7,initializer=open_archive,initargs=(args.zip,args.output)) as pool:
        for idx, result in enumerate(pool.map(import_one,enumerate(paths),chunksize=1),1):
            data.append(result)
            if idx%100==0: print('Imported',idx,flush=True)
    (dest/'archive.json').write_text(json.dumps(data,ensure_ascii=False,separators=(',',':')))
    print('Papers, pages, question locators:',len(data),sum(len(x['pages']) for x in data),sum(len(x['items']) for x in data),flush=True)


if __name__=='__main__':
    main()
