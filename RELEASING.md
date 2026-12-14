# 发版与迭代

这个仓库使用 `main` 作为开发分支；每个对外版本用一个 `vX.Y.Z` 标签和对应的 GitHub Release 固定下来。Release 里的 `dsh-quick-side-ask.tgz` 是版本无关文件名，所以插件市场的 `releases/latest/download/dsh-quick-side-ask.tgz` 永远指向最新正式版，无需每次发版都改市场条目。

## 发布新版本

1. 更新 `package.json` 的 `version`，并在 `CHANGELOG.md` 增加对应条目。遵循 SemVer：修复用 patch，兼容的新功能用 minor，破坏性变更用 major。
2. 运行本地检查：

   ```sh
   npm run check
   npm pack --dry-run
   ```

3. 在本机 DSH profile 里用插件管理器重新加载/安装并手测受影响流程。
4. 提交并推送：

   ```sh
   git add .
   git commit -m "release: vX.Y.Z"
   git push origin main
   ```

5. 打标签并推送，GitHub Actions 的 Release 工作流会自动生成 tarball、校验和与该标签的 Release：

   ```sh
   git tag -a vX.Y.Z -m "vX.Y.Z"
   git push origin vX.Y.Z
   ```

6. 打开 Actions 页确认 `Release` 工作流成功，并检查：

   ```text
   https://github.com/zimu2208/dsh-quick-side-ask/releases/latest
   ```

## 市场条目

市场目录条目 `zimu2208/dsh-quick-side-ask` 的 `tarball` 指向稳定文件名：

```text
https://github.com/zimu2208/dsh-quick-side-ask/releases/latest/download/dsh-quick-side-ask.tgz
```

普通功能迭代**不需要**再次修改或提交市场条目。只有市场链接、插件名或描述本身变化时才需要向 [awesome-dsh-plugin](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin) 更新那一个 YAML 文件。

## 依赖升级

本插件跟随官方 `@deepseek-ai/dsh-client-ui-sidechat`。升级 DSH 前，先确认官方组件有同版本，并同步更新：

- `package.json` 的 `engines.dsh` 与 `peerDependencies`；
- `README.md` 的版本基线和依赖说明；
- `CHANGELOG.md`；
- 在本机实际测试「点击按钮 → 打开右侧栏 → 提问并得到回答 → 空白/失败提示」。
