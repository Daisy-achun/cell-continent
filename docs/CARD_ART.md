# 卡片插图清单与提示词

每张知识卡片有两种图：

1. **现场照片**：游戏用自己的镜头对着黏土模型拍的，带编号标注。19 张都已经在卡片里，不需要素材。
2. **卡通图解**：教科书插图风格的结构图（参考图那种画法）。这一种需要图像生成模型来画，共 20 张，清单和提示词在下面。

## 怎么生成

- 每次把「通用风格提示词」和某一张的「画面提示词」拼在一起发给图像 AI。
- 20 张尽量在同一个对话里连续生成，或者把第一张满意的图作为风格参考图附上，画风才统一。
- **图里不要任何文字、标注线、字母、数字。** 图像 AI 写中文常常出错。中文标注和引线由我用代码叠在图上，清晰、可点，而且以后改字不用重画。
- 尺寸：横图 3:2，不小于 1536 × 1024，PNG。背景纯白。
- 文件名用下表的名字（例如 `11-chromatin.png`），直接发到对话里即可。
- 我收到后会逐张对照下面的「必须画对」检查，结构画错的会请你重画那一张。
- 颜色特意和游戏里的黏土模型一致（细胞核紫色、内质网蓝色、线粒体橙红……），这样图解和现场能对上。

## 通用风格提示词（每张都加在最前面）

```
Educational biology textbook illustration, flat 2D cutaway diagram, soft hand-painted digital watercolor texture with clean confident outlines slightly darker than each fill, gentle gradients and soft inner highlights, rounded friendly shapes, saturated but soft pastel colours, even lighting, no cast shadows. Subject centred with generous white margin on all sides so labels can be added later. Pure white background. Landscape 3:2. Absolutely no text, no letters, no numbers, no labels, no leader lines, no captions, no watermark, no signature. Not a 3D render, not a photograph.
```

## 清单

| 编号 | 文件名 | 用在 | 画什么 |
|---|---|---|---|
| 00 | `00-plant-cell.png` | 图鉴首页 | 植物细胞全貌剖面 |
| 01 | `01-cytoplasm.png` | 细胞质基质 | 一小块细胞质的放大 |
| 02 | `02-cellwall.png` | 细胞壁 | 两个相邻细胞之间的细胞壁剖面 |
| 03 | `03-membrane.png` | 细胞膜 | 流动镶嵌模型 |
| 04 | `04-plasmodesma.png` | 胞间连丝 | 穿过细胞壁的通道剖面 |
| 05 | `05-peroxisome.png` | 过氧化物酶体 | 切开的单层膜小球 |
| 06 | `06-chloroplast.png` | 叶绿体 | 叶绿体剖面 |
| 07 | `07-granum.png` | 基粒与类囊体 | 一摞类囊体的特写 |
| 08 | `08-mitochondrion.png` | 线粒体 | 线粒体剖面 |
| 09 | `09-envelope.png` | 核膜 | 核膜一段的剖面 |
| 10 | `10-pore.png` | 核孔 | 一个核孔的剖面 |
| 11 | `11-chromatin.png` | 染色质 | DNA 一级一级收紧的过程 |
| 12 | `12-nucleolus.png` | 核仁 | 切开的细胞核，突出核仁 |
| 13 | `13-rer.png` | 粗面内质网 | 一叠带核糖体的扁平膜囊 |
| 14 | `14-ribosome.png` | 核糖体 | 核糖体沿 mRNA 合成肽链 |
| 15 | `15-ser.png` | 光面内质网 | 光滑的分支管网 |
| 16 | `16-golgi.png` | 高尔基体 | 一叠弯曲的膜囊和囊泡 |
| 17 | `17-vesicle.png` | 囊泡 | 分泌蛋白的运输路线 |
| 18 | `18-vacuole.png` | 中央液泡 | 饱满与失水的两个植物细胞 |
| 19 | `19-cytoskeleton.png` | 细胞骨架 | 微管、微丝和马达蛋白 |

## 逐张提示词

每张下面三项：**提示词**（拼在通用风格之后）、**我会叠加的中文标注**、**必须画对**（验收时检查）。

### 00 植物细胞全貌 `00-plant-cell.png`

