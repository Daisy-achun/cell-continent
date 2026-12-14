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

会得到 `shanhe-classroom-dist.zip`。zip **根目录**必须包含：

| 文件 | 作用 |
| --- | --- |
| `index.html` | 入口 |
| `game.js` | 逻辑 |
| `preview.png` | 抖音预览页作品卡片封面 |
| `metadata.jsonl` | 作品名称 / 描述等元数据 |

不要再包一层文件夹。

2. 提交时直接上传这个 zip。

3. 本包特点：
   - 入口是 `index.html`，脚本用相对路径 `./game.js`
   - **无外链 CDN**
   - 竖屏优先
   - 已含校验要求的 `preview.png` 与 `metadata.jsonl`
