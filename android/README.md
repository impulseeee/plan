# 拾光 Android 版

原生外壳使用 Android 系统 WebView 显示 APK 内置的网页。最低系统版本为 Android 8.0，建议先更新系统 WebView。安装包没有申请联网权限，计划、计时和记录都保存在本机。手机浏览器和安装包各自保存数据，卸载应用或清除应用数据会清空安装包中的记录。

## 使用提醒

- 在应用内打开提醒并允许发送通知。Android 13 及以上需要单独授权通知权限。
- Android 12 及以上可在系统的「闹钟和提醒」设置中允许精确提醒。如果没有授权，应用仍会使用普通系统定时提醒。省电模式和系统调度可能导致通知延后。
- 系统接管已安排的提醒后，关闭页面也能收到通知。专注完成记录会在应用恢复运行时更新。强行停止应用、撤销权限或部分厂商的后台限制可能中断提醒。重新打开应用可恢复仍未到期的提醒。
- 该版本是本地签名的试用安装包，未在应用商店上架。应用仅将内置资源提供给专用 WebView，拒绝外部网页和远程脚本。

## 从源码构建

构建脚本适用于 Linux，依赖 Bash、JDK 17 或更高版本、Android SDK Platform 35、Android SDK Build Tools 35.0.0、Python 3.9 或更高版本、zip 和 sha256sum。先按网页项目的说明生成生产版本。默认目录结构为同级的 `android/` 和 `planner/dist/`。

在 Android 源码目录运行以下命令，将示例中的 SDK 路径改为本机实际路径。

```bash
export ANDROID_HOME=/path/to/android-sdk
bash build.sh
```

若网页产物在其他位置，可通过 `WEB_DIST` 指定绝对路径。脚本默认把产物写入 `../android-tools/build/shiguang.apk`，并检查其 ZIP 对齐和 APK 签名。可用 `OUTPUT_DIR` 指定其他输出目录。

首次构建会在 `../android-tools/signing/` 生成独立签名密钥及口令文件。请在本机妥善保管，避免添加到源码仓库或对外发送。也可以通过 `KEY_DIR` 指定专用目录。更新同一个已安装应用需使用同一签名密钥并递增 `AndroidManifest.xml` 中的版本号。源码包不含试用安装包的签名私钥，自行生成的安装包不能覆盖不同密钥签名的已安装版本。
