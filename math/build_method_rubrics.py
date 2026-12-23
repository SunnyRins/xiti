"""Compile reviewed, question-specific method routes. Every step on one route is required."""
import json
import re
from pathlib import Path

DEST = Path(__file__).parent / "dist"
rubrics = {}


def step(label, *aliases):
    return {"label": label, "match": list(aliases)}


def pair(method, target):
    # Natural "用定理求目标" and terse "目标＋定理". Only connectors may intervene.
    glue = "(?:来|可|可得|代入|得出|得到|确定|推出|求出|计算|求得|可求|求|得|算|把|将|换成|化成|化为|联系|列式求|表示|算出|找出)*"
    return [f"(?:{method}){glue}(?:{target})", f"(?:{target})(?:用|由|利用|根据|应用|套用|代入|通过|借助)*(?:{method})"]


def add(keys, *paths):
    for key in keys.split():
        rubrics[key] = list(paths)


def route(*steps):
    return list(steps)


sq=r"(?:\^?2|平方)"
add("2025-3", route(
    step("把虚轴与实轴的长度比写成 b/a",r"b/a(?:=|为|等于)(?:√7|根号7|sqrt\(?7)",r"虚实轴(?:长)?比(?:即|就是|化为|求|换成)b/a",r"(?:轴长比|虚轴.{0,5}实轴).{0,5}(?:求|得到|化成)b/a"),
    step("用双曲线焦距关系求 e",r"e\^?2=1\+\(?b/a",r"e=(?:√|sqrt|根号)\(?1\+",r"c\^?2=a\^?2\+b\^?2.{0,9}(?:e=c/a|求离心率)",r"(?:b/a|半轴比).{0,5}(?:代入|求)(?:双曲线)?离心率")))
add("2025-1",route(step("展开乘积，并用 i²＝−1 化简",r"i\^?2=-1",r"i\+5i\^?2",r"展开.{0,5}(?:积|括号).{0,8}(?:化成|化为)a\+bi"),step("取化简后 i 的系数",r"(?:取|读|看|找)(?:出)?i(?:项)?的?系数",r"虚部(?:为|是|等于)i的?系数",r"(?:看|取|读出)a\+bi(?:中)?的?b")))
add("2025-2",route(step("在 1 至 8 中去掉集合 A 的三个元素，再计数",r"(?:1(?:到|至|~|[-–])8|8个正整数|全集8个).{0,14}(?:去掉|剔除|删去|减去|排除)(?:集合)?(?:a|135|1、3、5|3个)",r"(?:全集|u).{0,6}(?:元素数|个数|基数).{0,6}(?:减去|减|-)(?:集合)?a.{0,4}(?:个数|基数|元素数)",r"8-3")))
add("2025-4",route(step("写出平移后的正切对称中心",r"(?:a|x)=π/3\+kπ/2",r"(?:a|x)=kπ/2\+π/3",r"(?:kπ/2|kpi/2).{0,6}(?:右移|加)(?:π|pi)/3"),step("从中心横坐标中选最小正值",r"(?:选|筛|取|找).{0,6}最小正",r"k=0")))
add("2025-5",route(
    step("用偶性把负自变量变成正数",r"偶(?:函数|性).{0,9}(?:变正|改正|取正|3/4|去负号)",r"f\(?-3/4\)?=f\(?3/4"),
    step("利用周期把自变量移到给定区间后代入",r"周期.{0,12}(?:加2|\+2|11/4|\[?2[,，]?3|已知区间|题给区间)",r"(?:3/4\+2|f\(?11/4).{0,12}(?:代|求|5-2)",r"11/4代入")))
