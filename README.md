# 日光之下

[阅读随笔](https://coffee401.github.io/essays/) · [整理文章](https://coffee401.github.io/essays/desk/) · [管理已发表文章](https://github.com/coffee401/essays/tree/main/_essays)

中文随笔集的公开样站，使用 GitHub Pages 内置的 Jekyll 构建，无需另设服务器。五篇排版样文、文中人物及日期均为虚构。样文和封面由 AI 生成。

## 发表一篇文章

1. 用较新版本的浏览器打开「整理文章」。在本机导入 .docx、UTF-8 文本或 Markdown，也可以直接粘贴。
2. 核对标题、日期、分段和预览效果。可在空行之间单独写一行以 `## ` 开头的小标题。导入只提取文字和基本段落，不复制图片、页眉、批注和复杂样式。不要关闭尚未下载的稿件。
3. 下载生成的 Markdown 文件并保留原稿。页面不会自动上传。
4. 确认已是可以公开的定稿。登录有写入权限的 GitHub 账号，点击[上传定稿](https://github.com/coffee401/essays/upload/main/_essays)，选择刚下载的 .md 文件，提交至 main。可以一次上传多篇。
5. 在 [Actions](https://github.com/coffee401/essays/actions) 查看 Pages 构建状态。完成后刷新目录即可。

也可以把生成的 .md 文件放入本地仓库的 `_essays` 文件夹，通过 GitHub Desktop 提交、推送。修改旧文时编辑已有文件，保留原文件名，避免重复发布和链接变动。

**仓库和历史提交均为公开信息。** 只放准备公开的文字。不要提交草稿、密钥或原始 Word 文件。删除公开文件不会自动清除历史记录。整理页对外可见，只有通过 GitHub 权限验证的协作者能够将改动提交到主分支。

## 编排和维护

- 在定稿的头部加一行 `featured: true` 选为卷首。只保留一篇卷首，若未指定则采用日期最新的随笔。将 `description` 换为一行短摘句，可选填 `second_line` 作为第二行。
- 在 `_config.yml` 末尾用注释中的 exclude 行替换当前行，可以让五篇样文退出生成结果。确认页面更新，并把 `about.html` 改为自己的文字。移除排版样文不会抹去其公开历史。
- 站名在 `_config.yml`，版式与配色在 `assets/site.css`，阅读页在 `_layouts/essay.html`。
- 搜索按需读取站内的公开文章索引。字号和夜间模式偏好仅保存在当前浏览器。不使用外部字体、跟踪脚本或第三方评论。
