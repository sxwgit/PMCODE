# PM Dashboard - 启动指南

## 环境要求

- **Python** >= 3.12
- **Node.js** >= 18
- **pnpm** (npm install -g pnpm)
- **uv** (Python 包管理, pip install uv 或 https://docs.astral.sh/uv/)

## 快速启动

### 1. 安装依赖

```bash
# 前端依赖
pnpm install

# 后端依赖
cd server
uv sync
cd ..
```

### 2. 启动开发环境

```bash
# 方式一：同时启动前后端
pnpm dev

# 方式二：分别启动（两个终端）
pnpm dev:server    # 后端 http://localhost:3001
pnpm dev:client    # 前端 http://localhost:5173
```

### 3. 访问

- 前端界面：http://localhost:5173
- 后端 API 文档：http://localhost:3001/docs （FastAPI 自动生成）
- 后端 API：http://localhost:3001/api/v1

## 功能清单

| 页面 | 功能 | 状态 |
|------|------|------|
| 仪表盘 | 统计卡片、分类/状态分布、风险提示 | Done |
| 事项列表 | CRUD、筛选、分组、导出 | Done |
| 人员透视 | 人员卡片、负载进度条、风险标识、事项展开 | Done |
| 来源管理 | 添加来源、CSV/Excel 导入、列映射、预览、日志 | Done |
| 风险看板 | 按严重级别分类展示风险 | Done |

## 数据导入流程

1. 在"来源管理"页面添加一个数据来源（选 CSV 或 Excel）
2. 点击该来源的"导入数据"按钮
3. 上传文件 → 自动解析列名 → 配置字段映射（支持自动匹配）→ 预览 → 确认导入
4. 查看导入日志了解导入详情

## 跨平台同步

项目代码通过 Git + GitHub 同步：

```bash
git init
git add .
git commit -m "init"
git remote add origin <your-repo-url>
git push -u origin main
```

在另一台机器上 `git clone` 后，重新 `pnpm install` 和 `cd server && uv sync` 即可运行。

注意：`data/` 目录在 `.gitignore` 中，数据库文件不会提交到 Git。
