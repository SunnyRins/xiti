# 习题簿 · 高考英语与数学

用历年高考真题练习英语语法填空和数学。可以按考点选题、限时作答，也可以把选好的题目排成学生卷和答案卷，打印后在纸上练习。两个站点都支持离线使用。

| [进入英语站](https://xiti-english-desk.novaxqianyu.chatgpt.site/) | [进入数学站](https://xiti-math-desk.novaxqianyu.chatgpt.site/) |
| :--- | :--- |
| [![英语组卷室，左侧选择篇目，右侧生成试卷](docs/images/english.png)](https://xiti-english-desk.novaxqianyu.chatgpt.site/#builder) | [![数学练习工作台，左侧作答，右侧筛选知识点](docs/images/math.png)](https://xiti-math-desk.novaxqianyu.chatgpt.site/#practice) |
| **97 个题组 · 946 个填空**，选自 2008 至 2026 年的部分试卷。 | **777 份原卷 · 2,080 张原卷图片**，收录年份从 1952 年至 2026 年。 |
| [专项练习](https://xiti-english-desk.novaxqianyu.chatgpt.site/#practice) · [在线测验](https://xiti-english-desk.novaxqianyu.chatgpt.site/#quiz) · [选题组卷](https://xiti-english-desk.novaxqianyu.chatgpt.site/#builder) | [真题练习](https://xiti-math-desk.novaxqianyu.chatgpt.site/#practice) · [历年试卷](https://xiti-math-desk.novaxqianyu.chatgpt.site/#papers) · [选题组卷](https://xiti-math-desk.novaxqianyu.chatgpt.site/#builder) |

## 怎样开始练习

- **英语限时自测**　进入「在线测验」，指定一篇真题或随机抽取多篇，选择「限时倒计时」。作答时点「定位未答」可跳到尚未填写的空，包括其他篇目中的漏答。交卷后可逐空核对参考答案，查看错题并导出 PDF 报告。
- **数学专项训练**　在「练习工作台」按章节或知识点选题。默认显示有参考答案的真题。想看完整试卷时，进入「历年试卷」，按年份或地区查找。675 份原卷已有逐题索引，其余 102 份可按页阅读。
- **批量选题**　在「选题组卷」中点击「加入本页剩余」可一次加入当前页未勾选的内容。数学站支持用空格组合关键词，如 `2025 复数`，还可以输入页码直接跳转。手机上展开「我的组卷」即可调整试卷或随机抽题。
- **打印试卷**　在「选题组卷」中手动选择或随机抽题，生成试卷后分别打印学生卷和答案卷。英语使用 A4，数学可选 A4 或 A3，也可以下载独立的 HTML 试卷。

> **备份学习记录**　收藏、作答和组卷记录保存在当前浏览器中。更换设备、域名或端口，或从在线版切换到离线版前，请先在「数据管理」中导出记录，再到新环境中导入。清理浏览器数据也可能清除记录。

## 离线使用

**英语**　打开[英语站](https://xiti-english-desk.novaxqianyu.chatgpt.site/)，点击页脚的「下载离线版」。下载后双击 HTML 文件即可。仓库中的同一版本位于 [english/dist/english-offline.html](english/dist/english-offline.html)。

**数学**　[下载仓库 ZIP](https://github.com/SunnyRins/xiti/archive/refs/heads/main.zip) 并解压。在包含本 README 的目录运行以下命令，需要 Python 3.9 或更高版本。

```sh
python3 math/build_offline.py offline/math
```

打开 `offline/math/index.html`。转移到其他电脑时请复制整个 `offline/math/` 文件夹，保留其中的题图、公式字体和解析。详见[数学离线版使用说明](math/math-offline-instructions.txt)。

## 本地运行与维护

两个站点都使用原生 HTML、CSS 和 JavaScript，数学公式由 KaTeX 排版。题库随仓库提供，无需额外下载。使用 Python 3 在仓库根目录运行所需站点的命令，同时启动两站时请分开终端。

**[英语站 · 端口 8101](http://127.0.0.1:8101/)**

```sh
python3 -m http.server 8101 --bind 127.0.0.1 --directory english/dist
```

**[数学站 · 端口 8102](http://127.0.0.1:8102/)**

```sh
python3 -m http.server 8102 --bind 127.0.0.1 --directory math/dist
```

普通版通过 HTTP 加载题库，直接双击 `dist/index.html` 可能无法读取数据。部署静态网站时，分别以 [english/dist/](english/dist/) 和 [math/dist/](math/dist/) 为站点根目录。更多信息见[题库结构、构建与部署](docs/maintenance.md)。

## 资料来源与使用许可

| 内容 | 来源与说明 |
| --- | --- |
| 英语语法填空 | 张艺轩整理的 [高考英语试题库](https://github.com/ZhangYixuan-in-BUPT/gaokao-english-exam-database)，供教学研究使用。详见[选篇与校订说明](english/dist/credits.txt)。 |
| 数学原卷 | [deekur / gaokaomath](https://github.com/deekur/gaokaomath)，见 [CC BY 4.0](math/dist/LICENSE.txt)。 |
| 数学答案与解析 | [DxAThing / Gaokao-Math-Problems-Compilation](https://github.com/DxAThing/Gaokao-Math-Problems-Compilation) 及贡献者。适用 CC BY-SA 4.0 的范围和例外见[来源说明](math/dist/answer-credits.txt)。 |
| 公式排版 | [KaTeX](https://katex.org/)，采用 [MIT 许可证](math/dist/math/LICENSE)。 |

各项资料的许可仅适用于对应内容。仓库目前未为项目代码单独声明开源许可证。

发现错题、题图缺失或页面异常时，欢迎[提交 Issue](https://github.com/SunnyRins/xiti/issues/new)。请注明学科、年份、卷名、题号或篇名，并附上复现步骤或勘误依据。请勿公开个人学习记录或备份文件。
