# The drawings on the cards ("图解"): turns the painted pictures in art-src/ into small WebP files in art/ and writes src/art.js,
# the table of which picture goes on which card and where its labels sit.   python3 tools/art.py
# The pictures were painted by an image model from the prompts in docs/CARD_ART.md, without any lettering: the labels are laid on
# by the game (HTML over the picture), so they stay sharp and can be reworded. Each picture was checked against the "必须画对"
# list of its prompt; what was wrong is cut off or left out here, and said so in a comment.
#   crop    the part of the picture that is used: x0, y0, x1, y1 as fractions of the original (past 1: white room is added)
#   labels  (text, where the leader ends: x, y or None, side, label x, label y), all as fractions of the ORIGINAL picture.
#           side 'l': the label ends at label x and its leader starts there; 'r': the label starts at label x;
#           'c': the label is centred on (label x, label y). A label with no point names an area and has no leader.
import json, os
from PIL import Image, ImageDraw
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); SRC = os.path.join(ROOT, 'art-src'); OUT = os.path.join(ROOT, 'art')
W = 960   # width of a full picture as stored; a card shows it at most 440 px wide

SPEC = {
 'overview': dict(f='00-plant-cell', crop=(0, 0, 1, 1.10), cap='一个植物细胞的剖面。这张图里没有画高尔基体。', labels=[
   ('细胞壁', .185, .13, 'l', .14, .08), ('叶绿体', .25, .20, 'l', .14, .21), ('细胞核', .285, .37, 'l', .14, .34), ('核仁', .355, .44, 'l', .14, .47),
   ('粗面内质网', .255, .52, 'l', .15, .60), ('线粒体', .225, .60, 'l', .14, .73), ('过氧化物酶体', .385, .755, 'l', .16, .87),
   ('细胞膜', .805, .115, 'r', .87, .08), ('核糖体', .795, .235, 'r', .87, .25), ('中央液泡', .68, .40, 'r', .87, .43), ('细胞质基质', .79, .60, 'r', .87, .62),
   ('光面内质网', .485, .73, 'c', .42, 1.035), ('胞间连丝', .59, .855, 'c', .68, 1.035)]),
 'cytoplasm': dict(f='01-cytoplasm', cap='为了看清细胞质，这张图没有画中央液泡。', labels=[
   ('叶绿体', .25, .20, 'l', .14, .16), ('细胞核', .285, .40, 'l', .14, .40), ('线粒体', .225, .60, 'l', .14, .66),
   ('mRNA', .60, .345, 'c', .555, .245), ('游离核糖体', .67, .505, 'r', .87, .43), ('细胞质基质', .62, .612, 'r', .87, .595)]),
 # 02: shows two cells sharing a wall, but not the layers inside the wall (no middle lamella, no fibres to be seen)
 'cellwall': dict(f='02-cellwall', crop=(0, 0, 1, 1.07), cap='两个细胞的壁之间，还夹着一层果胶做的胞间层，把它们粘在一起（这张图里太薄，没有画出来）。', labels=[
   ('细胞壁', .185, .14, 'l', .14, .12), ('细胞膜', .203, .78, 'l', .14, .86), ('相邻细胞共用的壁', .50, .13, 'c', .50, .04),
   ('甲细胞', None, None, 'c', .30, 1.01), ('乙细胞', None, None, 'c', .69, 1.01)]),
 # 03: the painter put sugar chains on both faces of the membrane; they belong on the outer face only. The lower part is cut off.
 'membrane': dict(f='03-membrane', crop=(.02, .02, .98, .665), cap='流动镶嵌模型：磷脂排成两层，蛋白质镶在里面，像冰山漂在海上。糖链只长在膜的外侧。', labels=[
   ('蛋白质（贯穿整层膜）', .50, .24, 'c', .50, .06), ('糖链', .305, .13, 'l', .16, .10), ('亲水的头', .225, .425, 'l', .10, .40), ('疏水的尾', .335, .535, 'l', .10, .60),
   ('磷脂双分子层', .66, .50, 'r', .90, .44)]),
 # 04 (plasmodesma) is not used: the channel was painted running right across the cell, through the nucleus and the vacuole.
 'peroxisome': dict(f='05-peroxisome', crop=(.16, .12, .84, .78), cap='2H₂O₂ → 2H₂O + O₂：过氧化氢酶把有毒的过氧化氢拆成水和氧气。', labels=[
   ('单层膜', .345, .33, 'l', .28, .22), ('氧气泡', .44, .355, 'l', .28, .50), ('基质', .565, .29, 'r', .72, .24), ('酶的结晶核心', .535, .46, 'r', .72, .56)]),
 'chloroplast': dict(f='06-chloroplast', cap='', labels=[
   ('外膜', .18, .47, 'l', .12, .40), ('内膜', .212, .58, 'l', .12, .62), ('DNA', .325, .66, 'l', .12, .86), ('基质片层', .625, .365, 'r', .88, .12), ('基粒', .72, .35, 'r', .88, .30),
   ('基质', .60, .60, 'r', .88, .74), ('淀粉粒', .415, .50, 'c', .50, .955)]),
 'granum': dict(f='07-granum', crop=(.08, 0, .92, 1), cap='光照到类囊体的薄膜上，水在这里被拆开，放出氧气。', labels=[
   ('光', .30, .20, 'c', .17, .20), ('氧气', .57, .165, 'c', .70, .09), ('类囊体薄膜', .385, .43, 'l', .20, .40), ('基质片层', .22, .50, 'l', .14, .60),
   ('类囊体（一个扁囊）', .705, .37, 'r', .80, .28), ('类囊体腔', .60, .415, 'r', .80, .47), ('水', .505, .86, 'c', .62, .90)]),
 'mitochondrion': dict(f='08-mitochondrion', cap='', labels=[
   ('外膜', .215, .30, 'l', .12, .20), ('内膜', .215, .42, 'l', .12, .50), ('嵴', .39, .32, 'c', .40, .05), ('基质', .64, .47, 'r', .89, .62),
   ('DNA', .44, .46, 'c', .33, .93), ('核糖体', .535, .565, 'c', .62, .93)]),
 # 09: the middle of the nucleus was left white; it is filled in pale violet so that it reads as the inside
 'envelope': dict(f='09-envelope', fill=((.40, .50), (236, 226, 246)), cap='核膜有内外两层。外层连着粗面内质网，上面也附着核糖体。', labels=[
   ('核孔', .44, .25, 'l', .16, .12), ('核膜（两层）', .265, .35, 'l', .16, .30), ('核糖体', .295, .69, 'l', .16, .70), ('粗面内质网', .71, .25, 'r', .85, .20),
   ('染色质', .615, .44, 'r', .85, .50), ('细胞核内', None, None, 'c', .42, .50), ('细胞质', None, None, 'c', .70, .79)]),
 'pore': dict(f='10-pore', cap='mRNA 带着指令出去，蛋白质进来干活，DNA 留在核里。', labels=[
   ('蛋白质（进核）', .525, .10, 'r', .84, .08), ('mRNA（出核）', .49, .24, 'l', .16, .16), ('核膜（两层）', .33, .535, 'l', .12, .52), ('DNA（留在核里）', .415, .66, 'l', .16, .84),
   ('核孔复合体', .66, .61, 'r', .84, .68), ('细胞质', None, None, 'c', .745, .40), ('细胞核内', None, None, 'c', .585, .79)]),
 'chromatin': dict(f='11-chromatin', crop=(0, .17, 1, .57), cap='从左到右：DNA 缠成一串珠子，再一圈圈盘起来，分裂时缩成染色体。', labels=[
   ('DNA 双螺旋', .115, .40, 'c', .115, .25), ('核小体', .335, .415, 'c', .34, .25), ('螺旋盘绕', .63, .40, 'c', .63, .25), ('染色体', .875, .39, 'c', .875, .25)]),
 'nucleolus': dict(f='12-nucleolus', crop=(.08, 0, .92, 1), cap='', labels=[
   ('核膜', .275, .30, 'l', .20, .14), ('核孔', .258, .47, 'l', .18, .42), ('染色质', .335, .60, 'l', .20, .72), ('核仁（没有膜）', .585, .36, 'r', .80, .28), ('核糖体亚基', .628, .632, 'r', .80, .66)]),
 'rer': dict(f='13-rer', cap='', labels=[
   ('核膜', .262, .30, 'l', .14, .30), ('与核膜相连', .31, .585, 'l', .16, .64), ('核糖体', .615, .33, 'r', .86, .26),
   ('扁平膜囊', .69, .48, 'r', .86, .50), ('内质网腔', .60, .56, 'r', .86, .70)]),
 'ribosome': dict(f='14-ribosome', crop=(.14, 0, .88, 1), cap='核糖体沿着 mRNA 一格一格读，tRNA 把氨基酸送进来，肽链越接越长。', labels=[
   ('肽链', .495, .125, 'l', .36, .12), ('大亚基', .36, .42, 'l', .26, .40), ('mRNA', .285, .685, 'l', .22, .685), ('小亚基', .37, .80, 'l', .26, .84),
   ('氨基酸', .712, .505, 'r', .80, .44), ('tRNA', .72, .615, 'r', .80, .66)]),
 # 15: the wall and the membrane were painted in the same mint colour as the tubes, as if they were one thing. Cut to the inside of the cell.
 'ser': dict(f='15-ser', crop=(.215, .125, .785, .825), cap='光面内质网表面光滑，没有核糖体，是一张连通的管网。', labels=[
   ('油滴（脂质）', .567, .262, 'c', .57, .185), ('光面内质网', .722, .44, 'c', .625, .455), ('管是空心的', .53, .60, 'c', .63, .57), ('粗面内质网', .35, .615, 'l', .34, .67)]),
 # 16: the little balls were painted inside the sacs, not budding off them, and the two faces of the stack look alike
 'golgi': dict(f='16-golgi', crop=(0, .07, 1, .93), cap='一叠扁平的膜囊。蛋白质在囊腔里加工、分类，再从边缘装进囊泡送走。', labels=[
   ('边缘鼓出的囊泡', .27, .315, 'l', .16, .17), ('扁平膜囊', .74, .20, 'r', .86, .14), ('运送中的货物', .77, .50, 'r', .88, .67), ('囊腔', .47, .69, 'c', .47, .885)]),
 # 17: the last stop is painted as a closed green blob rather than a stretch of cell membrane; it is labelled for what it stands for
 'vesicle': dict(f='17-vesicle', crop=(0, .10, 1, .94), cap='分泌蛋白的出厂路线，全程由线粒体供能。', labels=[
   ('① 内质网', None, None, 'c', .12, .20), ('② 囊泡', None, None, 'c', .31, .31), ('③ 高尔基体', None, None, 'c', .53, .22), ('④ 囊泡', None, None, 'c', .735, .31),
   ('⑤ 细胞膜', None, None, 'c', .85, .15), ('送出细胞', .95, .44, 'c', .91, .70), ('线粒体（供能）', None, None, 'c', .50, .875)]),
 # 18: the second cell (water lost) was painted with its cytoplasm missing and its membrane still on the wall. Only the full cell is used.
 'vacuole': dict(f='18-vacuole', crop=(.02, .03, .515, .93), cap='吸饱了水的液泡把细胞质挤到边上，细胞被撑得鼓鼓的。', labels=[
   ('细胞壁', .37, .118, 'c', .37, .07), ('细胞质', None, None, 'c', .135, .345), ('细胞液', None, None, 'c', .33, .45), ('液泡膜', .36, .772, 'c', .36, .88)]),
 'cytoskeleton': dict(f='19-cytoskeleton', cap='', labels=[
   ('马达蛋白', .445, .235, 'c', .47, .04), ('囊泡', .415, .29, 'l', .16, .20), ('微丝', .245, .41, 'l', .16, .42), ('微管（空心的管）', .56, .50, 'r', .86, .34)]),
}

