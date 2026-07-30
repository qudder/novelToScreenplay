# 前端 Skill 调研与交互重构记录

## 调研范围

本次优先选择规则来源清晰、可直接审阅且维护主体可信的 GitHub 仓库：

| Skill | 仓库 | 适用价值 | 本次采用内容 |
| --- | --- | --- | --- |
| Frontend Design | `anthropics/skills` | 建立与产品领域一致的视觉方向，避免模板化页面 | 以影视改编工作流组织信息，减少无业务含义的装饰 |
| Webapp Testing | `anthropics/skills` | 使用真实浏览器验证本地 Web 应用 | 采用“先观察、再操作、最后核对状态”的验收思路 |
| Web Design Guidelines | `vercel-labs/agent-skills` | 覆盖可访问性、焦点、表单、动画、导航状态和响应式 | 补充全局焦点态、减少动画模式和稳定的移动端导航 |
| React Best Practices | `vercel-labs/agent-skills` | 覆盖请求瀑布、包体积、重渲染和客户端状态 | 复用现有数据 Hook，不引入新的全局状态和重复请求 |

参考地址：

- https://github.com/anthropics/skills/tree/main/skills/frontend-design
- https://github.com/anthropics/skills/tree/main/skills/webapp-testing
- https://github.com/vercel-labs/agent-skills/tree/main/skills/web-design-guidelines
- https://github.com/vercel-labs/agent-skills/tree/main/skills/react-best-practices

## 设计原则

1. 导航表达工作流。功能按“项目资料、剧本制作、视听素材、系统”分组，保留全部原有路由。
2. 上下文持续可见。侧栏展示当前小说、章节数和分析状态，顶部展示当前位置与导入入口。
3. 视觉服务扫描。移除装饰性渐变和背景网格，使用稳定画布、窄边框和有限阴影区分层级。
4. 状态不只依赖颜色。分析状态同时显示文字和状态点，失败、运行中和完成状态均有明确文案。
5. 交互支持键盘和低动态偏好。所有链接、按钮和表单控件都有可见焦点，并支持 `prefers-reduced-motion`。
6. 移动端不丢功能。导航转为可通过菜单按钮打开和 Escape 关闭的分组抽屉，全部功能入口仍可直接访问。

## 改动边界

- 未修改任何后端接口、数据模型、本地存储键或页面路由。
- 未引入新的前端依赖。
- 未调整各业务页面的核心操作流程，降低交互重构对既有功能的回归风险。

## 验收条件

- 前端生产构建必须通过。
- 13 条业务页面路由（另含根路径重定向）必须由开发服务器正常返回。
- 桌面端与移动端必须保留全部导航入口，当前路由需有可识别的激活状态。
- 新增界面文案、注释和日志必须使用中文。
- 真实叙事分析、生图和视频生成需要后端依赖与有效模型配置后再做端到端验收。
