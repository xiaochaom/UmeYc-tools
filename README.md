# UmeYc-tools

UmeYc 的 Steam Deck 工具集插件。当前首页提供「手机扫码输入」入口。

## 手机扫码输入

1. 在 Decky 中打开 **UmeYc 工具集**，选择「手机扫码输入」。
2. 让手机和 Deck 连接同一 Wi-Fi，用手机相机扫描二维码。
3. 在手机页面输入或粘贴文本，点「发送到 Deck」。Deck 页面会显示收到的内容并写入剪贴板。
4. 回到 Deck，在需要的位置粘贴。

二维码只在当前工具打开期间有效，5 分钟后过期，每次只能提交一段文本，最大 64 KiB。内容通过局域网直接发送到 Deck，不经过外部服务器。

Deck 收到文本后会自动尝试写入剪贴板。如果 Steam 界面没有授予后台剪贴板权限，可在工具页按「写入 Deck 剪贴板」完成写入。

## 构建

需要 Node.js 22、pnpm 9 和 Python 3。

```sh
pnpm install --frozen-lockfile
pnpm lint
pnpm exec tsc --noEmit
pnpm build
```

构建产物在 `dist/`。在 Decky 上安装时，请将 `plugin.json`、`main.py`、`assets/`、`dist/` 和依赖文件一起打包。
