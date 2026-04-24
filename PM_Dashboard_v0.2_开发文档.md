# PM Dashboard v0.2 开发文档

## 1. 文档目的

基于 v0.1 的实际使用体验和 PM 管理视角的审视，明确 v0.2 的改进方向和实施方案。

v0.1 已经具备良好的"感知"能力（风险检测、工作量可视化、多维度筛选），但"操控"能力不足——PM 看得到问题，缺组织手段去解决。

**v0.2 的核心目标**：从"事项记录工具"升级为"PM 操作台"。

---

## 2. v0.1 存在的问题

按对 30-50 人项目管理的迫切程度排序：

| 优先级 | 问题 | 影响 |
|--------|------|------|
| **P0** | 事项扁平，无项目/模块归属 | 无法回答"XX 项目进展如何"，无法按项目做资源决策 |
| **P0** | 首页是被动图表 | PM 打开看到统计，不是"今天要我做什么" |
| **P1** | 只能逐条编辑 | 30-50 人意味着数百事项，逐个编辑不现实 |
| **P1** | 没有依赖关系 | blocked 只是个标签，不能追踪阻塞链 |
| **P1** | 版本字段存在但无汇总视图 | target_version 有字段无视图，等于没有 |
| **P2** | 风险只检测不追踪 | 检测到了不等于处理了，无闭环 |
| **P2** | 没有实际工作量追踪 | 只有估算，无法对比计划 vs 实际 |
| **P2** | 无变更历史 | 出了问题无法回溯 |
| **P2** | 7 个页面分散注意力 | PM 日常高频场景只有两三个 |

---

## 3. v0.2 核心结论

### 3.1 设计原则

1. **优先加字段，不加表**——能用文本字段解决的，不搞外键关联
2. **优先改现有页面，不新建页面**——减少认知负担
3. **先让 PM 能动手操作，再考虑自动化**——操控 > 感知
4. **每个阶段独立可用**——做完一个阶段就能用

### 3.2 页面精简方案

从 7 页精简为 4 页：

| 现有页面 | v0.2 归属 |
|---------|----------|
| 仪表盘 Dashboard | → 重写为 **工作台**（首页） |
| 风险看板 RiskBoard | → 合并到工作台的"风险"标签页 |
| 事项列表 TaskList | → 保留，增加"透视"标签页 |
| 事项透视 TaskInsight | → 合并为事项管理的"透视"标签页 |
| 人员透视 PersonView | → 保留 |
| 来源管理 SourceManager | → 保留 |
| 时间透视 Timeline | → 合并为事项管理的子视图 |

最终导航：**工作台 / 事项管理 / 人员透视 / 数据来源**

---

## 4. 数据模型变更

### 4.1 Task 新增字段

| 字段名 | 类型 | 说明 |
|--------|------|------|
| `project` | TEXT | 项目归属。自由文本，如"统一待办中心"、"客户A权限升级" |
| `workload_actual` | REAL | 实际投入工作量（人天）。与 `workload_estimate` 对比 |
| `blocked_by` | TEXT | 前置依赖。逗号分隔的 task ID，如 `"uuid1,uuid2"` |
| `risk_status` | TEXT | 风险状态。枚举：`open` / `acknowledged` / `resolved`，默认 `open` |
| `risk_ack_note` | TEXT | 风险确认备注。PM 确认风险时填写的说明 |

### 4.2 新增表：audit_logs

| 字段名 | 类型 | 说明 |
|--------|------|------|
| `id` | TEXT PK | UUID |
| `entity_type` | TEXT | 实体类型，如 `task`、`person` |
| `entity_id` | TEXT | 实体 ID |
| `action` | TEXT | 操作类型：`create` / `update` / `delete` |
| `changes` | TEXT | 变更内容 JSON，如 `{"status": ["pending", "in_progress"]}` |
| `operator` | TEXT | 操作者，默认 `system` |
| `created_at` | TEXT | 操作时间 |

---

## 5. 开发阶段

---

### Phase 1：项目归属 + 实际工作量

**目标**：让事项不再是一锅粥，PM 能按项目看进展。

#### 数据库（Migration v5）

```sql
ALTER TABLE tasks ADD COLUMN project TEXT;
ALTER TABLE tasks ADD COLUMN workload_actual REAL;
CREATE INDEX idx_tasks_project ON tasks(project);
```

#### 后端改动

**models.py**：
- `TaskBase` 增加 `project: Optional[str] = None`，`workload_actual: Optional[float] = None`
- `TaskUpdate` 同步增加

**task_service.py**：
- `list_tasks()` 增加 `project` 筛选参数
- `create_task()` / `update_task()` 支持 `project`、`workload_actual`

**dashboard_service.py**：
- 新增 `get_project_summary()` 函数，按项目汇总：total / in_progress / completed / overdue / blocked / workload_total / workload_done

**routers/dashboard.py**：
- 新增 `GET /dashboard/project-summary`

**routers/tasks.py**：
- `list_tasks` 增加 `project` query 参数

**imports.py**：
- `MAPPABLE_FIELDS` 增加 `project`（"项目"）和 `workload_actual`（"实际工作量"）