os.makedirs(OUT, exist_ok=True); table = {}; total = 0
for key, s in SPEC.items():
    im = Image.open(os.path.join(SRC, s['f'] + '.png')).convert('RGB'); w, h = im.size
    if 'fill' in s: (fx, fy), col = s['fill']; ImageDraw.floodfill(im, (int(fx * w), int(fy * h)), col, thresh=42)
    x0, y0, x1, y1 = s.get('crop', (0, 0, 1, 1)); box = (round(x0 * w), round(y0 * h), round(x1 * w), round(y1 * h))
    page = Image.new('RGB', (box[2] - box[0], box[3] - box[1]), im.getpixel((4, 4))); page.paste(im, (-box[0], -box[1])); im = page   # a crop past the edge leaves white room for labels
    ow = round(W * (x1 - x0)) if (x1 - x0) > .7 else round(W * .78); oh = round(ow * im.size[1] / im.size[0]); im = im.resize((ow, oh), Image.LANCZOS)
    name = s['f'] + '.webp'; im.save(os.path.join(OUT, name), 'WEBP', quality=72, method=6); total += os.path.getsize(os.path.join(OUT, name))
    pc = lambda v, a, b: None if v is None else round((v - a) / (b - a) * 100, 1)
    table[key] = dict(src='art/' + name, w=ow, h=oh, cap=s['cap'], labels=[[t, a, pc(lx, x0, x1), pc(ly, y0, y1), pc(px, x0, x1), pc(py, y0, y1)] for t, px, py, a, lx, ly in s['labels']])
    print('%-14s %4d x %-4d %3d KB' % (key, ow, oh, os.path.getsize(os.path.join(OUT, name)) // 1024))
# The small pictures of the codex page ("图鉴"): one 4:3 cut-out per entry, all on one sheet (art/thumbs.webp), in the order of
# the entries in src/data.js.  (file, centre x, centre y, width) as fractions of the original; the height follows from 4:3.
# Plasmodesma has no drawing of its own yet: its cut-out is the channel in the wall of the overview, with the ER running into it.
THUMBS = [('cytoplasm', '01-cytoplasm', .62, .55, .36), ('cellwall', '02-cellwall', .50, .22, .27), ('membrane', '03-membrane', .50, .35, .48),
  ('plasmodesma', '00-plant-cell', .59, .80, .16), ('peroxisome', '05-peroxisome', .50, .45, .50), ('chloroplast', '06-chloroplast', .50, .52, .76),
  ('granum', '07-granum', .47, .45, .56), ('mitochondrion', '08-mitochondrion', .50, .47, .73), ('envelope', '09-envelope', .42, .50, .56),
  ('pore', '10-pore', .52, .50, .70), ('chromatin', '11-chromatin', .33, .41, .30), ('nucleolus', '12-nucleolus', .52, .50, .50),
  ('rer', '13-rer', .46, .42, .56), ('ribosome', '14-ribosome', .52, .50, .60), ('ser', '15-ser', .60, .50, .34), ('golgi', '16-golgi', .50, .50, .74),
  ('vesicle', '17-vesicle', .36, .40, .36), ('vacuole', '18-vacuole', .27, .48, .52), ('cytoskeleton', '19-cytoskeleton', .48, .42, .44)]
TW, TH, COLS = 280, 210, 5; rows = -(-len(THUMBS) // COLS); sheet = Image.new('RGB', (COLS * TW, rows * TH), 'white'); fills = {s['f']: s['fill'] for s in SPEC.values() if 'fill' in s}
for i, (key, f, cx, cy, wf) in enumerate(THUMBS):
    im = Image.open(os.path.join(SRC, f + '.png')).convert('RGB'); w, h = im.size
    if f in fills: (fx, fy), col = fills[f]; ImageDraw.floodfill(im, (int(fx * w), int(fy * h)), col, thresh=42)
    cw = wf * w; ch = cw * TH / TW; box = (round(cx * w - cw / 2), round(cy * h - ch / 2), round(cx * w + cw / 2), round(cy * h + ch / 2))
    page = Image.new('RGB', (box[2] - box[0], box[3] - box[1]), 'white'); page.paste(im, (-box[0], -box[1]))
    sheet.paste(page.resize((TW, TH), Image.LANCZOS), ((i % COLS) * TW, (i // COLS) * TH))
sheet.save(os.path.join(OUT, 'thumbs.webp'), 'WEBP', quality=70, method=6); tk = os.path.getsize(os.path.join(OUT, 'thumbs.webp')); total += tk; print('thumbs', tk // 1024, 'KB')
thumbs = dict(src='art/thumbs.webp', cols=COLS, rows=rows, at={k[0]: i for i, k in enumerate(THUMBS)})
js = "// Written by tools/art.py: do not edit by hand. The drawing on each card: file, size, caption, labels [text, side, label x, label y, point x, point y] in percent.\nexport const ART = " + json.dumps(table, ensure_ascii=False, separators=(',', ':')) + ";\n// The sheet of small pictures for the codex page: which cell of the sheet belongs to which entry\nexport const THUMBS = " + json.dumps(thumbs, separators=(',', ':')) + ";\n"
open(os.path.join(ROOT, 'src', 'art.js'), 'w').write(js); print('total', total // 1024, 'KB')