add("2025-7",route(
    step("作与已知直线距离为 1 的两条平行线",r"(?:平移|两侧|两边).{0,8}(?:1|一个单位).{0,7}平行线",r"(?:作|画|找|取).{0,7}(?:距离|相距|距)1.{0,5}平行线",r"距离1的两条平行线"),
    step("比较半径与圆心到两条平行线的距离，要求近线相交且远线相离",r"(?:近线|近的).{0,8}相交.{0,10}(?:远线|远的).{0,8}相离",r"(?:半径|r).{0,6}(?:介于|夹在).{0,10}(?:两距离|两个距离|两线距离|1和3|1与3)",r"1<r<3")))
add("2025-12",route(step("在切点处令导数等于直线斜率",r"(?:导数|导函数|切点斜率)(?:等于|=|为)(?:直线斜率|2)",r"(?:e\^?[xt]|exp\(?[xt]\)?)\+1=2",r"f['′]\(?[xt]\)?=2"),step("把切点代入直线与曲线，令函数值相等",r"(?:切点|x=0|t=0).{0,10}(?:代入|联立).{0,8}(?:直线和曲线|两式|两方程|原函数|曲线)",r"(?:曲线|直线|二者).{0,10}(?:切点|同一点).{0,6}(?:等高|值相等|函数值相等)",r"(?:a\+1|1\+a)=5")))
add("2025-13",route(step("用后四项之和与前四项之和的比求 q⁴",r"(?:后四项|后4项).{0,5}(?:和|之和).{0,5}(?:除以|比|/|是前).{0,12}(?:前四|前4|q\^?4)",r"q\^?4=(?:\(?68-4\)?/4|64/4|16)",r"(?:s8-s4|后四项和)=q\^?4(?:s4|前四项和)"),step("由各项为正选取正的公比",r"(?:正项|各项.{0,3}正|q>0|公比为正|正公比).{0,6}(?:正根|开方|取根|四次根|开四次方)?",r"(?:取|选)(?:正的)?正根")))
add("2025-14",route(step("用对立事件算某一个球至少出现一次的概率",r"1-\(?4/5\)?\^?3",r"(?:指定|某个|一个|单个)球.{0,12}(?:三次|3次).{0,5}(?:都没|均未|均不|都不).{0,10}(?:补|对立|用1减)|(?:对立事件|用1减).{0,12}(?:指定|某个|一个|单个)球.{0,13}(?:没|未|不)"),step("把五个球的出现指标相加，用期望线性性求和",r"(?:期望线性|线性性).{0,12}(?:五|5|相加|求和)",r"(?:五|5)个.{0,12}(?:指标|指示|0-?1变量).{0,8}(?:求和|相加|期望)",r"(?:概率|期望).{0,5}(?:乘5|乘以5|×5)")))
add("2024-1",route(step("在数轴上合并两个相交区间，保留最外侧端点的开闭",r"(?:并|合并|取并|连接).{0,6}(?:区间|数轴).{0,16}(?:端点|开闭|两端开|最左|最右)",r"数轴.{0,8}(?:取|看|合并)(?:覆盖|并集|并起来).{0,10}(?:端点|开闭|开区间)",r"(?:左端|左边|最左).{0,4}-3.{0,8}(?:右端|右边|最右).{0,3}4.{0,5}(?:开|不取)")))
add("2024-2",route(step("两边同乘 i，消去分母",r"(?:两边|等式).{0,5}(?:同乘|乘以|乘)i",r"z=i\(?-1-i|z=\(?-1-i\)?i"),step("用 i²＝−1 展开",r"i\^?2=-1",r"(?:展开|分配).{0,8}(?:i平方|i\^?2).{0,4}(?:变成|用|-)-?1")))
add("2024-3",route(step("将圆的方程配方得到圆心",*pair("配方","圆心"),r"圆心.{0,3}\(?1[,，]?-3"),step("求圆心到给定直线的距离",r"点到直线距离公式",r"(?:圆心|点).{0,8}代入.{0,5}(?:距离公式|点线距离)",r"圆心到直线.{0,5}距离公式")))
add("2024-4",route(step("在二项展开式的通项中令 x 的次数等于 3",r"(?:通项|二项展开|选k个).{0,20}(?:指数|次数|幂次).{0,4}(?:=|等于|为)3",r"4-k/2=3",r"(?:选|取)两?个?.{0,3}(?:根号x|√x).{0,5}(?:两个x|2个x)"),step("用组合数并考虑负号求系数",r"c\(?4[,，]?2|c4(?:选|取)?2|c\^?2_?4",r"(?:组合数|选法).{0,8}(?:系数|正号|负负得正|符号)",r"4个(?:中)?选(?:两个|2个)")))
add("2024-5",route(step("展开点积，把条件化为两向量等模",r"(?:展开|数量积|点积).{0,12}(?:等长|模相等|等模|模长相同)",r"[|∣]a[|∣]\^?2-[|∣]b[|∣]\^?2=0"),step("正向用等长不共线的反例，反向由相等或相反推出等长",r"(?:等长|等模).{0,10}(?:垂直|不共线|不平行|方向不同).{0,14}(?:反之|逆向|相等|相反|必要)",r"(?:相等|相反).{0,10}(?:等长|等模).{0,16}(?:垂直|不共线|不平行|方向不同)")))
add("2024-6",route(step("把最近峰谷的横向距离写成半个周期",r"(?:峰谷|波峰.{0,6}波谷|最大.{0,6}最小).{0,6}(?:半(?:个)?周期|t/2)",r"t/2=(?:π|pi)/2"),step("由正弦函数周期公式求 ω",r"t=2(?:π|pi)/(?:ω|omega)",r"(?:周期公式|周期t).{0,6}(?:求|算)(?:出)?(?:ω|omega|角频率)")))
add("2024-7",route(step("由 S 不变令两次 d·ln N 相等",r"2\.1lnn1=3\.15lnn2",r"(?:s.{0,3}不变|相同的s).{0,12}d.{0,3}lnn.{0,6}(?:相等|不变)"),step("把对数系数化为真数指数，再去掉对数",r"(?:系数|倍数).{0,8}(?:提到|变成|写成|移到|化为).{0,4}(?:指数|幂)",r"(?:去掉对数|两边取指数|两边指数化)")))
add("2024-11",route(step("比较系数得到抛物线的焦距参数",r"(?:2p|4a)=16",r"(?:对照|比较|匹配).{0,8}(?:y\^?2=4ax|y\^?2=2px|标准式.{0,4}系数)"),step("按开口方向写出焦点坐标",r"焦点.{0,6}(?:x轴正|正x轴|p/2|\(?a[,，]?0)",r"(?:向右|开口右).{0,8}(?:焦点|横坐标)")))
add("2024-12",route(step("由终边反向将 cos β 化为 −cos α",r"cos(?:β|beta)=-cos(?:α|alpha)",r"终边.{0,6}(?:反向|对称).{0,10}余弦.{0,6}(?:相反|变号)"),step("利用 cos α 在区间内递减，取 α 的右端点",r"(?:cos(?:α|alpha)|余弦).{0,9}(?:递减|单调减).{0,9}(?:右端|π/3|pi/3|最小)",r"(?:取|代入)(?:α|alpha)?=?(?:π|pi)/3")))
add("2023-1",route(step("解二次不等式确定 N",r"\(?x-3\)?\(?x\+2\)?(?:≥|>=)0",r"x(?:≤|<=)-2.{0,6}x(?:≥|>=)3",r"(?:因式分解|解二次不等式).{0,6}(?:求|得|确定)n"),step("从 M 中留下满足 N 的元素",r"(?:和|与)m(?:相交|取交|求交)",r"(?:从m|m中).{0,8}(?:筛|选|找|保留).{0,8}(?:n|不等式|满足)",r"(?:交集|公共元素).{0,5}-2")))
add("2023-2",route(step("对分子分母同乘分母共轭，求出 z",r"(?:分母|分子分母).{0,9}(?:有理化|乘.{0,3}共轭|同乘1-i)",r"z=-i/2"),step("取共轭后相减",r"(?:取|求|写出).{0,5}共轭.{0,6}(?:相减|作差|再减)",r"(?:虚部|虚系数).{0,5}(?:乘|×)2i")))
add("2023-3",route(step("把垂直条件写成两个向量的数量积为零",r"(?:垂直|正交).{0,8}(?:点积|数量积|内积).{0,4}(?:为零|=0|为0)",r"(?:a\+(?:λ|lambda)b).{0,8}a\+(?:μ|mu)b.{0,6}=0"),step("利用 a·b＝0 和等模消去交叉项",r"(?:a.{0,2}b=0|交叉项为0|交叉项消(?:去|失)|a垂直b).{0,12}(?:等模|等长|模平方.{0,3}2|模长相等)",r"2\+2(?:λμ|lambdamu)=0",r"(?:坐标展开|展开).{0,9}(?:λμ|lambdamu).{0,4}(?:关系|系数|乘积)")))
add("2023-4",route(step("指数底大于 1，将单调性要求传递到内层二次函数",r"(?:底数|底).{0,6}(?:大于1|>1|为2).{0,10}(?:内层|指数|二次).{0,7}(?:递减|单调减)",r"(?:内层|指数|二次函数).{0,7}(?:在01|在\(01\)|须|需|要|应).{0,6}(?:递减|单调减)"),step("将对称轴置于区间右端或其右侧",r"a/2(?:≥|>=)1",r"对称轴.{0,10}(?:不小于1|不小于右端|在1或其右侧|右端及其右侧|大于等于1|≥1|>=1)")))
add("2023-5",route(step("由第二个椭圆半轴与离心率关系得到 e₁",r"(?:e2\^?2=3/4|e2=√3/2).{0,12}(?:e1|除以)",r"(?:第二个椭圆|c2).{0,8}(?:离心率|e2).{0,10}(?:e1|第一个离心率)"),step("把 e₁ 代入第一个椭圆半轴关系求 a",r"1-1/a\^?2=(?:1/4|e1\^?2)",r"e1\^?2=1-1/a\^?2",r"e1.{0,5}代入.{0,9}(?:半轴|1-1/a|离心率公式).{0,6}(?:求|解)a")))
add("2023-6",route(step("连圆心、切点与已知点，利用半径垂直切线构造直角三角形",r"(?:连|连接).{0,5}(?:圆心|切点).{0,14}(?:直角三角形|半径垂直|垂直切线)",r"(?:半径|切线).{0,5}垂直.{0,10}(?:直角三角形|切线长|勾股)"),step("在半角所在直角三角形求正余弦，再用二倍角",r"(?:半角|sinθ|sin\(?α/2).{0,15}(?:二倍角|倍角公式)",r"2sin(?:θ|theta)cos(?:θ|theta)")))
add("2023-8",route(step("用正弦和差公式从 sin(α−β) 求 sin(α＋β)",r"sin\(?(?:α|alpha)\+(?:β|beta)\)?=sin\(?(?:α|alpha)-(?:β|beta)\)?\+2cos",r"(?:和差公式|两角和差|和差角).{0,7}(?:求|得|算)sin\(?(?:α|alpha)\+(?:β|beta)"),step("使用 cos 2x＝1−2sin²x",r"1-2sin\^?2",r"(?:余弦)?二倍角.{0,10}(?:余弦|cos2|cos\(?2)",r"余弦二倍角公式")))
add("2023-13",route(step("选两门时各类各取一门",r"(?:两门|2门).{0,10}(?:各.{0,3}1|各.{0,3}一|4[×*]4|1\+1)"),step("选三门时枚举体育、艺术各取 1 与 2 门的两种分配并相加",r"(?:三门|3门).{0,12}(?:1\+2.{0,5}2\+1|一体两艺.{0,5}两体一艺|一类.{0,3}(?:1|一).{0,7}(?:2|两).{0,8}(?:互换|乘2|乘以2|交换))",r"2[×*]4[×*]6")))
add("2023-14",route(step("求侧棱在底面的投影，用勾股定理求高",r"侧棱.{0,10}投影.{0,8}(?:勾股|求高)",r"勾股.{0,8}(?:投影|高).{0,12}(?:投影|高)",r"h\^?2=2-1/2"),step("将高和两个底面积代入棱台体积公式",r"(?:高|两底面积).{0,12}代入.{0,5}(?:棱台|台体).{0,5}体积",r"(?:棱台|台体)体积公式.{0,12}(?:底面积|上下底|代入)",r"(?:h/3|1/3h).{0,8}(?:4\+2\+1|1\+2\+4)")))