#### 前端改动

**types/index.ts**：
- `Task` 增加 `project: string | null`，`workload_actual: number | null`
- 新增 `ProjectSummary` 接口

**api/index.ts**：
- 新增 `fetchProjectSummary()`

**TaskList/index.tsx**：
- 新增"项目"列、筛选、分组选项
- 编辑表单增加"项目"输入框、"实际工作量"输入框

**TaskInsight/index.tsx**：
- 维度分布行增加"项目分布"

#### 验收标准
- [ ] migration 执行无报错，旧数据兼容
- [ ] 事项列表可按项目筛选、分组
- [ ] 可录入项目名称和实际工作量
- [ ] `GET /dashboard/project-summary` 返回正确的项目汇总
- [ ] 导入 CSV 支持"项目"列映射

---

### Phase 2：PM 工作台

**目标**：PM 打开首页，立刻知道今天要做什么。

#### 后端改动

**dashboard_service.py**：
- 新增 `get_action_items()` 函数，返回：
  - `overdue[]`：逾期事项（最多 15 条）
  - `blocked[]`：阻塞事项
  - `needs_pm[]`：需 PM 介入事项
  - `no_next_step[]`：无下一步事项
  - `stale[]`：停滞事项（3天无更新）
  - `project_alerts[]`：项目级预警（按项目汇总逾期/阻塞/需介入数量）

**routers/dashboard.py**：
- 新增 `GET /dashboard/action-items`

#### 前端改动

**types/index.ts**：
- 新增 `ActionItems` 接口

**api/index.ts**：
- 新增 `fetchActionItems()`

**Dashboard.tsx**（重写）：

页面布局：

```
┌─────────────────────────────────────────────┐
│  [逾期: 5]  [阻塞: 3]  [需PM: 2]  [预警项目: 4]  │  ← 统计卡片
├─────────────────────────────────────────────┤
│ [统一待办: 2逾期 1阻塞] [客户升级: 1阻塞] [技术债: 2需PM] │  ← 项目预警条
├─────────────────────────────────────────────┤
│ [逾期事项] [阻塞事项] [需PM介入] [无下一步] [停滞]    │  ← 行动标签页
│ ┌─────────────────────────────────────────┐ │
│ │ 标题 | 责任人 | 交付日期 | 逾期天数 | 项目   │ │  ← 事项表格
│ │ ─────────────────────────────────────── │ │
│ │ xxx  | 张三   | 4/20    | 5天     | 统一待办│ │
│ └─────────────────────────────────────────┘ │
└─────────────────────────────────────────────┘
```

- 点击项目预警条 → 跳转 `/tasks?project=统一待办`
- 点击事项行 → 跳转 `/tasks?edit=taskId`（TaskList 自动打开编辑弹窗）

#### 验收标准
- [ ] 首页显示真实的待办事项，不是空图表
- [ ] 项目预警条正确按项目汇总
- [ ] 各标签页数据与实际事项状态一致
- [ ] 点击跳转正确

---

### Phase 3：批量操作

**目标**：选中多个事项，一次性修改状态/项目/版本/优先级。

#### 后端改动

**routers/tasks.py**：
- 新增 `POST /tasks/batch-update`
- 接收 `{ task_ids: string[], updates: Partial<Task> }`
- 遍历调用 `update_task()`，返回成功数量

#### 前端改动

**api/index.ts**：
- 新增 `batchUpdateTasks(taskIds, updates)`

**TaskList/index.tsx**：
- Table 增加 `rowSelection` 多选
- 选中后顶部出现批量操作栏：
  - "批量修改状态" / "批量修改项目" / "批量修改版本" / "批量修改优先级" / "取消选择"
  - 每个按钮点击后弹出小弹窗，选择/输入新值，确认后调用 batch API

#### 验收标准
- [ ] 可多选事项
- [ ] 批量修改状态/项目/版本/优先级生效
- [ ] 批量操作后列表自动刷新

---

### Phase 4：页面精简

**目标**：7 页变 4 页，PM 不用在页面间跳来跳去。

#### 改动

**App.tsx**：
- 路由从 7 条精简为 4 条 + 1 条子路由
- 旧路由 301 重定向到新路由

**Layout/index.tsx**：
- 导航菜单从 7 项变为 4 项：工作台、事项管理、人员透视、数据来源

**TaskList/index.tsx**（事项管理页）：
- 顶部增加 `Tabs` 组件：
  - "列表"：当前 TaskList 内容
  - "透视"：当前 TaskInsight 内容（作为组件引入）
  - "时间线"：当前 Timeline 内容（作为组件引入）

**Dashboard.tsx**（工作台）：
- 风险相关内容作为"风险"标签页整合进来（原 RiskBoard 的功能）

#### 最终导航结构

```
工作台 (/)
  ├── 待办事项（默认视图）
  └── 风险看板（标签页）

事项管理 (/tasks)
  ├── 列表（默认视图）
  ├── 透视（标签页）
  └── 时间线（标签页）

人员透视 (/persons)

数据来源 (/sources)
```

