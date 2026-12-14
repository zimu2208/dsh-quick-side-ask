# Changelog

本项目的重要变更记录在此。版本遵循 [Semantic Versioning](https://semver.org/)。

## [1.0.0] - 2026-12-14

首个公开版本。

### 新增

- 在主对话输入框左侧工具栏添加「随手问」按钮。
- 点击后通过 DSH 原生 `sidechat.fork` 创建独立的侧边对话，并在右侧栏打开原生侧聊标签。
- 侧聊创建中禁用重复点击并提供加载状态。
- 空白会话、已有侧聊/子智能体、创建失败、超时与工作区挂接失败均有处理；未打开的空白分支会调用 `archiveUnused` 清理。
- 添加 `zh` / `en` 界面文案与无障碍描述（`aria-label`、`aria-describedby`、`aria-busy`、`role="alert"`）。
- 添加中文、英文插件元数据、原始 SVG 图标与说明文档。
- 添加 GitHub Actions 语法检查和标签驱动的 Release 打包流程。

### 说明

- 依赖官方 `@deepseek-ai/dsh-client-ui-sidechat` 组件提供侧聊 UI 与 `sidechat` 服务。
- 主对话不会新增对话消息；侧聊首次实际使用后，官方组件会向来源 Session 写入一条不可见的 `plugin:client-ui-sidechat/forked` 索引记录，供会话面板列出。这不是模型上下文消息。

[1.0.0]: https://github.com/zimu2208/dsh-quick-side-ask/releases/tag/v1.0.0
