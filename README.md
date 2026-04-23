# PM Dashboard - 项目管理透视看板

一个面向项目经理的轻量级 Web 看板，解决项目管理中 **人员透视不清、困难不可量化、事项分散混乱** 三大痛点。

## 功能概览

| 页面 | 功能 |
|------|------|
| 仪表盘 | 统计卡片、分类/状态分布、风险提示 |
| 事项列表 | CRUD、筛选、分组（按状态/分类/责任人/优先级/来源）、导出 CSV |
| 人员透视 | 负载进度条、阻塞/高优/停滞/需PM介入计数、风险标识、事项展开 |
| 来源管理 | CSV/Excel 导入（上传 → 列映射 → 预览 → 确认）、导入日志 |
| 风险看板 | 逾期、停滞、阻塞、无责任人、困难不明确、无下一步动作、需PM介入 |

## 技术栈

- **前端**: React 18 + TypeScript + Ant Design + Vite
- **后端**: Python FastAPI + SQLite（内置 sqlite3，零编译）
- **包管理**: pnpm (前端) + uv (后端)

## 快速开始

### 环境要求

- Python >= 3.12
- Node.js >= 18
- pnpm (`npm install -g pnpm`)
- uv (`pip install uv`)

### 安装 & 启动

```bash
# 安装依赖
pnpm install
cd server && uv sync && cd ..

# 启动（同时启动前后端）
pnpm dev
```

- 前端：http://localhost:5173
- 后端 API 文档：http://localhost:3001/docs

### 单独启动

```bash
pnpm dev:server   # 后端 http://localhost:3001
pnpm dev:client   # 前端 http://localhost:5173
```

## 数据导入

1. 在「来源管理」页面添加数据来源（CSV 或 Excel）
2. 点击「导入数据」→ 上传文件 → 配置列映射 → 预览 → 确认导入
3. 支持自动匹配列名（如"标题"自动映射到 title 字段）

## 项目结构

```
PM_CODE/
├── client/              # React 前端
│   └── src/
│       ├── pages/       # 5 个页面
│       ├── api/         # API 调用层
│       └── components/  # 通用组件
├── server/              # Python 后端
│   └── app/
│       ├── routers/     # API 路由
│       ├── services/    # 业务逻辑
│       ├── adapters/    # 数据源适配器（桥接层）
│       ├── config/      # 风险规则配置
│       └── database.py  # SQLite + Migration
├── 开发文档.md           # 详细开发文档
└── DEPLOY.md            # 部署指南
```

## 可扩展性设计

系统采用分层架构，新增需求只需"加文件 + 注册"，不需改已有代码：

- **新增数据源**：新建适配器文件 + `registerAdapter()`
- **新增风险规则**：在 `risk_rules.py` 加一条配置
- **新增页面**：新建页面文件夹 + 路由加一行
- **自定义字段**：往 `ext_data` JSON 里读写，无需 ALTER TABLE

详见 [开发文档.md](开发文档.md) 第 7 章。

## License

Private