# Target + law shorthand (and the reverse order with common verbs) is valid.
sine = "正弦定理|正弦公式|正弦法则"
cosine = "余弦定理|余弦公式|余弦法则"


def cos_angle(angle):
    x, y = {"a": ("b", "c"), "b": ("a", "c"), "c": ("a", "b")}[angle]
    return step(f"用余弦定理求 cos {angle.upper()}", *pair(cosine, f"cos{angle}|角{angle}的余弦"), 
                rf"cos{angle}=\(?{x}{sq}\+{y}{sq}-{angle}{sq}\)?/\(?2{x}{y}")


def cos_side(x):
    u, v = {"a": ("b", "c"), "b": ("a", "c"), "c": ("a", "b")}[x]
    return step(f"用余弦定理列出边 {x} 的平方关系", *pair(cosine, f"(?:边|边长)?{x}(?:的长)?(?:的平方)?(?![a-z])"),
                rf"{x}{sq}={u}{sq}\+{v}{sq}-2{u}{v}cos{x}")


side_ratio=step("用正弦定理把三个角的正弦比换为三边比",*pair(sine,"边比|三边比|三边的比|边长比|三边之比|各边比例|a[:：]?b[:：]?c"),r"a[:：]b[:：]c=sin",r"(?:正弦比|三角函数比).{0,6}(?:换成|化成|转换为|转为)(?:边比|三边比|边长比)")
add("r231-6 r232-6 r305-12 r514-7",route(side_ratio,cos_angle("b")))
add("r36-7",route(step("用余弦定理求夹角 A 的对边 BC", *pair(cosine,"bc|边a"),r"bc\^?2=ab\^?2\+ac\^?2"),step("用正弦定理将 BC、sin A 和外接圆半径联系起来",*pair(sine,"外接圆半径|外接半径|半径r|r(?![a-z])"),r"(?:2r=bc/sina|r=bc/\(?2sina)")))
add("r339-16",route(step("用正弦定理化出 sin B，并按锐角条件确定 B",*pair(sine,"sinb|锐角b"),r"sinb=b.{0,2}sina/a"),cos_side("b")))
add("r446-17",route(side_ratio,step("将最大边平方与另两边平方和比较以判定角型",r"(?:最大边|最长边).{0,5}平方.{0,12}(?:比较|大于|超过).{0,14}(?:平方和|两边平方)",r"13\^?2>5\^?2\+11\^?2",r"cosc.{0,7}(?:<0|小于0|为负)")))
add("r488-5",route(step("用正弦定理将不等式变成边的不等式",*pair(sine,"边的不等式|边长不等式|角化边|边化不等式"),r"a\^?2(?:<=|≤)b\^?2\+c\^?2-bc"),step("用余弦定理转为 cos A 的范围，再由余弦单调性确定角度",*pair(cosine,"cosa.{0,5}(?:范围|下界)|角a的范围"),r"cosa(?:>=|≥)1/2")))
add("r518-16",route(step("用正弦定理把正弦平方不等式改为三边平方不等式",*pair(sine,"角化边|边平方不等式|三边平方|边的不等式"),r"a\^?2\+b\^?2<c\^?2"),step("用余弦定理判断 C 的余弦符号和角型",*pair(cosine,"cosc(?:的)?(?:正负|符号)|角c的类型"),r"cosc<0|cosc为负|勾股逆定理.{0,6}钝角")))
add("r549-12",route(cos_side("c"),step("用同角关系求正的 sin C",r"sinc=(?:√|根号|sqrt)\(?1-cos\^?2c",*pair("同角关系|平方关系","sinc")),step("由对应边和角使用正弦定理求 sin B",*pair(sine,"sinb"),r"sinb=b.{0,2}sinc/c")))
ab_ratio=step("用正弦定理把 sin A 与 sin B 的比例转为 a 与 b 的比例",*pair(sine,"a/b|b/a|a和b的比|ab的边比|边比|边长比|sina[,，、]?b|b(?![a-z])"),r"a/b=sina/sinb",r"b/a=sinb/sina")
add("r563-8 r564-11",route(ab_ratio,step("用 b＋c＝2a 表示 c，得到三边比例",r"c=2a-b",r"(?:b\+c=2a|和式).{0,9}(?:求|得|算|确定).{0,4}(?:三边比|c/a|c的比例|c与a)",r"(?:边比|三边比|a[:：]?b[:：]?c).{0,5}5[:：]?3[:：]?7"),cos_angle("c")))
add("r634-11",route(step("用正弦定理求 sin A 与 sin C 的比",*pair(sine,"sina/sinc|sina与sinc的比|正弦比"),r"sina/sinc=a/c"),cos_angle("a"),step("将 sin 2A 用二倍角展开，再与 sin C 作比",*pair("二倍角(?:公式)?","sin2a"),r"sin2a=2sinacosa")))
add("r654-12",route(ab_ratio,step("将已知 cos C 及两邻边代入余弦定理求 c",*cos_side("c")["match"],*pair(cosine,"cosc"))))
add("r659-8",route(cos_angle("c"),step("由内角范围求正的 sin C",*pair("平方关系|同角关系|勾股","sinc"),r"sinc=(?:√|根号|sqrt)\(?1-cos\^?2c"),step("用正弦定理求外接圆半径",*pair(sine,"外接圆半径|半径r|r(?![a-z])"),r"2r=7/sinc|r=7/\(?2sinc")))
add("r756-6",route(step("用正弦定理把含正弦的等式转成边的关系",*pair(sine,"边的关系|角化边|边长等式|正弦化边|边长关系"),r"(?:a\+c).{0,2}(?:a-c).{0,2}=b\(?a-b"),cos_angle("c")))
add("r737-15",route(side_ratio,cos_angle("c"),step("由同角关系和二倍角公式求 sin 2C、cos 2C",*pair("二倍角(?:公式)?","sin2c.{0,4}cos2c"),r"sin2c=2sinccosc.{0,14}cos2c="),step("用差角正弦公式求 sin(2C−π/6)",*pair("差角公式|两角差(?:的)?正弦(?:公式)?|正弦差角公式",r"sin\(?2c-(?:pi|π)/6\)?"),r"sin2ccos\(?(?:π|pi)/6\)?-cos2csin")))
add("r757-15",route(step("用正弦定理从 a、b、A 求 sin B",*pair(sine,"sinb"),r"sinb=b.{0,2}sina/a"),cos_side("c"),step("用正弦定理求 sin C",*pair(sine,"sinc"),r"sinc=c.{0,2}sina/a"),step("取锐角 B、C 的正余弦，用差角公式求 sin(B−C)",*pair("两角差(?:的)?正弦(?:公式)?|差角公式|正弦差角公式",r"sin\(?b-c\)?"),r"sinbcosc-cosbsinc")))
# Direct parameter-reading routes shared only by pure, single-part questions.
# Restrict the stems to numeric, unshifted standard forms with no extra condition.
parabola = re.compile(r"\d+[.．]抛物线([xy])2=([+-−]?\d*)([xy])的(焦点坐标|准线方程)(?:为|是)(?:[.。_（）()\s]|\u3000)*")
papers=json.loads((DEST/"archive.json").read_text())
index=json.loads((DEST/"answers.json").read_text())
for pi, paper in enumerate(papers):
    for j, item in enumerate(paper["items"]):
        key=f"r{pi}-{j}"
        if key not in index:continue
        text=re.split(r"\(\s*A\s*\)",item["text"],1)[0].replace(" ","")
        match=parabola.fullmatch(text)
        if not match or match[1]==match[3]:continue
        square,coef,axis,goal=match.groups()
        sign="负" if coef[:1] in ["-","−"] else "正"
        coef=coef.replace("−","-") or "1"
        opposite="负" if sign=="正" else "正"
        if goal=="焦点坐标":
            target=step(f"在 {axis} 轴{sign}方向取四分之一系数的距离作焦点",
                rf"焦点.{{0,8}}{axis}轴{sign}",rf"{axis}轴{sign}.{{0,9}}焦点",
                rf"(?:{axis}坐标|{'横' if axis=='x' else '纵'}坐标).{{0,5}}(?:系数|{coef})(?:除以|/)4")
        else:
            target=step(f"准线垂直于 {axis} 轴，坐标取焦点坐标的相反数",
                rf"准线.{{0,12}}{axis}={'-' if sign=='正' else ''}(?:p/2|a|{coef.lstrip('-')}/4)",
                rf"{axis}={'-' if sign=='正' else ''}(?:p/2|a).{{0,8}}准线",
                rf"准线.{{0,12}}(?:焦点坐标|焦点的{'横' if axis=='x' else '纵'}坐标).{{0,5}}(?:相反数|变号)")
        first=step("对照标准方程，用一次项系数读取焦距参数",rf"(?:2p|4a)={coef.lstrip('-')}",r"(?:标准式|标准方程).{0,10}(?:比较|对比|读|取|求).{0,5}(?:系数|参数p|焦距参数)",r"(?:比较|对比).{0,8}(?:一次项系数|标准式系数)")
        add(key,route(first,target))