```
Cutaway diagram of a single typical plant cell, roughly rectangular with rounded corners. Thick dark-green cell wall on the outside, a thin pale yellow-green cell membrane just inside it. Inside, pale warm peach cytoplasm with tiny scattered red ribosome dots. One very large light-blue central vacuole taking up about half of the cell. A purple nucleus pushed to one side, with a darker magenta nucleolus and small pink pores on its surface. Blue rough endoplasmic reticulum with red dots wrapped around the nucleus. Mint-green smooth endoplasmic reticulum tubules. A yellow-to-orange Golgi stack with small orange vesicles. Several green lens-shaped chloroplasts with darker green stacked discs inside. Several orange-red bean-shaped mitochondria with cream folded inner membranes. One small pale-yellow round peroxisome. A few thin pink filaments and thin green tubes of cytoskeleton. Two or three small channels crossing the cell wall.
```

- 标注：细胞壁、细胞膜、细胞质基质、细胞核、核仁、粗面内质网、光面内质网、核糖体、高尔基体、线粒体、叶绿体、中央液泡、过氧化物酶体、胞间连丝
- 必须画对：有细胞壁、叶绿体和一个大液泡；**不能有中心体**；细胞核被液泡挤在一侧，不在正中。

### 01 细胞质基质 `01-cytoplasm.png`

```
Magnified view of a small region of plant cell cytoplasm. A pale warm peach, slightly translucent gel fills the picture. Floating in it: many tiny red ribosomes, some strung in a row along a thin teal strand, small dots of different colours for dissolved sugars, salts and amino acids, a few small golden glowing spheres. At the edges, partly cropped, a piece of an orange-red mitochondrion, a piece of a green chloroplast and a piece of blue folded membrane. A few thin pink filaments crossing the gel.
```

- 标注：细胞质基质（胶状）、游离核糖体、mRNA、细胞器（局部）、细胞骨架
- 必须画对：基质是连续的一片，细胞器“泡”在里面，不是一个个隔开的格子。

### 02 细胞壁 `02-cellwall.png`

```
Cross-section diagram of the wall between two neighbouring plant cells, running vertically through the middle of the picture. In the very centre a thin light-green middle lamella. On each side of it a thick dark-green cell wall made of long cellulose fibres laid in layers, each layer in a different direction, like plywood. On the inner face of each wall a thin pale yellow-green cell membrane. Beyond the membranes, on the far left and far right, pale peach cytoplasm of the two cells.
```

- 标注：胞间层（果胶）、细胞壁（纤维素）、纤维素微纤丝、细胞膜、细胞质
- 必须画对：顺序左右对称，从中间向两边是 胞间层 → 细胞壁 → 细胞膜 → 细胞质；细胞膜在细胞壁的**内侧**。

### 03 细胞膜 `03-membrane.png`

```
Diagram of the fluid mosaic model of a cell membrane, a slab seen slightly from above in cross-section. Two layers of phospholipids: round pale yellow-green heads on the outer faces, two thin wavy tails each pointing inward so the tails of the two layers face each other. Several large rounded proteins in soft purple and blue: one spanning the whole membrane with a channel through it, one spanning it without a channel, one sitting only on the surface. On the outer side only, short branched sugar chains in orange attached to some proteins.
```

- 标注：磷脂双分子层、亲水的头、疏水的尾、蛋白质（贯穿）、蛋白质（镶嵌在表面）、糖蛋白（只在外侧）
- 必须画对：磷脂是两层，尾对尾；糖链只在膜的一侧。

### 04 胞间连丝 `04-plasmodesma.png`

```
Cross-section diagram of one plasmodesma: a narrow channel passing horizontally through the thick dark-green cell wall between two neighbouring plant cells. The pale yellow-green cell membrane of the left cell continues through the channel and joins the membrane of the right cell, lining the channel like a sleeve. Through the centre of the channel runs one thin blue membrane tube connecting blue endoplasmic reticulum on both sides. Pale peach cytoplasm on both sides, with a few small coloured dots passing through the channel.
```

- 标注：细胞壁、细胞膜（两边相连）、胞间连丝、内质网小管、甲细胞、乙细胞
- 必须画对：两边细胞的细胞膜经过通道连成一体；通道里有一根细管。

### 05 过氧化物酶体 `05-peroxisome.png`

