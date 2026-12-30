# LM Engine

自托管、面向 [LF Edge eKuiper](https://ekuiper.org/) 的可视化管理平台。LM Engine 负责控制面：管理节点与资源、可视化编排流处理流程、部署规则并观察运行状态；实际的数据接入、窗口、聚合、连接和输出由 eKuiper 执行。


## 核心能力

### Flow Studio 可视化编排

- 画布式编辑，一个 Flow 最终编译成一条 eKuiper graph rule。
- 数据源：Memory Source、MQTT Source、已有 Stream、已有 Table。
- 转换节点：Filter、Pick、Function。
- 流处理节点：Window、Aggregate、Group By、Sort、Switch、Join。
- 输出节点：Log、Memory、MQTT、REST。
- 草稿自动保存；语义状态与画布布局分开哈希，移动节点不会触发重新部署。
- 分阶段校验、确定性编译、编译结果查看、部署前检查。
- 版本历史、版本 diff、恢复历史版本、按历史版本部署。
- 运行状态与节点指标；列表页和编辑器内均可暂停/恢复规则。
- 日志输出节点支持点击查看实时记录（基于 eKuiper trace，不读取日志文件原文）。

### 资源与规则管理

- 流、表、规则、服务、Schema、插件、连接等资源管理。
- 保留 SQL 规则设计器（`/rules`），支持规则创建、调试和运行指标查看。
- 多 eKuiper 节点注册、探测与能力档案管理。
- 数据导入/导出、API 文档、系统状态页面。

### 运维与安全

- 本地账户体系：首次启动创建 Owner、会话管理、修改密码、用户管理、审计事件。
- 同源写保护；密钥只在服务端使用；受管节点地址由服务端校验。
- 可选只读 AI 助手，使用 OpenAI 兼容接口，默认关闭。
- 界面支持简体中文与英文，`npm run check:i18n` 检查词典完整性。
- 浅色/深色主题、命令面板、键盘操作。

## 技术栈

| 层级 | 技术 |
| --- | --- |
| 框架 | Next.js 16（App Router）+ React 19 |
| 语言 | TypeScript 5 |
| UI | Tailwind CSS、Radix UI、shadcn/ui、Lucide |
| 画布 | `@xyflow/react`（React Flow） |
| 数据请求 | TanStack Query、TanStack Table |
| 状态 | Zustand |
| 数据库 | PostgreSQL 17 |
| 测试 | Jest（JSDOM）、Playwright |
| 运行时 | Node.js >= 22.20.0、npm 10.9.3 |

## 快速开始

### Docker Compose（推荐）

```bash
cp .env.example .env
# 至少确认 POSTGRES_PASSWORD 和 MANAGER_ORIGIN
docker compose up -d --build
```

打开 `http://localhost:3000`，首次访问时创建 Owner 账户。

Compose 默认启动三个服务：

- `manager`：LM Engine 本体，端口 `3000`。
- `database`：PostgreSQL 17，数据保存在 `database_data` 卷。
- `ekuiper`：eKuiper 2.4.2-slim，供 Manager 本地联调。

如果要接入已有的 eKuiper，在“节点”页面注册其管理 REST 地址即可，不要求使用 Compose 自带的实例。

### 本地开发

要求：Node.js >= 22.20.0、npm 10.9.3、Docker。

```bash
npm ci
./scripts/dev-local.sh start
```

脚本会：

- 启动 Docker 中的 PostgreSQL 和 eKuiper；
- 把 PostgreSQL 映射到宿主机 `127.0.0.1:5433`；
- 在 `http://localhost:7010` 启动 Next.js 开发服务器。

常用命令：

```bash
./scripts/dev-local.sh status
./scripts/dev-local.sh stop
```

也可以手动启动依赖后运行：

```bash
docker compose -f compose.yaml -f compose.dev-ports.yaml up -d database ekuiper
npm run db:migrate
npm run dev
```

## 配置

配置来自环境变量。Docker Compose 会读取 `.env`；本地开发请参考 `.env.example`。

| 变量 | 说明 | 默认/必填 |
| --- | --- | --- |
| `DATABASE_URL` | 外部 PostgreSQL 连接串，设置后优先于 `PG*` | 可选 |
| `PGHOST` / `PGPORT` / `PGDATABASE` / `PGUSER` / `PGPASSWORD` | PostgreSQL 连接参数 | 按部署环境设置 |
| `MANAGER_SECRET_KEY` | 服务端密钥，用于加密存储敏感配置 | 本地开发必填；Compose 下留空会自动生成并持久化 |
| `MANAGER_ORIGIN` | 浏览器访问源，含协议和端口 | `http://localhost:3000` |
| `MANAGER_ALLOWED_ORIGINS` | 额外允许的浏览器访问源，逗号分隔（例如局域网 IP 访问） | 可选 |
| `SESSION_TTL_HOURS` | 登录会话有效期（小时） | `12` |
| `DATABASE_POOL_SIZE` | 数据库连接池大小 | `10` |
| `EKUIPER_API_TIMEOUT` | 访问 eKuiper REST API 的超时（毫秒） | `30000` |
| `AI_ASSISTANT_ENABLED` | 是否启用只读 AI 助手 | `false` |
| `AI_API_URL` / `AI_API_KEY` / `AI_MODEL` | OpenAI 兼容接口配置 | 仅在启用助手时需要 |
| `AI_TIMEOUT_MS` / `AI_AGENT_TIMEOUT_MS` | 模型与代理超时 | `30000` / `90000` |
| `AI_MAX_TOKENS` | 单次模型输出上限 | `1200` |
| `AI_MAX_TOOL_ROUNDS` / `AI_MAX_TOOL_CALLS` | 工具调用轮数与次数上限 | `6` / `16` |

生产环境请使用足够随机的 `MANAGER_SECRET_KEY` 和 `POSTGRES_PASSWORD`，并通过 HTTPS 反向代理暴露管理界面。

## 使用 Flow Studio

1. 在“节点”页面注册 eKuiper 管理节点，并确认探测状态正常。
2. 进入 `/flows` 新建流程，选择目标节点。
3. 从左侧节点面板拖入节点、连线并在右侧检查器配置属性；草稿会自动保存。
4. 使用校验/编译查看诊断和最终规则定义。
5. 点击“部署”将当前草稿编译并下发到 eKuiper。
6. 在运行面板或流程列表暂停/恢复规则；点击日志输出节点上的日志图标查看实时记录。

### 编排约束

- 只有 source 可以直接分叉；普通算子保持一个输入、一个输出。
- 只有 window 可以汇聚多路输入；Join 的两条流必须经过同一个共享 window。
- Switch 按条件顺序匹配，命中第一个即停止；当前版本只支持 `branch-1` / `branch-2`，`default` 端口暂不可部署。
- Function 节点只接受单个函数调用，算术表达式请放在 Pick 或过滤条件中。
- Memory Source 是 eKuiper 进程内的临时 topic，不是可查询的 Stream 资源，也不会持久化或回放。
- 日志输出节点的“实时输出”通过 trace 采样到达 sink 的记录，不是日志文件原文；首次开启可能需要重启规则一次以启用 trace。

## 项目结构

```text
src/
  app/                 Next.js 页面与 API 路由
  components/
    flow-studio/       Flow Studio 画布、面板、节点与对话框
    ui/                shadcn/Radix 基础组件
    layout/            应用框架、导航与主题
  lib/
    flows/             流程模型、校验、编译、部署、持久化
    ekuiper/           eKuiper 客户端与协议处理
    auth/              会话、密码与权限
    i18n/              国际化运行时
  locales/             zh-CN / en-US 词典
database/              PostgreSQL 迁移
docs/                  架构、Flow Studio、引擎兼容性、路线图与示例请求
scripts/               开发、迁移与检查脚本
e2e/                   Playwright 端到端测试
```

## 测试与检查

```bash
npm run type-check      # TypeScript 类型检查
npm run lint            # ESLint
npm test                # Jest 单元/组件测试
npm run check:i18n      # 国际化词典与静态调用点检查
npm run test:e2e        # Playwright 端到端测试（需要运行中的应用）
```

## 已知限制

- Flow Studio 仍按 beta 范围维护：规则试运行（rule test）在当前目标能力档案下不可用，测试面板会显示受限说明。
- 对 reKuiper 仅提供部分兼容支持，核心场景仍以 eKuiper 2.4.x 为准。
- Flow 扩展只支持本地 `extensions/` 目录加载，不支持远程安装或执行任意代码。
- 实时输出依赖 eKuiper trace，适合联调排查，不等同于生产日志采集。
- 当前 `switch` 的 `cases` 按逗号切分，条件里带逗号的函数调用不在 v1 支持范围内。

## 安全

- 不要把 `.env`、数据库密码、密钥或节点凭据提交到仓库。
- 管理端口应只暴露在可信网络，生产环境建议放在 HTTPS 反向代理之后。
- 漏洞报告与安全说明见 [SECURITY.md](SECURITY.md)。
