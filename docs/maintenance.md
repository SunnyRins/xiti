# 题库结构、构建与部署

[返回项目首页](../README.md)

两个站点可以独立维护。各自的 `dist/` 同时存放可编辑的网页文件和运行时资源，请保留目录结构。以下命令均从仓库根目录执行。

## 英语站

[passages.json](../english/dist/passages.json) 按篇目保存原文、空号、参考答案、考点与解析。核对原卷时可查看 `source` 和可选的 `answerSource` 字段。更正题目时请保留原有篇目 ID 和空号，方便匹配已有学习记录。

修改网页、样式、脚本、题库或来源说明后，重新生成页脚提供的单文件离线版。

```sh
python3 english/build_offline.py
```

打开 `english/dist/english-offline.html`，确认能选篇、作答和查看解析。提交时把更新后的 HTML 与源文件一起提交。

## 数学站

| 路径 | 内容 |
| --- | --- |
| [archive.json](../math/dist/archive.json) · [volumes/](../math/dist/volumes/) | 原卷路径、页序、题号和题目裁切位置，以及配套 WebP 图片 |
| [bank.json](../math/dist/bank.json) · [answers.json](../math/dist/answers.json) | 精讲题与参考答案索引 |
| [paper-answers/](../math/dist/paper-answers/) · [prompt-tex/](../math/dist/prompt-tex/) | 按试卷编号存放的解析和提问用 LaTeX 题干 |
| [method-families.json](../math/dist/method-families.json) · [method-rubrics.json](../math/dist/method-rubrics.json) | 教师模式使用的解题方法与步骤判定规则 |
| [math/](../math/dist/math/) | KaTeX 脚本、样式、字体和试卷导出资源 |

日常运行和生成离线版均可直接使用仓库内的题库。只有重新导入资料时才需要上游压缩包。[原卷导入脚本](../math/import_papers.py) 还依赖 PyMuPDF 和 Pillow。请先在单独目录生成数据，再检查试卷编号、题图与答案的对应关系。

修改方法判定规则后，用 Node.js 执行现有测试。离线版由 Python 3.9 或更高版本生成，输出目录已加入 Git 忽略列表。

```sh
(cd math && node verify_method_rubrics.cjs)
python3 math/build_offline.py offline/math
```

在 `offline/math/index.html` 中检查原卷翻页、题图和公式显示，以及学生卷和答案卷的打印预览。

## 交互回归测试

安装 Python 版 Playwright 和 Chromium 后，可从仓库根目录运行 `python3 tests/practice.py --offline`。脚本使用独立浏览器上下文，将测试请求映射到本地文件，覆盖选题、分页、刷新后恢复、英语漏答定位和数学原卷检索。它也会单独加载英语离线文件并临时构建数学离线版。测试通过本地资源模拟网页加载，操作系统对 `file://` 的限制需另行核实。

## 部署与版本

静态托管时只需发布对应站点的 `dist/` 内容。使用 Sites 时，将对应学科目录中的 `.openai/hosting.example.json` 复制为 `.openai/hosting.json`，填写自己的项目 ID。实际配置已加入 Git 忽略列表。推送到 GitHub 不会自动更新线上站点。

以下版本对应[首次上传到 GitHub 的快照](https://github.com/SunnyRins/xiti/commit/b5186799229f02f12696d653dda44970c032d8ed)，源提交号来自各站独立的 Sites 仓库。

| 站点 | Sites 版本 | 源提交 |
| --- | --- | --- |
| [英语语法填空](https://xiti-english-desk.novaxqianyu.chatgpt.site/) | 4 | `b8f3fb5ca8702136d81a68475530028c6467ea50` |
| [高考数学](https://xiti-math-desk.novaxqianyu.chatgpt.site/) | 5 | `09bfb765b9522b918e9b06b79c3724b6d1c1d77f` |