```
Cutaway diagram of one peroxisome: a small sphere with a single thin pale-yellow membrane, a wedge cut away to show the inside. Inside, a fine-grained pale yellow matrix and one angular, faceted crystalline core in cream-brown. A few small colourless bubbles rising from it.
```

- 标注：单层膜、基质、酶的结晶核心、氧气泡；我另加一行反应式 2H₂O₂ → 2H₂O + O₂
- 必须画对：只有**一层**膜；里面没有折叠的内膜（那是线粒体）。

### 06 叶绿体 `06-chloroplast.png`

```
Cutaway diagram of one chloroplast, a green lens-shaped organelle with the front half removed. Two smooth membranes on the outside, an outer and an inner one, with a narrow gap between them. Inside, a pale lime-green fluid. In it, many stacks of flat dark-green discs like stacks of coins, the stacks joined to each other by thin flat green sheets. One or two oval cream-white starch grains, a small pale ring of DNA and a few tiny dots.
```

- 标注：外膜、内膜、基质、基粒、基质片层、淀粉粒
- 必须画对：外面两层膜都是**光滑**的，内膜不向里折叠（折叠的是线粒体）；圆片成摞。

### 07 基粒与类囊体 `07-granum.png`

```
Close-up diagram of one granum inside a chloroplast: a single stack of about six flat dark-green discs like a stack of coins, the front cut away so each disc is seen to be a flattened hollow sac with a thin membrane and a narrow inner space. Small bright green dots embedded in the membranes. A thin flat green sheet leaving the stack on each side towards other stacks. Pale lime-green fluid around the stack. Soft yellow rays of light arriving from the upper left. Small blue water drops entering from below and small colourless bubbles leaving upward.
```

- 标注：类囊体、类囊体薄膜（上面有色素）、类囊体腔、基质片层、基质、光、水、氧气
- 必须画对：每一片是中空的扁囊，不是实心圆片。

### 08 线粒体 `08-mitochondrion.png`

```
Cutaway diagram of one mitochondrion, a bean-shaped orange-red organelle with the front half removed. A smooth outer membrane. An inner membrane in cream colour folded many times into deep shelf-like folds reaching into the interior. Between the folds a pale orange fluid containing one small teal ring of DNA and a few tiny red dots.
```

- 标注：外膜、内膜、嵴、基质、环状 DNA、核糖体
- 必须画对：外膜光滑，**内膜**向里折叠成嵴；嵴和内膜是连着的。

### 09 核膜 `09-envelope.png`

```
Cross-section diagram of a piece of the nuclear envelope of a cell, curving across the picture. Two parallel purple membranes, an outer and an inner one, with a narrow pale space between them. At two places the two membranes join to form round openings, each opening filled by a pink ring-shaped pore. Small red ribosomes sit on the outer membrane only. At one end the outer membrane continues smoothly into a blue folded sheet of rough endoplasmic reticulum studded with red ribosomes. On the inner side, pale lavender nuclear contents with a few teal beaded threads. On the outer side, pale peach cytoplasm.
```

- 标注：外核膜、内核膜、核孔、核糖体、粗面内质网（与外核膜相连）、细胞核内、细胞质
- 必须画对：两层膜；核糖体只在**外**核膜上；外核膜与内质网连通。

### 10 核孔 `10-pore.png`

```
Cross-section diagram of one nuclear pore. The double purple nuclear envelope runs horizontally: outer and inner membranes joined at the edges of a round opening. The opening is filled by a pink pore complex: a ring of rounded protein blocks, thin fibres pointing up into the cytoplasm, and a basket-shaped cage of fibres hanging down into the nucleus. A teal strand of messenger RNA passing upward out through the pore. A small rounded blue protein passing downward in. Pale peach cytoplasm above, pale lavender nuclear interior below with a few teal beaded threads that stay inside.
```

- 标注：核孔复合体、外核膜、内核膜、mRNA（出核）、蛋白质（入核）、DNA（不出核）、细胞质、细胞核内
- 必须画对：篮状结构在**核内**一侧；DNA 留在核里。

### 11 染色质 `11-chromatin.png`

