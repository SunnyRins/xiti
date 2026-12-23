# 习题簿

两个独立的静态站点。每个站点的 `dist/` 都包含可直接运行的网页、脚本、样式和题库。部署时分别以各自的 `dist/` 为站点根目录。

| 站点 | 入口 | 题库 | 来源说明 |
| --- | --- | --- | --- |
| [英语语法填空](english/) | [english/dist/index.html](english/dist/index.html) | 97 个题组，共 946 空 | [题库说明](english/dist/credits.txt) |
| [高考数学](math/) | [math/dist/index.html](math/dist/index.html) | 777 份原卷，共 2,080 张图片 | [原卷许可](math/dist/LICENSE.txt) · [答案与解析](math/dist/answer-credits.txt) · [KaTeX](math/dist/math/LICENSE) |

数学原卷中有 102 份尚无逐题索引，可在「历年试卷」中按页查看。

## 本地运行

在仓库根目录打开两个终端，各执行一条命令。使用 Python 3 即可，无需安装前端依赖。

```sh
python3 -m http.server 8101 --bind 127.0.0.1 --directory english/dist
python3 -m http.server 8102 --bind 127.0.0.1 --directory math/dist
```

打开 [英语站](http://127.0.0.1:8101/) 或 [数学站](http://127.0.0.1:8102/)。网页通过 HTTP 读取题库，直接双击普通版的 `index.html` 可能无法加载数据。

收藏和学习记录保存在浏览器中。更换设备、域名或端口前，请用站内「数据管理」导出备份，再到新地址恢复。仓库不包含个人学习记录。

## 离线使用

- 英语可以直接打开 [english/dist/english-offline.html](english/dist/english-offline.html)。修改英语网页或题库后，运行 `python3 english/build_offline.py` 更新这个单文件版本。
- 数学需要整个离线文件夹。使用 Python 3.9 或更高版本运行 `python3 math/build_offline.py offline/math`，然后打开 `offline/math/index.html`。移动时请复制整个文件夹，详见[使用说明](math/math-offline-instructions.txt)。

## 维护

- 英语题库在 [passages.json](english/dist/passages.json)。数学试卷索引在 [archive.json](math/dist/archive.json)，按卷存放的图片、解析和提示词分别位于 `math/dist/volumes/`、`paper-answers/` 和 `prompt-tex/`。
- 数学站保留了原始导入与构建脚本。仅在重新整理题库时才需要上游压缩包。运行 `import_papers.py` 还需要 PyMuPDF 和 Pillow。使用 Node.js 在仓库根目录执行 `(cd math && node verify_method_rubrics.cjs)` 可检查解题方法判定规则。
- 如需部署到 Sites，请在对应站点目录中将 `.openai/hosting.example.json` 复制为 `.openai/hosting.json`，填入自己的项目 ID。实际配置已加入 Git 忽略列表。推送到本仓库不会自动更新线上站点。

## 初始快照

| 站点 | Sites 版本 | 源提交 |
| --- | --- | --- |
| [英语语法填空](https://xiti-english-desk.novaxqianyu.chatgpt.site) | 4 | `b8f3fb5ca8702136d81a68475530028c6467ea50` |
| [高考数学](https://xiti-math-desk.novaxqianyu.chatgpt.site) | 5 | `09bfb765b9522b918e9b06b79c3724b6d1c1d77f` |
