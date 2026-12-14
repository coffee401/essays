# 晴天请这边坐

[他山](https://coffee401.github.io/essays/tashan/)　[读随笔](https://coffee401.github.io/essays/)　[整理新稿](https://coffee401.github.io/essays/desk/)　[管理已发表的文章](https://github.com/coffee401/essays/tree/main/_essays)

记忆会因遗忘而模糊，所以需要文字来见证。用来说明，那确实发生过，而此刻，我还在这里。

—— 《在遗忘之前，回答今天》

![湖畔的一张长椅](assets/lakeside.webp)

[更新日志](https://coffee401.github.io/essays/updates/)　[GitHub 版本记录](https://github.com/coffee401/essays/releases)

## 翻阅和摘录

随笔按写作时间从近到远排列。可以按年份筛选、全文检索，或点「随手翻翻」。首页每 3 秒自动切换一幅插画，可暂停、左右滑动或拖动图下的滑块。轻点篇首小画会有回应。

- 在「排版」里选择宋体、楷体或黑体，调整字号与页宽。「恢复默认」会重置这三项。排版偏好保存在当前浏览器。
- 拖动工具栏下的细线可跳读。轻点正文可标出一段，继续滚动后标记跟随阅读位置。点「专注」，小黑猫「望叶」会坐在当前段落旁。轻点它，看看叶子怎样落下。
- 在文中点「摘录」，再点要留下的段落。再点同一段可取消。选择「完成」退出。已摘下的文字和上次读到的位置仅保存在当前浏览器，清理浏览器数据可能会丢失。页脚可切换动效。

## 浏览次数

网站自 2026 年 12 月 14 日起使用 [Vercount](https://github.com/EvanNotFound/vercount) 统计页面浏览次数。每次公开页面首次可见时请求一次，刷新会再计一次。按固定网址区分单篇，按主机名汇总全站。如果今后同一域名下的其他项目也使用该服务，域名总数会合并。此数字仅供参考，网络中断或拦截可能漏计。

计数由站内 `assets/views.js` 完成，不引入第三方脚本和访客标识。只提交公开页面的标准网址和计数选项，服务方可见 IP 等网络信息。书房、预览和 404 页面不请求。计数失败后改用 Vercount 的只读查询，手动重试也不会再提交浏览。启用 DNT 或 GPC 时不自动请求，可主动选择单次查询，或在当前标签页会话内仅查询（仅在 sessionStorage 记录这项选择）。新文章自动继承排版，修改网址会另起计数。

## 书房

在 Windows 本机仓库双击 `_study/launch.cmd`。需要 Node.js 18+、Git 和已登录站主账号的 GitHub CLI。保持 main 与远端同步、工作区干净。每次启动使用临时本机网址，空闲六小时退出。再次使用请重新双击入口。

1. 选「写随笔」或「收录到他山」，拖入 Word（.docx）、TXT、Markdown 或 .shufang 备份。文稿可直接编辑。导入会新开一篇，修订旧文请点已发布列表里的标题。
2. 点击段落可改为章节、引用或插图。用「目录」跳到图片，调整图幅、图注、替代文字及位置。单击右侧预览可定位回编辑区。复杂公式、合并表格、浮动对象请对照原稿复核。
3. 本机版自动存到 `%LOCALAPPDATA%\SunnySeat\Drafts`，稿件和原图会保存在本机。网页整理版草稿只在当前浏览器，点「备份」下载含图文件后可拖回本机版。文字稿 .md 不含图片。
4. 核对署名、转载许可和原图隐私，确认发布。GitHub 会收到当前定稿和用到的图像，包括原图。Word、临时文件和草稿不会提交。可在 [Actions](https://github.com/coffee401/essays/actions) 查看进度。
5. 修改保留原网址。撤回会先存一份本机草稿，可再次发布。删除不会另存副本。公开仓库历史仍可查阅，手工制作的图解等独立资源仍会保留。

## 编排

- 每篇随笔对应 `_essays` 下的 Markdown 或 HTML 文件，书房统一生成 HTML。title、date、description 分别对应篇名、日期和目录短句。
- 同日稿件按文件名升序排列。系列文章用同一文件名前缀和顺序号，元数据 series 为系列名，part 为序号。首页选段及画面顺序由 _data/covers.yml 单独编排。
- mood 对应篇首插画，可选 sun（长椅）、night（星夜）、track（跑道）、river（江面）、lake（木屋）、lens（显微镜）、flower（花枝）、wind（风）、sound（耳机）、compass（指南针）。
- 页面使用本机字体与站内资源，不接入广告或第三方跟踪脚本。正文宋体和楷体分别提供了 [Noto Serif SC](https://github.com/google/fonts/tree/main/ofl/notoserifsc) 和 [霞鹜文楷](https://github.com/lxgw/LxgwWenKai) 的 WOFF2 子集，含已发表随笔用字与常用字，其他生僻字由系统补足。字库随附 [宋体许可](assets/fonts/song-OFL.txt) 和 [文楷许可](assets/fonts/kai-OFL.txt)。

## 他山

支持读书笔记、原文链接、摘录和可公开转载的全文，保留原作者、来源、译者、独立的推荐语。按收录日期倒序。站内搜索涵盖两栏。文章保存在 `_tashan`。书房自动导入嵌入的常见位图，按需生成轻量阅读图，原图可放大。新增媒体在 `assets/uploads` 按栏目、篇目独立管理。已有的《如何运用博弈论赢得人生》另有专门绘制的中文矢量图，保存在 `assets/tashan/game-theory/`。