```
Diagram of how DNA is packed, shown as one continuous strand that gets thicker from left to right in four stages. Stage one, far left: a thin cream-coloured DNA double helix with visible rungs. Stage two: the same strand wound almost two turns around each of several teal ball-shaped protein spools, like beads on a string. Stage three: the string of beads coiled tightly into a thicker rope. Stage four, far right: the rope packed into one compact teal X-shaped chromosome with two identical arms joined at one narrow point.
```

- 标注：DNA 双螺旋、组蛋白、核小体、染色质（细丝状）、染色体（分裂时）、着丝粒
- 必须画对：DNA 绕在蛋白质**外面**，不是穿过去；四个阶段是同一根线。

### 12 核仁 `12-nucleolus.png`

```
Cutaway diagram of a cell nucleus with a quarter removed. A purple double-membrane shell with small pink pores. Inside, pale lavender contents with thin teal beaded threads. In the middle, one large dense magenta nucleolus with a grainy surface and no membrane around it. Many small red-pink granules forming on its surface; a few of them drifting away towards the pores and one passing out through a pore.
```

- 标注：核仁（没有膜）、染色质、核糖体亚基、核孔、核膜
- 必须画对：核仁外面**没有膜**。

### 13 粗面内质网 `13-rer.png`

```
Cutaway diagram of rough endoplasmic reticulum: a stack of five or six flattened, gently curved blue membrane sacs lying parallel, each sac hollow with a narrow inner space, the sacs connected to each other at some edges. The outer surfaces densely studded with small red ribosomes. Inside one sac, a small folded protein chain. At the edge of one sac a small round vesicle budding off. At one side the membranes continue into the purple outer membrane of a nucleus, partly visible at the picture edge.
```

- 标注：核糖体、扁平膜囊、内质网腔、正在折叠的蛋白质、出芽的囊泡、核膜
- 必须画对：核糖体在膜的**外**表面；膜囊是连通的。

### 14 核糖体 `14-ribosome.png`

```
Diagram of one ribosome making a protein. The ribosome is made of two rounded parts in red, a larger part above and a smaller part below, with a horizontal teal strand of messenger RNA threaded between them. Inside the ribosome, two small L-shaped transfer RNA pieces in purple, each carrying one round bead-like amino acid. A growing chain of joined round beads in several colours leaving the top of the large part. To one side, another L-shaped piece arriving with its bead.
```

- 标注：大亚基、小亚基、mRNA、tRNA、氨基酸、肽链
- 必须画对：两个亚基一大一小；mRNA 夹在两个亚基**之间**；核糖体外面没有膜。

### 15 光面内质网 `15-ser.png`

```
Diagram of smooth endoplasmic reticulum: a branching, interconnected network of smooth mint-green membrane tubes, like a three-dimensional net of pipes, with completely smooth surfaces and no dots on them. One tube cut open to show that it is hollow. A few small pale-yellow oil droplets near the tubes. At one corner the tubes connect to a blue flat sheet studded with red dots, partly visible.
```

- 标注：管状的膜、表面没有核糖体、脂质、与粗面内质网相连
- 必须画对：表面**没有**任何颗粒；是管状，不是一叠扁囊。

### 16 高尔基体 `16-golgi.png`

```
Cutaway diagram of a Golgi apparatus: a stack of five or six flattened, curved, banana-shaped membrane sacs lying one above another, not connected to each other, the ends of each sac slightly swollen. The sacs grade in colour from pale yellow on the convex side to deep orange on the concave side. On the pale convex side, a few small round vesicles arriving and merging. On the deep-orange concave side, several small round vesicles budding off and leaving.
```

- 标注：顺面（接收）、扁平膜囊、反面（发送）、运来的囊泡、运走的囊泡
- 必须画对：膜囊是弯的，一面凸一面凹；囊泡从一面来、从另一面走。

### 17 囊泡 `17-vesicle.png`

```
Diagram of the route of a secreted protein through a plant cell, reading from left to right. Far left: a piece of blue rough endoplasmic reticulum studded with red ribosomes. Then a small round orange vesicle that has budded from it, travelling right. Then a yellow-to-orange Golgi stack of curved sacs. Then another small orange vesicle leaving the Golgi, travelling right. Far right: a pale yellow-green cell membrane with a vesicle fused into it and opening outward, releasing small dots outside the cell. Plain curved arrows between the stages. One orange-red mitochondrion below the route.
```

