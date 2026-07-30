# 架构调研与解耦重设计

## 结论

本项目有必要重新设计架构，但不建议一次性重写。当前代码已经按 `apps/web`、`apps/api`、`packages/shared` 做了仓库级分层，也有 `domain/services/repositories` 目录；问题集中在模块边界没有真正通过依赖规则落实：HTTP 路由直接装配所有具体服务，工作流服务直接持有全局仓储和分析函数，模型网关反向依赖供应商服务，缓存层还通过运行时导入业务模块。

本次先完成“文档导入与叙事分析”垂直切片的依赖倒置，保持现有 API 和页面不变。后续按领域边界逐步迁移，避免影响媒体生成和现有本地缓存。

## GitHub 调研

调研时间：2026-07-28。仓库信息通过 GitHub REST API 的公开仓库元数据与项目文档核对，星标数量为调研时的近似值。

| 项目 | 可借鉴做法 | 对本项目的启发 |
| --- | --- | --- |
| [fastapi-clean-example](https://github.com/ivan-borovets/fastapi-clean-example) | FastAPI 只负责适配 HTTP；应用层依赖协议，使用 DI、DIP、CQRS，避免有状态全局对象 | 路由不应直接依赖 `document_store`、模型客户端等具体实现；组合根统一装配 |
| [Cosmic Python](https://github.com/cosmicpython/book) | 端口/适配器、服务层、工作单元和领域事件用于隔离复杂业务 | 文档导入、叙事分析、场景编排应以用例和端口为边界，持久化和模型调用可替换 |
| [fastapi-best-practices](https://github.com/zhanymkanov/fastapi-best-practices) | 按业务模块组织代码，明确 API、服务、仓储和配置职责 | 不能只依赖技术目录；应按 `documents/narrative/adaptation/media` 组织垂直模块 |
| [bulletproof-react](https://github.com/alan2207/bulletproof-react) | 前端按 feature 归属页面、组件、hooks、API 和测试；共享目录只放稳定基础能力 | `apps/web/src/shared/api.ts` 不应继续成为所有页面的公共改动热点 |
| [Nest](https://github.com/nestjs/nest) | 模块显式声明 imports/exports/providers，边界由容器管理 | 为每个领域提供明确的公共接口，禁止跨领域读取内部实现 |

这些项目的共同点不是目录名称，而是三个约束：依赖方向向内、跨边界只通过契约、运行时对象在组合根创建。它们也都保留渐进迁移路径，适合本项目当前的原型阶段。

## 当前架构诊断

### 已有基础

- FastAPI、React 和共享类型已经在 monorepo 中分开。
- Pydantic 领域模型覆盖章节、角色、事件、场景、分析结果和媒体任务。
- 本地文档快照、章节缓存和生成媒体已经有独立持久化路径。
- 前端页面大致按功能拆分，后端服务也有可识别的业务主题。

### 必须修复的耦合

| 位置 | 问题 | 影响 |
| --- | --- | --- |
| `apps/api/app/api/routes.py` | 单文件导入十余个具体服务并负责大量错误映射 | 任意后端方向都容易修改同一文件；测试需要启动全部依赖 |
| `services/workspace_service.py`（改造前） | 直接导入全局文档仓储、内存仓储、解析函数和分析函数 | 无法替换数据库、解析器或分析器；单元测试必须碰本地存储 |
| `services/model_gateway.py` | 网关直接依赖 `model_provider_service` 全局单例 | 模型供应商配置、HTTP 调用和业务用例无法独立演进 |
| `core/persistence.py` | 删除缓存时运行时导入分析和角色抽取服务 | 基础设施层反向依赖业务层，容易产生隐式循环依赖 |
| `apps/web/src/shared/api.ts` | 一个 API 客户端承载所有领域请求和 DTO 映射 | 前端不同 AI 方向会争用同一大文件，契约变更影响面不可见 |
| `domain/models.py` | 单文件聚合所有领域模型，列表字段使用可变默认值 | 领域模型变更容易互相影响；需要按上下文拆分并统一契约生成 |

## 目标架构

```text
apps/api/app/
  api/                         # HTTP 适配器：路由、请求/响应 DTO、异常映射
  application/                 # 用例、端口、事务边界、任务编排
  contexts/
    documents/                 # 导入、分章、快照
    narrative/                 # 章节分析、角色、事件、关系、时间线
    adaptation/                # 场景、分镜、剧本草稿
    media/                     # 图片和视频任务
    settings/                   # 模型供应商和本地配置
  domain/                      # 稳定领域对象和跨上下文只读契约
  infrastructure/              # 文件仓储、模型 HTTP 客户端、媒体存储
  bootstrap/                   # 唯一组合根，创建运行时依赖

apps/web/src/
  app/                         # 路由、壳和全局生命周期
  features/
    documents/                 # 页面、hooks、api、mapper、测试
    narrative/
    adaptation/
    media/
    settings/
  shared/                      # HTTP 基础客户端、设计系统、稳定通用类型
```

依赖方向固定为：`api -> application -> domain`，`infrastructure -> application/domain`。`domain` 不得导入 FastAPI、React、httpx、文件系统配置或具体模型 SDK。`bootstrap` 是唯一允许创建全局运行时对象的位置。

跨领域调用规则：

1. 通过 `application` 端口或领域事件调用，不读取另一个上下文的仓储和缓存目录。
2. DTO 在 API 边界转换为用例输入，领域对象不直接暴露给前端。
3. 长任务统一返回任务 ID 和状态，不在路由里编排模型调用。
4. 共享包只放稳定契约和无业务副作用的工具；某个 feature 的类型优先留在 feature 内。

## 本次已实现

- 新增 `app/application/ports.py`，定义文档仓储、工作区仓储、文档解析器和叙事分析器的最小接口。
- 新增 `app/application/container.py`，集中装配默认文件仓储、内存工作区、解析器、分析器和缓存清理器。
- `WorkspaceService` 改为构造函数注入依赖，不再导入全局仓储、解析函数和分析函数。
- 工作流服务不再依赖 FastAPI `UploadFile`，只接收 `filename + bytes`；HTTP 路由负责读取上传内容。
- 新增 `apps/api/tests/test_workspace_service.py`，用假的仓储、解析器和分析器验证导入与分析流程可独立运行。

这是兼容性切片，不改变现有 API 路径、响应字段、本地快照格式或前端行为。

## 分阶段迁移

### 阶段一：边界固化（当前）

- 文档导入/叙事分析使用端口和组合根。
- 增加依赖方向检查与工作流单元测试。
- 保留旧服务路径作为兼容入口，避免一次性移动文件造成大范围冲突。

### 阶段二：后端领域垂直拆分

- 将 `routes.py` 拆为 `documents_router`、`narrative_router`、`adaptation_router`、`media_router`、`settings_router`。
- 将 `chapter_analysis_service.py` 拆为分析用例、提示词策略、缓存仓储和模型端口。
- 将 `model_gateway.py` 改为 `TextGenerationPort` 适配器，供应商选择由 settings 上下文提供配置，不再反向导入业务服务。
- 把缓存删除逻辑移动到 `infrastructure/cache`，由仓储或清理端口显式调用，消除运行时反向导入。

### 阶段三：前端 feature 隔离

- 把 `shared/api.ts` 按领域拆成 `features/*/api.ts` 和领域 mapper。
- `currentNovel` 只保留当前项目选择和订阅机制，分析结果由 narrative feature 管理。
- 页面之间通过路由参数、稳定 DTO 或领域事件通信，不直接读取另一个 feature 的内部状态。

### 阶段四：契约与持久化演进

- 从 Pydantic 模型生成 OpenAPI/TypeScript 契约，减少手工 snake_case/camelCase 映射。
- 用 SQLite/PostgreSQL 仓储替换文件快照时，只新增 infrastructure 适配器，不修改用例。
- 长任务迁移到可恢复任务队列；API 保留任务状态契约。

## 多 AI 并行开发规则

建议按以下责任域分配任务，每个 AI 只修改自己的上下文和测试：

| 责任域 | 允许修改 | 依赖入口 |
| --- | --- | --- |
| 文档导入 | `contexts/documents`、文档路由、导入契约 | `DocumentParserPort`、`DocumentRepositoryPort` |
| 叙事分析 | `contexts/narrative`、分析提示词、章节缓存 | `TextGenerationPort`、`AnalysisRepositoryPort` |
| 改编制作 | `contexts/adaptation`、场景/剧本/分镜 | 只读 `NarrativeQueryPort` |
| 媒体生成 | `contexts/media`、Seedream/Seedance 适配器 | `MediaStoragePort`、`TaskPort` |
| 前端体验 | 对应 `features/*` | 只依赖公开 API 类型 |

跨域变更必须先修改契约，再由各责任域分别实现；禁止为了复用而导入另一个上下文的内部模块。每个 PR 只做一个责任域的一件事，先补契约和测试，再替换实现。

## 验收标准

- `api`、`application`、`domain` 可在没有 FastAPI 请求对象和真实模型 Key 的情况下运行单元测试。
- 任何业务模块都不需要导入另一个模块的全局单例。
- 路由文件只负责参数校验、调用用例和错误映射。
- 新增日志与注释遵守中文规范，不记录完整 API Key 或小说正文。
- 前端 feature 可独立构建和测试；共享文件不是跨领域业务代码的默认落点。
