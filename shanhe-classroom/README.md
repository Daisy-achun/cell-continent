# 山河课堂 · 中国河流地貌模拟器（精简版）

中国河流地貌互动模拟器，适合 **16:9 小窗与触屏**，也可在手机竖屏中使用。用真实高程数据还原壶口瀑布、长江三峡瞿塘峡、黄土高原董志塬、黄河三角洲、都江堰等场景，可降雨、放洪水、筑坝、挖掘，观察流水侵蚀与泥沙堆积。

打包遵循 `creative-html-assistant` Skill：ZIP 根目录只有三个文件，`index.html` 内嵌全部脚本，解压后可独立打开。

## 结构

| 路径 | 作用 |
| --- | --- |
| `index.html` | 页面壳（样式 + UI） |
| `src/main.js` | 模拟器逻辑与内置地形数据 |
| `build.js` | 打出 `dist/`（含本地服务版与单文件 `shanhe.html`） |
| `pack.js` | 打成 Skill 交付包 `山河课堂.zip` |
| `preview.png` | 真实 16:9 预览截图 |
| `metadata.jsonl` | 作品名与描述 |

## 本地运行

```bash
cd shanhe-classroom
npm install
npm start
```

浏览器打开 http://127.0.0.1:8081/ 。

## 上传 / 提交

```bash
cd shanhe-classroom
npm run pack
```

得到 `山河课堂.zip`，根目录仅：

```text
山河课堂.zip
├── index.html      # 脚本已内嵌，可离线打开
├── preview.png     # 16:9，宽×9 = 高×16
└── metadata.jsonl
```

不要再包一层文件夹，也不要外挂 `assets/`。