#### 验收标准
- [ ] 导航只有 4 项
- [ ] 原有功能全部保留，只是位置变化
- [ ] 旧 URL 自动重定向
- [ ] 事项管理的三个标签页切换流畅

---

### Phase 5：事项依赖

**目标**：能标记"我被谁阻塞了"，追踪依赖链。

#### 数据库（Migration v6）

```sql
ALTER TABLE tasks ADD COLUMN blocked_by TEXT;
```

#### 后端改动

**models.py**：`TaskBase` / `TaskUpdate` 增加 `blocked_by: Optional[str] = None`

**task_service.py**：
- `create_task()` / `update_task()` 支持 `blocked_by`
- 新增 `get_dependency_chain(task_id)` 递归解析依赖链

**routers/tasks.py**：
- 新增 `GET /tasks/{task_id}/dependencies`

#### 前端改动

**types/index.ts**：`Task` 增加 `blocked_by: string | null`

**TaskList/index.tsx**：
- 表格中 `blocked_by` 有值时，显示一个小标签，hover 显示被哪些事项阻塞
- 编辑表单增加"前置依赖"多选框（列出其他事项供选择）

#### 验收标准
- [ ] 可为事项设置前置依赖
- [ ] 表格中显示依赖指示器
- [ ] 依赖链 API 返回正确的递归结果

---

### Phase 6：风险闭环 + 变更审计

**目标**：风险可确认、可追踪；事项变更可回溯。

#### 数据库（Migration v7）

```sql
ALTER TABLE tasks ADD COLUMN risk_status TEXT NOT NULL DEFAULT 'open'
  CHECK(risk_status IN ('open','acknowledged','resolved'));
ALTER TABLE tasks ADD COLUMN risk_ack_note TEXT;

CREATE TABLE audit_logs (
    id TEXT PRIMARY KEY,
    entity_type TEXT NOT NULL,
    entity_id TEXT NOT NULL,
    action TEXT NOT NULL,
    changes TEXT NOT NULL DEFAULT '{}',
    operator TEXT NOT NULL DEFAULT 'system',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX idx_audit_logs_entity ON audit_logs(entity_type, entity_id);
CREATE INDEX idx_audit_logs_created ON audit_logs(created_at);
```

#### 后端改动

**models.py**：`TaskBase` 增加 `risk_status` / `risk_ack_note`

**task_service.py**：
- `update_task()` 中增加审计日志记录
- 新增 `_log_audit()` 辅助函数
- 新增 `get_task_audit_log(task_id)`

**routers/tasks.py**：
- 新增 `GET /tasks/{task_id}/audit-log`

**dashboard_service.py**：
- `get_risks()` 返回中包含 `risk_status`，前端可区分已确认/未确认

#### 前端改动

**Dashboard.tsx**（工作台的风险标签页）：
- 每条风险增加"确认"按钮，点击弹窗输入备注
- 筛选：全部 / 待处理 / 已确认 / 已解决
- 已确认风险显示绿色标记和备注内容

**TaskList/index.tsx**：
- 操作列增加"历史"按钮，点击弹窗显示变更记录

#### 验收标准
- [ ] 修改事项后 audit_logs 有记录
- [ ] 风险可确认、可筛选
- [ ] 变更历史弹窗显示正确的时间线

---

## 6. 实施顺序与建议

```
Phase 1（项目归属）  →  Phase 2（工作台）  →  Phase 3（批量操作）
       ↓
Phase 4（页面精简）  →  Phase 5（依赖关系）  →  Phase 6（风险闭环+审计）
```

Phase 4 放在 Phase 3 之后，因为页面合并会影响后续功能的放置位置。

---

## 7. 涉及的关键文件

### 后端
- `server/app/database.py` — 所有 Migration
- `server/app/models.py` — 数据模型
- `server/app/services/task_service.py` — 事项业务逻辑
- `server/app/services/dashboard_service.py` — 汇总和行动台逻辑
- `server/app/routers/tasks.py` — 事项 API
- `server/app/routers/dashboard.py` — 仪表盘 API
- `server/app/routers/imports.py` — 导入映射

### 前端
- `client/src/types/index.ts` — 类型定义
- `client/src/api/index.ts` — API 调用
- `client/src/App.tsx` — 路由
- `client/src/components/Layout/index.tsx` — 导航菜单
- `client/src/pages/Dashboard.tsx` — 重写为工作台
- `client/src/pages/TaskList/index.tsx` — 增加项目列/批量操作/标签页
- `client/src/pages/TaskInsight/index.tsx` — 合并为子组件
- `client/src/pages/Timeline.tsx` — 合并为子组件
- `client/src/pages/RiskBoard.tsx` — 合并为子组件

---

## 8. 暂不做

以下内容在 v0.2 中明确不做，避免范围蔓延：

- 复杂甘特图拖拽排期
- 自动关键路径计算
- 多人投入工时精确分摊
- 团队级别复杂容量规划
- 用户认证与权限系统
- 项目表独立 CRUD（用文本字段代替）
- 依赖环检测（后续按需加）