# Simple two-set operations: build only for stems fully parsed as two explicit
# numeric sets and a single ∩ or ∪ request. Parameter and logical puzzles are skipped.
set_problem = re.compile(r".*?([ABMNPQ])=\{([^{}]+)\}[，,](?:集合)?([ABMNPQ])=\{([^{}]+)\}[，,](?:则|那么|求)?(?:集合)?([ABMNPQ])([∩∪])([ABMNPQ])(?:是|为|等于|=)?[ （）()_.。\u3000]*")
finite = re.compile(r"[−-]?\d+(?:[,，][−-]?\d+)*")


def numeric_condition(expr):
    if finite.fullmatch(expr):return "list"
    m=re.fullmatch(r"x(?:∈R)?\|([0-9x|⩽⩾≥≤<>=−+()-]+)",expr)
    if not m:return None
    form=m[1]
    if not any(s in form for s in "⩽⩾≥≤<>="):return None
    if "x2" in form or re.search(r"\)\(|x\(",form):return "quadratic"
    if "|" in form:return "absolute"
    if re.fullmatch(r"(?:[−-]?\d+[<>⩽⩾≥≤])?x(?:[<>⩽⩾≥≤=][−-]?\d+)?",form):return "interval"
    if form.count("x")==1 and not re.search(r"x\d+",form):return "linear"
    return None

