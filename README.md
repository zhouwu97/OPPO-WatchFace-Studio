# OPPO Watch 2 表盘设计器

给 OPPO Watch 2 做原生表盘的可视化工具：从 12 款模板开始，拖动组件、换样式和配色、设置图片或视频背景，然后生成表盘安装包。同一份设计同时生成全智能和轻智能两种画面。

非官方项目，与 OPPO 无关。

## 现在的状态

早期版本。底层的 TideLab 在一块 42 mm 的 OPPO Watch 2（OW20W2）上验证过。设计器生成的表盘能通过打包校验，还没有在手表上验证。其他型号没有测试。

## 使用

需要 Windows、Python 3.12（含 Pillow）、Node.js、JDK、Android SDK（build-tools 35.0.0、android-33、cmdline-tools）、adb。处理视频还需要 ffmpeg。

1. 用数据线连接手表，在 `TideLab` 运行一次 `native.ps1`。它会从你自己的手表提取运行库，并生成本机签名密钥。
2. 在 `WatchFaceStudio/frontend` 运行 `npm install` 和 `npm run build`。
3. 双击 `WatchFaceStudio/启动设计器.cmd`。
4. 想要单个 exe，安装 `pyinstaller` 后在 `WatchFaceStudio` 运行 `python build_exe.py`。exe 仍需要本机的 TideLab、Java、Android SDK 和 adb。

设计规范、文件格式和轻智能资源的分析见 [设计说明](WatchFaceStudio/设计说明.md)。

## 不要分发安装包

仓库不含 OPPO 的运行库、官方表盘和系统字体。生成的安装包里带有从手表提取的运行库，只供自己使用。分享表盘请用设计器的“导出”。

## 许可证

代码采用 [AGPL-3.0](LICENSE)。`WatchFaceStudio/library/fonts` 和示例里的字体不属于本项目：Roboto 系列采用 Apache-2.0，Noto Serif、Cutive Mono、Saira、Anton、B612、Chakra Petch、Cinzel、Outfit、马善政毛笔楷体和 DSEG 采用 SIL OFL 1.1，新增字体的授权原文在 `library/fonts/licenses`。
