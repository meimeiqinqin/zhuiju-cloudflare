追剧任意门 · Cloudflare Pages 部署说明

本压缩包是 Cloudflare Pages 兼容版，保留原版页面样式、平台筛选、四个平台“需要梯子”标记、樱之空 :666 端口、平台搜索逻辑和猫眼四平台排行榜。

部署方法（推荐 GitHub 连接）：
1. 解压本 ZIP，将里面全部文件上传到一个新的 GitHub 仓库。
2. 登录 https://dash.cloudflare.com/ ，进入 Workers & Pages → Create → Pages → Connect to Git。
3. 选择刚才的仓库。
4. Framework preset 选 None；Build command 留空；Build output directory 填 /（若控制台不接受 /，填 .）。
5. 保存并部署。

也可以使用 Cloudflare Wrangler CLI 部署 Pages 项目。

重要：
- Pages Functions 已放在 functions/api/，对应 /api/search 和 /api/rankings。
- 请不要只上传 index.html；functions 文件夹必须一起部署，否则搜索和榜单接口无法工作。
- 首次部署后，请测试：页面能否打开、平台列表能否从 GitHub 同步、任一平台搜索、猫眼榜单刷新。
- Cloudflare Pages 与 Netlify 是两套独立部署；本包不会修改你现有 Netlify 网站。
- 本包已完成静态代码/语法/压缩包检查，但尚未在你的 Cloudflare 账户中实际部署，也未进行线上接口验证。部分影视站可能有反爬、地区或网络限制。