for pi,paper in enumerate(papers):
    for j,item in enumerate(paper["items"]):
        key=f"r{pi}-{j}"
        if key in rubrics or key not in index:continue
        txt=re.split(r"\(\s*A\s*\)", item["text"],1)[0].replace(" ","")
        eq=set_problem.fullmatch(txt)
        if not eq:continue
        a,av,b,bv,l,op,r=eq.groups()
        types=[numeric_condition(av),numeric_condition(bv)]
        if None in types or a==b or {a,b}!={l,r}:continue
        first=[]
        for name,kind in zip([a.lower(),b.lower()],types):
            if kind=="quadratic":
                first.append(step(f"用根和符号确定集合 {name.upper()} 中二次式的解集",
                    *pair("因式分解|求根判号|二次不等式|符号图",f"(?:集合)?{name}(?:的)?(?:范围|区间|解集)?"),
                    rf"{name}.{{0,6}}(?:因式分解|求两根|解二次不等式)",
                    r"(?:因式分解|求根).{0,10}(?:符号|根区间|区间|解集)"))
            elif kind=="linear":
                first.append(step(f"移项解出集合 {name.upper()} 里 x 的范围",
                    *pair("解一次不等式|一次不等式|移项",f"(?:集合)?{name}(?:的)?(?:解集|区间|范围)"),
                    rf"{name}.{{0,6}}(?:移项|化简一次不等式)",r"解(?:一次)?不等式.{0,7}(?:区间|取值范围)"))
            elif kind=="absolute":
                first.append(step(f"将集合 {name.upper()} 中的绝对值条件转成区间",
                    rf"{name}.{{0,8}}(?:去绝对值|解绝对值|化区间)",r"(?:去|解|展开)绝对值.{0,10}(?:区间|范围|不等式)",r"绝对值.{0,10}(?:化成|化为|转成|转为)(?:双边不等式|区间)"))
        names=r"(?:两个?集合|两组数|两组区间|这两组|两区间|"+a.lower()+r"(?:与|和|及)?"+b.lower()+r")"
        if op=="∩":
            last=step("留下同时满足两个集合条件的值",
                rf"{names}.{{0,9}}(?:共同元素|共有元素|公共部分|公共区间|重合部分|重叠|同时满足)",
                rf"(?:筛|找|取|保留|留下|选).{{0,7}}(?:公共|共有|重合|重叠|共同)(?:元素|区间|部分|的数|范围)",
                r"(?:取|找|筛|保留|选).{0,6}同时满足.{0,8}(?:两个|两组|两条|a和b|m和n|p和q|两集合)",
                r"数轴.{0,14}(?:重叠|重合|公共部分|交集)")
        else:
            last=step("合并两组取值，按原集合的端点或元素确定并集",
                rf"{names}.{{0,6}}(?:所有元素合并|元素合并去重|合并去重|区间合并|覆盖的部分)",
                r"合并.{0,7}(?:元素|两集合|两组数).{0,6}(?:去重|重复)",
                r"数轴.{0,12}(?:所有覆盖|所覆盖|全部覆盖|两段合并)",
                r"(?:合并|取并).{0,8}(?:区间|两段).{0,8}(?:开闭|端点)")
        if len(first)==2 and types[0]==types[1]:
            # Each transformation must be attached to its own set in a two-step case.
            for name,ss in zip((a.lower(),b.lower()),first):
                ss["match"]=[pattern for pattern in ss["match"]
                             if pattern.startswith(name) or "(?:集合)?"+name in pattern]
            if any(not ss["match"] for ss in first):continue
        routes=[route(*first,last)]
        if op=="∩" and types.count("list")==1:
            finite_name=a.lower() if types[0]=="list" else b.lower()
            condition_name=b.lower() if types[0]=="list" else a.lower()
            routes.append(route(step(f"把 {finite_name.upper()} 的每个元素代入 {condition_name.upper()} 的条件，留下满足者",
                rf"(?:把|将)?{finite_name}(?:中|里|的)?(?:每个|各个|各|所有)?(?:数|元素).{{0,8}}代入{condition_name}.{{0,10}}(?:筛|保留|满足|选)",
                rf"逐个代入{condition_name}.{{0,8}}(?:筛选|检验|保留满足)")))
        add(key,*routes)

assert set(q["id"] for q in json.loads((DEST/"bank.json").read_text()))<=set(rubrics)
(DEST/"method-rubrics.json").write_text(json.dumps(rubrics,ensure_ascii=False,separators=(",",":"))+"\n")
print(f"Prepared method rubrics for {len(rubrics)} questions")
