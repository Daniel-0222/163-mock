### 描述

没有数据库初始化脚本或种子数据，即使应用能够启动，页面也会因为没有文章数据而显示为空白。

### 复现步骤

1. 假设应用入口文件已存在并能启动
2. 访问首页

### 期望行为

首页显示轮播图、新闻列表、侧边栏热门文章等内容，与 163.com 原始网站类似。

### 实际行为

数据库中没有任何文章、评论数据。没有 `db.create_all()` 调用，没有 seed 脚本或 fixtures 文件来填充初始数据。

### 补充信息

- models.py 定义了 Article、Comment、SearchHistory 模型，但没有任何地方创建表或插入数据
- 首页模板依赖 `featured_articles`、`headlines`、`image_news`、`articles`、`rumor_busters`、`trending`、`courses` 等变量，这些都需要数据支撑
