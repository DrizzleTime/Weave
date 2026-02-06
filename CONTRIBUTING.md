# 贡献指南

感谢你对 Weave 的关注。

本项目处于快速迭代阶段，欢迎提交 Issue 和 PR。为减少沟通成本，请优先遵循以下约定。

## 一、开始之前

- 在提交代码前，请先阅读 `README.md`，确认功能范围与当前行为。
- 复杂改动建议先提 Issue 讨论，再开始实现。
- Bug 报告请尽量提供复现步骤、环境信息和错误日志。

## 二、本地开发

```bash
bun install
bun run dev
```

构建产物：

```bash
bun run build
```

构建后请在 Chrome 扩展管理页加载 `dist/` 目录进行手动验证。

## 三、代码约定

- 技术栈：TypeScript + React。
- 保持实现简单、可维护，避免不必要抽象。
- 尽量做“小而完整”的改动，避免顺手修改无关模块。
- 不要提交密钥、密码或其他敏感信息。

## 四、提交规范

建议使用 Conventional Commits：

- `feat:` 新功能
- `fix:` 问题修复
- `refactor:` 重构（不改变行为）
- `docs:` 文档更新
- `chore:` 构建/工具链/杂项

示例：

```text
feat: add sentence popup copy action
fix: handle empty api key in sentence mode
refactor: split settings page into tab components
```

## 五、Pull Request 要求

PR 描述请至少包含：

1. 改动目的
2. 主要文件变更
3. 手动验证步骤
4. 风险点或兼容性影响（如有）

涉及 UI 改动时，建议附截图或录屏。

## 六、最小验证清单

提交 PR 前，至少完成：

- `bun run build` 成功
- Popup 页面可正常打开
- Options 页面可正常切换并保存设置
- 至少验证一个内容替换流程（单词或语句）
- 至少验证一个 AI 相关动作（翻译/语法检查/批量翻译）

