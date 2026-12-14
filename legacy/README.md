# 枕月 · Pillow Moon

一座从黄昏到清晨的睡眠小庭院。A small evening-to-morning sleep sanctuary.

## 打开 / Run

双击 `index.html` 即可（Chrome / Edge / Firefox / Safari 均可）。
No build step, no server, no network needed. Everything you hear is synthesized live with the Web Audio API.

> 字体会优先从 Google Fonts 加载 Noto Serif SC 与 Cormorant Garamond；离线时自动回落到系统宋体，功能不受影响。

## 三段路 / The loop

| 站 | 做什么 |
|---|---|
| **此刻** now | 随时辰变化的问候；显示昨夜记录、你的夜之形、最近七夜的月亮 |
| **壹 · 识己** know | 六个问题 → 五种夜之形（萤 / 鸮 / 鹿 / 弦 / 云），附洞察、傍晚指引，并一键进入为你调好的声景与呼吸 |
| **贰 · 入眠** drift | 8 层合成声音混音（雨、潮、风、溪、火、虫、钵、褐噪）、6 个预设、整体音量、睡眠定时（结束前自动渐隐）；5 种呼吸节律（4·7·8、共振、方息、叹息、潮汐），月亮随呼吸涨落，可选呼吸音引导 |
| **叁 · 归夜** reflect | 月历手记：躺下/醒来时间、睡眠满盈（月相）、心绪、一句话；最近十四夜的潮汐曲线与温和的趋势解读 |
| **合上今夜** close | 今夜的小结（聆听、呼吸、声景），「熄灯」进入近乎全黑的休息屏 |

声音在任何页面之间切换都不会中断；离开「入眠」后，底部的潮汐条会继续显示正在播放的声景与定时。

## 小技巧

- 在「入眠」页按空格键：播放 / 暂停
- 混音竖条可拖动，也可用方向键、PageUp/PageDown 调节；点字可开关该层
- 熄灯后按 Esc 或轻触屏幕回到灯下
- 所有数据只保存在本机浏览器的 `localStorage`（键名前缀 `zhenyue.`）

## 文件

```
index.html
css/style.css
js/store.js     localStorage + 日期工具
js/scene.js     夜空、山影、月亮、倒影（四层 canvas，自适应画质）
js/audio.js     Web Audio 合成引擎、混音、定时渐隐、呼吸音
js/breath.js    呼吸节律控制
js/quiz.js      问题与五种夜之形
js/journal.js   月历手记与潮汐曲线
js/app.js       路由与各页面逻辑
```