- 标注：① 核糖体合成 ② 内质网加工 ③ 囊泡运输 ④ 高尔基体加工、包装 ⑤ 囊泡运输 ⑥ 与细胞膜融合，分泌到细胞外；线粒体（供能）
- 必须画对：顺序是 内质网 → 高尔基体 → 细胞膜；最后一步囊泡的膜并入细胞膜。

### 18 中央液泡 `18-vacuole.png`

```
Two plant cells side by side for comparison, each a rounded rectangle with a thick dark-green cell wall. Left cell, full of water: one huge light-blue central vacuole fills most of the cell and presses a thin layer of pale peach cytoplasm, with a purple nucleus and a few green chloroplasts, flat against the wall; the cell membrane touches the wall everywhere. Right cell, having lost water: the vacuole is much smaller and the cytoplasm with its membrane has shrunk away from the wall, leaving a clear gap between membrane and wall, while the wall keeps its shape.
```

- 标注：液泡膜、细胞液、细胞质、细胞壁；左“吸水后饱满”，右“失水后质壁分离”
- 必须画对：右图缩的是细胞膜和里面的东西，**细胞壁不缩**。

### 19 细胞骨架 `19-cytoskeleton.png`

```
Diagram of the cytoskeleton inside a cell. Several thick, straight, hollow green tubes, one cut across to show it is hollow and built of small round units in rings. Several thin pink filaments, each made of two strands of small beads twisted together, forming a loose net. On one green tube, a small two-legged motor protein in blue walking along it and carrying a round orange vesicle on its back. Pale peach background fluid.
```

- 标注：微管（中空）、微丝、马达蛋白、囊泡
- 必须画对：微管粗而中空，微丝细；马达蛋白沿着微管走。

## 加进游戏之后

- 每张图压成 WebP（10–55 KB，19 张合计不到 600 KB）。打开卡片时才下载，不影响进入游戏的速度。
- 卡片里的位置：自我介绍下面，标题叫“图解”。中文标注和引线是代码叠上去的；点“藏起标注，考考自己”，标注变成问号，点一个揭开一个。
- 00 全貌图放在图鉴页最上面。
- 裁剪范围和每个标注的位置都写在 `tools/art.py` 里，改完运行 `python3 tools/art.py`。

## 验收结果（第一批 20 张）

| 编号 | 结论 | 说明 |
|---|---|---|
| 00 全貌 | 已用 | 图里没有画高尔基体，所以没有标高尔基体 |
| 01 细胞质基质 | 已用 | 没画中央液泡，图注里说明了 |
| 02 细胞壁 | 已用，**建议重画** | 只画了两个细胞共用一堵壁，没有画出胞间层和纤维素纤维的层次 |
| 03 细胞膜 | 裁剪后使用，**建议重画** | 糖链画在了膜的两侧（应只在外侧），裁掉了下半部分 |
| 04 胞间连丝 | **未使用，需要重画** | 通道被画成横穿整个细胞、穿过细胞核和液泡 |
| 05 过氧化物酶体 | 已用 | |
| 06 叶绿体 | 已用 | |
| 07 基粒 | 已用 | |
| 08 线粒体 | 已用 | |
| 09 核膜 | 修补后使用 | 细胞核内部被留成了白洞，用代码填成了淡紫色；两层膜画得不够清楚 |
| 10 核孔 | 已用 | |
| 11 染色质 | 已用 | 示意性的，没有画出 DNA 缠在组蛋白上；这一步由卡片里的分步图补上 |
| 12 核仁 | 已用 | |
| 13 粗面内质网 | 已用 | |
| 14 核糖体 | 已用 | |
| 15 光面内质网 | 裁剪后使用 | 细胞壁和细胞膜被画成了和管网一样的薄荷绿，裁到只剩细胞内部 |
| 16 高尔基体 | 已用，**建议重画** | 小球画在了膜囊里面而不是从边缘出芽，也看不出形成面和成熟面 |
| 17 囊泡 | 已用，**建议重画** | 终点被画成一个封闭的绿色小团，而不是一段细胞膜 |
| 18 中央液泡 | 只用了左半张，**建议重画** | 失水的那个细胞画错了：细胞质不见了，细胞膜还贴在壁上（应是原生质层整体收缩、离开细胞壁） |
| 19 细胞骨架 | 已用 | |
