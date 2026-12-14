# 山河课堂 · 中国河流地貌模拟器（精简版）

竖屏互动地理沙盘：用真实高程数据还原壶口瀑布、长江三峡瞿塘峡、黄土高原董志塬、黄河三角洲、都江堰等场景，可降雨、放洪水、筑坝、挖掘，观察流水侵蚀与泥沙堆积。

打包格式与仓库根目录的「细胞大陆」一致：构建后得到 `dist/index.html` + `dist/game.js`，方便上传静态托管或作为抖音兴趣卡落地页的 H5 底稿。

## 结构

| 路径 | 作用 |
| --- | --- |
| `index.html` | 页面壳（样式 + UI，不含大段逻辑） |
| `src/main.js` | 模拟器逻辑与内置地形数据 |
| `build.js` | 打出 `dist/` |
| `pack.js` | 把 `dist/` 打成可上传的 zip |
| `dist/` | **上传用产物**（与细胞大陆的 `dist/` 同形态） |

## 本地运行

```bash
cd shanhe-classroom
npm install
npm run build
```

然后起本地服务（不要用 `file://` 直接打开）：

```bash
npm start
# 或：cd dist && python3 -m http.server 8081
```

浏览器打开终端里打印的地址（默认 http://127.0.0.1:8081/）。手机建议竖屏。

## 上传 / 提交（抖音）

1. 生成产物并打包：

```bash
cd shanhe-classroom
npm run pack
```

会得到 `shanhe-classroom-dist.zip`（约 0.5–1 MB）。zip **根目录**就是 `index.html` 和 `game.js`，不要再包一层文件夹。

2. 提交时用这个 zip，或解压后上传整个文件夹（入口必须是根上的 `index.html`）。

3. 本包特点（对照抖音常见 H5 / 兴趣卡落地页要求）：
   - 入口是 `index.html`，脚本用相对路径 `./game.js`
   - **无外链 CDN**（字体用系统字体，资源都打在包内）
   - 竖屏优先，适合信息流里打开
   - 体积远小于常见包体上限

若要接到抖音「兴趣卡」工程（OpenCard + 落地页），把本 `dist/` 当作完整 H5 底稿交给兴趣卡 CLI / AI 工坊做接入即可。
