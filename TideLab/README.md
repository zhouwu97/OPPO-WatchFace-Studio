# Tide Lab 2.3 · OW20W2 42 mm

当前工程位于 E:\AI\OPPOwatch\TideLab。已安装的版本对应 TideNative.apk。archive 中的旧版 仅作历史参考。独立预览与原生版使用相同包名，不要安装 Tide.apk 覆盖原生版。

## 实机结果

- 旧版首次选中后还停留在固定的预览图上。系统的 DragMorePager 仍可见，补点才能退出。旧版自绘跳过了引擎前景层的首帧通知。
- 修复版在首次实际绘制后通知桌面。14:43 和 14:45 两轮从每日活动切回 Tide，选择层立即隐藏，直接左滑的前台窗口均为 HeyHealthCenter。第二轮选中于 14:45:03.181，系统收到首帧于 14:45:03.435。右滑后选择层保持隐藏。手势超出系统移动阈值、多指或取消后不触发点按。保留长按切换。
- 每日活动和心率使用原生组件订阅。运行时收到 DailyActivityData 和 TimeDependentData，两个槽位都返回了有效数据。心率为系统提供的最近读数，不是持续测量。无有效值显示双横线。未额外申请身体传感器权限。日志只记录数据类型和是否有效。
- AOD 仅在 Android 将显示状态交给视图时切换至低亮分钟界面。日期点按仍是手动预览。系统测试时 AutoAodController 报告未佩戴，未启用 Doze。测试开关已恢复原值 0。佩戴实测补充：用户反馈 Tide 与系统表盘息屏样式一致。两张照片均显示 12月25日、竖排 14 和 48、周五，分别位于右下和左上。系统通用 AOD 已显示，未观察到 Tide 的横排自定义样式。位置变化符合防烧屏位移的表现。此测试不涉及轻智能模式。
- 2.0 跨模式后回到每日活动。启动日志显示低功耗芯片向桌面报告了每日活动包名。2.0 沿用了每日活动的资源标识。传输虽然完成，接收端仍然报错。
- 2.2 为 local.ow2.tide 生成单独的低功耗资源标识 40ed7dcc273abdc78c23d0ae4842eb18。native/lowpower.py 保留本机每日活动的动态字段布局与字体，生成带 TIDE 标记的背景和缩略图。轻智能版无法运行全智能版的 Java 交互。low-power-preview.png 为生成的选择卡片。
- 低功耗资源就绪且主表盘首帧完成时，回报当前样式。已验证芯片资源列表包含上述标识，系统回传选择状态 1。升级测试时系统曾停止实验包并重载桌面，之后再次收到 Tide 的同步确认。2.2 已完成实机跨模式验证。15:06:14.449 启动记录显示 MCU 返回 local.ow2.tide，15:06:14.651 桌面自动加载 Tide Lab，期间无人手动选择。实拍确认轻智能版显示时间、日期和活动图形。未修改系统固件。
- 2.3 修正轻智能长按菜单与官方每日活动重名的问题。原有四个语言文件使用长度前缀和 UTF-8 名称，当前构建统一读取清单中的 Tide Lab。保留表盘标识和动态布局。已校验 APK 内四个标题，更新后轻智能菜单尚待实屏复核。
- 验证时，选中 Tide 后等待芯片同步完成。进入轻智能再回全智能，暂不手动选表盘。连接 ADB 后尽快在本目录运行 python check-mode.py。查看 startup package from MCU 是否为 local.ow2.tide、current face 是否为 Tide Lab。日志轮转后可能无法看到启动记录。脚本只读取日志，不修改手表。
- 开发过程中，旧组件布局缺少尺寸资源导致桌面重启。现版改用数据订阅，保留自绘。测试期间系统也曾停止应用并重载桌面。最终两轮手势回归通过，长时稳定性及功耗尚未验证。

## 制作与安装

1. Preview.java 的 Dial 控制画面。点击时间切换配色，刻度切换秒数和电量，点击步数打开每日活动。dial.png 是静态卡片，改设计后另换同尺寸预览图。native/TideService.java 负责桌面生命周期、手势和绘制。native/Health.java 负责健康数据。native/config.json 保留空的组件布局，数据由服务直接注册。
2. 使用本机 PowerShell 执行 .\native.ps1。依赖 ANDROID_HOME、android-33、build-tools 35.0.0、cmdline-tools/latest、JDK、Python 和 Pillow。设备需连接 ADB。脚本校验本机运行库及每日活动包版本、成品签名、配置和低功耗文件。一旦构建报错不要安装旧产物。
3. 本地保留 build/local.jks。源码包不含密钥或厂商二进制，重新生成的密钥不能直接覆盖已安装版本。仅限本机开发，勿分发包含设备运行库的 APK。
4. 改版先切到每日活动，再执行 adb install -r build/Native.apk。执行 adb shell am start -n local.ow2.tide/.Check 和 adb logcat -d -s TideNative 确认独立视图能加载。随后从系统最近表盘选择 Tide Lab，若没有则滑至表盘商店下方的历史表盘。
5. 回退时先切回官方表盘。必要时 adb uninstall local.ow2.tide 只移除本实验包及其数据。不要删除系统应用。

参考 https://github.com/TeslaCN/oppo-watch-face-dev ，其验证设备为 Watch 4 Pro。本工程为二代本地适配。



