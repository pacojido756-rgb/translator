# GitHub 翻译器

把 GitHub 上的英文内容翻译成中文：仓库 README、仓库内文件、Issue、Pull Request 都可以，代码块保持原样。
在线使用：**https://pacojido756-rgb.github.io/translator/**

## 两种用法

### 1. 网页版（不用安装）

打开上面的链接，粘贴 GitHub 链接或 `owner/repo`，点「抓取并翻译」：

- 仓库链接 / `owner/repo` → 翻译该仓库的 README（附仓库简介）
- 文件链接（`.../blob/main/README.md`）→ 翻译该文件
- Issue / PR 链接 → 翻译标题、正文和前 30 条评论
- 支持译文 / 中英对照 / 原文三种视图，可复制译文 Markdown
- 另有普通文本翻译页签（12 种语言、自动检测）

私有仓库无法抓取；GitHub 接口未登录限流为每小时 60 次。

### 2. 油猴脚本（在 GitHub 页面里一键翻译）

先安装 [Tampermonkey](https://www.tampermonkey.net/)，再点这个链接安装脚本：

**https://raw.githubusercontent.com/pacojido756-rgb/translator/main/github-translator.user.js**

之后打开任意 GitHub 页面，右下角会出现「🌐 翻译此页」按钮：
点一下把 README / Issue / PR 的英文段落就地翻译成中文，再点一下还原原文。
翻译过的段落会缓存在浏览器本地，重复打开不消耗额度。

## 说明

- 翻译引擎可选 MyMemory（免费，匿名约 5000 字/天）或 Google（部分地区不可用）。
  长文档会分段翻译并缓存，已译部分在额度用完时也会保留显示。
- 代码块、行内代码、链接地址不翻译；已经是中文的段落自动跳过。
- 单文件实现，没有构建步骤；本地直接用浏览器打开 `index.html` 也能用。
