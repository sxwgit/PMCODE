"""Seed rich mock data for local demo and manual QA."""

from __future__ import annotations

import json
import sqlite3
import uuid
from dataclasses import dataclass
from datetime import date, datetime, timedelta
from pathlib import Path


BASE_DIR = Path(__file__).resolve().parents[1]
DB_PATH = BASE_DIR / "data" / "pm.db"
NOW = datetime.now().replace(microsecond=0)
TODAY = date.today()


def new_id() -> str:
    return str(uuid.uuid4())


def dt(days: int, hours: int = 9) -> str:
    return (NOW + timedelta(days=days, hours=hours - NOW.hour)).isoformat(timespec="seconds")


def d(days: int) -> str:
    return (TODAY + timedelta(days=days)).isoformat()


@dataclass
class PersonSeed:
    key: str
    name: str
    role: str
    resource_team: str
    capacity: float
    status: str
    ext_data: dict


@dataclass
class SourceSeed:
    key: str
    name: str
    type: str
    config: dict
    created_at: str


PERSONS = [
    PersonSeed("lin_qiao", "林乔", "PM / 交付负责人", "平台交付组", 5, "busy", {"location": "上海"}),
    PersonSeed("chen_yu", "陈聿", "前端负责人", "Web 前端组", 5, "busy", {"location": "杭州"}),
    PersonSeed("zhou_mu", "周沐", "后端负责人", "平台后端组", 5, "busy", {"location": "北京"}),
    PersonSeed("sun_ning", "孙宁", "测试负责人", "质量保障组", 5, "busy", {"location": "上海"}),
    PersonSeed("gu_xi", "顾溪", "SRE / 运维", "基础设施组", 5, "available", {"location": "深圳"}),
    PersonSeed("yao_lan", "姚岚", "数据工程师", "数据平台组", 5, "busy", {"location": "上海"}),
    PersonSeed("feng_wei", "冯玮", "客户端工程师", "移动端组", 5, "available", {"location": "广州"}),
    PersonSeed("he_yi", "何祎", "设计师", "设计体验组", 5, "away", {"location": "上海"}),
    PersonSeed("tang_mo", "唐墨", "算法工程师", "智能推荐组", 5, "available", {"location": "北京"}),
    PersonSeed("wu_yue", "吴越", "新同学 / 待分配", "平台后端组", 5, "available", {"location": "苏州"}),
]


SOURCES = [
    SourceSeed(
        "strategy",
        "Q2 战略项目池",
        "manual",
        {"owner": "PMO", "syncCycle": "weekly"},
        dt(-40, 10),
    ),
    SourceSeed(
        "customer_excel",
        "客户升级需求台账",
        "excel",
        {"sheetName": "需求列表", "fieldMapping": {"标题": "title", "负责人": "assignee_name"}},
        dt(-18, 11),
    ),
    SourceSeed(
        "ops_csv",
        "线上告警日报",
        "csv",
        {"delimiter": ",", "fieldMapping": {"告警标题": "title", "告警级别": "priority"}},
        dt(-12, 9),
    ),
    SourceSeed(
        "techdebt",
        "技术债治理清单",
        "excel",
        {"sheetName": "治理任务", "fieldMapping": {"任务": "title", "工作量": "workload_estimate"}},
        dt(-25, 15),
    ),
    SourceSeed(
        "support_csv",
        "客服升级单同步",
        "csv",
        {"delimiter": ",", "fieldMapping": {"工单号": "source_original_id", "问题描述": "description"}},
        dt(-8, 10),
    ),
]


TASKS = [
    {
        "title": "统一待办中心一期上线",
        "description": "整合需求、告警、工单，支持统一筛选和导出。",
        "source": "strategy",
        "source_original_id": "STR-2026-001",
        "category": "requirement",
        "workload_estimate": 12,
        "delivery_date": d(5),
        "actual_delivery_date": None,
        "progress": 78,
        "status": "in_progress",
        "priority": "critical",
        "difficulty": "hard",
        "difficulty_note": "前端表格和后端聚合查询都需要重构。",
        "next_step": "完成批量操作和权限校验联调",
        "needs_pm_help": "coordinate",
        "assignee": "chen_yu",
        "investment_ratio": 35,
        "tags": ["dashboard", "phase1", "cross-team"],
        "ext_data": {"epic": "统一待办", "milestone": "M1"},
        "created_at": dt(-21, 10),
        "updated_at": dt(-1, 18),
    },
    {
        "title": "组织架构同步延迟导致责任人缺失",
        "description": "夜间组织架构同步失败，导致部分事项 assignee 回填为空。",
        "source": "ops_csv",
        "source_original_id": "OPS-9211",
        "category": "alert",
        "workload_estimate": 3,
        "delivery_date": d(-1),
        "actual_delivery_date": None,
        "progress": 45,
        "status": "blocked",
        "priority": "critical",
        "difficulty": "medium",
        "difficulty_note": "依赖基础平台恢复 LDAP 网关。",
        "next_step": "等待基础平台提供错误日志并回放失败任务",
        "needs_pm_help": "decision",
        "assignee": "zhou_mu",
        "investment_ratio": 20,
        "tags": ["sync", "organization", "p0"],
        "ext_data": {"impactUsers": 124, "incidentLevel": "SEV-1"},
        "created_at": dt(-4, 9),
        "updated_at": dt(-2, 11),
    },
    {
        "title": "客户 A 权限模型升级",
        "description": "客户要求支持按项目组和业务域进行权限隔离。",
        "source": "customer_excel",
        "source_original_id": "CUS-1842",
        "category": "requirement",
        "workload_estimate": 8,
        "delivery_date": d(12),
        "actual_delivery_date": None,
        "progress": 62,
        "status": "in_progress",
        "priority": "high",
        "difficulty": "hard",
        "difficulty_note": "涉及历史数据补齐和角色矩阵设计。",
        "next_step": "输出角色矩阵评审版给客户确认",
        "needs_pm_help": "no",
        "assignee": "lin_qiao",
        "investment_ratio": 25,
        "tags": ["customer-a", "permission", "enterprise"],
        "ext_data": {"customerTier": "KA", "contractValue": "high"},
        "created_at": dt(-15, 14),
        "updated_at": dt(-1, 16),
    },
    {
        "title": "批量导入映射页支持自动识别更多别名",
        "description": "用户反馈 Excel 列名多样，现有自动映射命中率偏低。",
        "source": "strategy",
        "source_original_id": "STR-2026-006",
        "category": "requirement",
        "workload_estimate": 2,
        "delivery_date": d(3),
        "actual_delivery_date": None,
        "progress": 15,
        "status": "in_progress",
        "priority": "medium",
        "difficulty": "unknown",
        "difficulty_note": None,
        "next_step": None,
        "needs_pm_help": "no",
        "assignee": "chen_yu",
        "investment_ratio": 15,
        "tags": ["import", "ux"],
        "ext_data": {"feedbackCount": 7},
        "created_at": dt(-6, 11),
        "updated_at": dt(-5, 17),
    },
    {
        "title": "告警来源增加抑制窗口配置",
        "description": "夜间低价值重复告警较多，希望支持抑制规则。",
        "source": "ops_csv",
        "source_original_id": "OPS-8820",
        "category": "alert",
        "workload_estimate": 5,
        "delivery_date": d(6),
        "actual_delivery_date": None,
        "progress": 55,
        "status": "in_progress",
        "priority": "high",
        "difficulty": "medium",
        "difficulty_note": "需要和 SRE 一起定义窗口策略。",
        "next_step": "补齐抑制策略白名单样例",
        "needs_pm_help": "coordinate",
        "assignee": "gu_xi",
        "investment_ratio": 45,
        "tags": ["alert", "noise-reduction"],
        "ext_data": {"dailyAlerts": 320},
        "created_at": dt(-9, 10),
        "updated_at": dt(-1, 12),
    },
    {
        "title": "客户 B 导出 CSV 中文乱码",
        "description": "Windows Excel 打开导出文件后中文乱码。",
        "source": "support_csv",
        "source_original_id": "SUP-7712",
        "category": "bug",
        "workload_estimate": 1,
        "delivery_date": d(-6),
        "actual_delivery_date": d(-5),
        "progress": 100,
        "status": "completed",
        "priority": "high",
        "difficulty": "easy",
        "difficulty_note": "补充 UTF-8 BOM 输出。",
        "next_step": "回归验证 Office 365 打开兼容性",
        "needs_pm_help": "no",
        "assignee": "zhou_mu",
        "investment_ratio": 0,
        "tags": ["export", "encoding", "customer-b"],
        "ext_data": {"ticketSla": "4h"},
        "created_at": dt(-11, 14),
        "updated_at": dt(-5, 18),
    },
    {
        "title": "来源管理页批量删除能力",
        "description": "运营希望清理失效来源时支持批量操作。",
        "source": "strategy",
        "source_original_id": "STR-2026-010",
        "category": "requirement",
        "workload_estimate": 3,
        "delivery_date": d(14),
        "actual_delivery_date": None,
        "progress": 0,
        "status": "pending",
        "priority": "medium",
        "difficulty": "medium",
        "difficulty_note": "需要处理删除后关联事项提示。",
        "next_step": "补充交互稿并确定删除语义",
        "needs_pm_help": "resource",
        "assignee": "he_yi",
        "investment_ratio": 10,
        "tags": ["source-management", "batch-action"],
        "ext_data": {"requestedBy": "运营"},
        "created_at": dt(-3, 10),
        "updated_at": dt(-2, 14),
    },
    {
        "title": "风险看板支持按责任人过滤",
        "description": "项目例会上需要快速定位某个人名下风险。",
        "source": "strategy",
        "source_original_id": "STR-2026-011",
        "category": "requirement",
        "workload_estimate": 2,
        "delivery_date": d(10),
        "actual_delivery_date": None,
        "progress": 0,
        "status": "pending",
        "priority": "low",
        "difficulty": "easy",
        "difficulty_note": None,
        "next_step": "确认过滤入口放在 tabs 还是顶部工具栏",
        "needs_pm_help": "no",
        "assignee": "chen_yu",
        "investment_ratio": 0,
        "tags": ["risk-board", "filter"],
        "ext_data": {"meetingType": "weekly-review"},
        "created_at": dt(-2, 9),
        "updated_at": dt(-2, 9),
    },
    {
        "title": "任务详情评论流接入 IM 通知",
        "description": "评论后自动通知责任人和关注人。",
        "source": "customer_excel",
        "source_original_id": "CUS-1888",
        "category": "requirement",
        "workload_estimate": 6,
        "delivery_date": d(20),
        "actual_delivery_date": None,
        "progress": 30,
        "status": "in_progress",
        "priority": "medium",
        "difficulty": "hard",
        "difficulty_note": "依赖企业 IM 机器人审批。",
        "next_step": "接入测试机器人并打通 webhook 验签",
        "needs_pm_help": "coordinate",
        "assignee": "feng_wei",
        "investment_ratio": 30,
        "tags": ["notification", "im", "integration"],
        "ext_data": {"customerTier": "growth"},
        "created_at": dt(-7, 13),
        "updated_at": dt(-1, 11),
    },
    {
        "title": "历史事项搜索性能优化",
        "description": "全量搜索超过 10 万条后响应时间过长。",
        "source": "techdebt",
        "source_original_id": "TD-305",
        "category": "cleanup",
        "workload_estimate": 5,
        "delivery_date": d(-2),
        "actual_delivery_date": None,
        "progress": 40,
        "status": "in_progress",
        "priority": "high",
        "difficulty": "hard",
        "difficulty_note": "需要补索引并调整查询策略。",
        "next_step": "完成 explain analyze 对比并产出优化方案",
        "needs_pm_help": "resource",
        "assignee": "zhou_mu",
        "investment_ratio": 30,
        "tags": ["performance", "search", "sqlite"],
        "ext_data": {"baselineMs": 2800},
        "created_at": dt(-16, 10),
        "updated_at": dt(-4, 15),
    },
    {
        "title": "测试环境数据脱敏脚本补齐",
        "description": "导入真实客户 Excel 到测试环境前需要自动脱敏。",
        "source": "techdebt",
        "source_original_id": "TD-317",
        "category": "cleanup",
        "workload_estimate": 4,
        "delivery_date": d(1),
        "actual_delivery_date": None,
        "progress": 60,
        "status": "in_progress",
        "priority": "high",
        "difficulty": "medium",
        "difficulty_note": "需要法务确认脱敏字段范围。",
        "next_step": "提交脱敏字段白名单给法务确认",
        "needs_pm_help": "decision",
        "assignee": "yao_lan",
        "investment_ratio": 40,
        "tags": ["data-mask", "compliance"],
        "ext_data": {"sensitiveFields": 12},
        "created_at": dt(-13, 9),
        "updated_at": dt(-1, 17),
    },
    {
        "title": "任务分组视图增加泳道模式",
        "description": "部分 PM 希望按状态拖拽调整事项。",
        "source": "customer_excel",
        "source_original_id": "CUS-1903",
        "category": "requirement",
        "workload_estimate": 8,
        "delivery_date": d(30),
        "actual_delivery_date": None,
        "progress": 0,
        "status": "pending",
        "priority": "low",
        "difficulty": "hard",
        "difficulty_note": "需要较大 UI 改动。",
        "next_step": "整理竞品案例和 MVP 范围",
        "needs_pm_help": "no",
        "assignee": "chen_yu",
        "investment_ratio": 0,
        "tags": ["kanban", "drag-drop"],
        "ext_data": {"phase": "discovery"},
        "created_at": dt(-1, 10),
        "updated_at": dt(-1, 10),
    },
    {
        "title": "统一埋点规范缺失导致仪表盘口径不一致",
        "description": "前后端埋点字段命名不同，影响统计对齐。",
        "source": "ops_csv",
        "source_original_id": "OPS-9001",
        "category": "alert",
        "workload_estimate": 4,
        "delivery_date": d(4),
        "actual_delivery_date": None,
        "progress": 25,
        "status": "in_progress",
        "priority": "high",
        "difficulty": "medium",
        "difficulty_note": "需要产品、前端、后端统一埋点文档。",
        "next_step": "召开埋点对齐会并锁定事件 schema",
        "needs_pm_help": "coordinate",
        "assignee": "lin_qiao",
        "investment_ratio": 20,
        "tags": ["analytics", "dashboard", "schema"],
        "ext_data": {"affectedCards": 4},
        "created_at": dt(-8, 9),
        "updated_at": dt(-1, 10),
    },
    {
        "title": "P1 线上问题复盘模板沉淀",
        "description": "近期连续两次故障，需统一复盘输出模版。",
        "source": "strategy",
        "source_original_id": "STR-2026-013",
        "category": "other",
        "workload_estimate": 1.5,
        "delivery_date": d(2),
        "actual_delivery_date": None,
        "progress": 20,
        "status": "in_progress",
        "priority": "medium",
        "difficulty": "easy",
        "difficulty_note": None,
        "next_step": "整理最近两次事故案例作为模板示例",
        "needs_pm_help": "no",
        "assignee": "sun_ning",
        "investment_ratio": 10,
        "tags": ["process", "postmortem"],
        "ext_data": {"incidentCount": 2},
        "created_at": dt(-3, 13),
        "updated_at": dt(-1, 19),
    },
    {
        "title": "客服工单导入后重复创建事项",
        "description": "同一个工单在二次导入时没有正确去重。",
        "source": "support_csv",
        "source_original_id": "SUP-7810",
        "category": "bug",
        "workload_estimate": 2.5,
        "delivery_date": d(-3),
        "actual_delivery_date": None,
        "progress": 70,
        "status": "in_progress",
        "priority": "high",
        "difficulty": "medium",
        "difficulty_note": "需补 source_original_id 唯一性策略。",
        "next_step": "增加去重策略并补一组回归数据",
        "needs_pm_help": "no",
        "assignee": "zhou_mu",
        "investment_ratio": 18,
        "tags": ["import", "dedupe", "support"],
        "ext_data": {"duplicateRate": "12%"},
        "created_at": dt(-10, 10),
        "updated_at": dt(-1, 15),
    },
    {
        "title": "人员透视页支持查看离职交接任务",
        "description": "支持用特殊标签标出需交接事项。",
        "source": "customer_excel",
        "source_original_id": "CUS-1915",
        "category": "requirement",
        "workload_estimate": 3,
        "delivery_date": d(9),
        "actual_delivery_date": None,
        "progress": 50,
        "status": "in_progress",
        "priority": "medium",
        "difficulty": "medium",
        "difficulty_note": "依赖 HRIS 提供离职状态字段。",
        "next_step": "补充交接标签定义和展示优先级",
        "needs_pm_help": "coordinate",
        "assignee": "feng_wei",
        "investment_ratio": 25,
        "tags": ["person-view", "handover"],
        "ext_data": {"requestSource": "HRBP"},
        "created_at": dt(-5, 14),
        "updated_at": dt(-2, 17),
    },
    {
        "title": "看板顶部筛选栏样式统一",
        "description": "目前不同页面筛选栏间距和对齐方式不一致。",
        "source": "techdebt",
        "source_original_id": "TD-322",
        "category": "cleanup",
        "workload_estimate": 2,
        "delivery_date": d(7),
        "actual_delivery_date": None,
        "progress": 65,
        "status": "in_progress",
        "priority": "low",
        "difficulty": "easy",
        "difficulty_note": None,
        "next_step": "抽公共样式变量并统一按钮间距",
        "needs_pm_help": "no",
        "assignee": "he_yi",
        "investment_ratio": 15,
        "tags": ["ui", "consistency"],
        "ext_data": {"designDebt": True},
        "created_at": dt(-4, 10),
        "updated_at": dt(-1, 14),
    },
    {
        "title": "夜间批处理 CPU 冲高",
        "description": "定时计算风险规则时 CPU 峰值过高，影响其他作业。",
        "source": "ops_csv",
        "source_original_id": "OPS-9059",
        "category": "alert",
        "workload_estimate": 4,
        "delivery_date": d(2),
        "actual_delivery_date": None,
        "progress": 35,
        "status": "blocked",
        "priority": "critical",
        "difficulty": "hard",
        "difficulty_note": "缺少压测环境，且需要 DBA 支持。",
        "next_step": "申请夜间压测窗口并补齐 CPU profile",
        "needs_pm_help": "resource",
        "assignee": "gu_xi",
        "investment_ratio": 30,
        "tags": ["batch", "cpu", "risk-engine"],
        "ext_data": {"peakCpu": "92%"},
        "created_at": dt(-2, 8),
        "updated_at": dt(-2, 8),
    },
    {
        "title": "客户 C 定制字段在列表中显示顺序错误",
        "description": "字段顺序和客户需求文档不一致。",
        "source": "support_csv",
        "source_original_id": "SUP-7848",
        "category": "bug",
        "workload_estimate": 1,
        "delivery_date": d(-2),
        "actual_delivery_date": None,
        "progress": 10,
        "status": "in_progress",
        "priority": "medium",
        "difficulty": "easy",
        "difficulty_note": None,
        "next_step": None,
        "needs_pm_help": "no",
        "assignee": "chen_yu",
        "investment_ratio": 12,
        "tags": ["customer-c", "field-order"],
        "ext_data": {"affectedColumns": 3},
        "created_at": dt(-3, 12),
        "updated_at": dt(-4, 12),
    },
    {
        "title": "事项导出补充责任人角色字段",
        "description": "导出后给高层汇报时，需要看到责任人角色。",
        "source": "strategy",
        "source_original_id": "STR-2026-015",
        "category": "requirement",
        "workload_estimate": 1,
        "delivery_date": d(-1),
        "actual_delivery_date": d(-1),
        "progress": 100,
        "status": "completed",
        "priority": "medium",
        "difficulty": "easy",
        "difficulty_note": None,
        "next_step": "补充导出字段说明文档",
        "needs_pm_help": "no",
        "assignee": "zhou_mu",
        "investment_ratio": 0,
        "tags": ["export", "reporting"],
        "ext_data": {"requestedBy": "管理层"},
        "created_at": dt(-6, 9),
        "updated_at": dt(-1, 9),
    },
    {
        "title": "移动端适配调研",
        "description": "评估是否需要针对 iPad 使用场景做响应式优化。",
        "source": "strategy",
        "source_original_id": "STR-2026-018",
        "category": "other",
        "workload_estimate": 2,
        "delivery_date": d(16),
        "actual_delivery_date": None,
        "progress": 0,
        "status": "cancelled",
        "priority": "low",
        "difficulty": "medium",
        "difficulty_note": "原计划下周启动，现优先级下调。",
        "next_step": "等待下季度排期重启",
        "needs_pm_help": "no",
        "assignee": "feng_wei",
        "investment_ratio": 0,
        "tags": ["mobile", "research"],
        "ext_data": {"reason": "priority-shift"},
        "created_at": dt(-2, 16),
        "updated_at": dt(-1, 16),
    },
    {
        "title": "测试用例管理接入自动回归标签",
        "description": "便于识别高风险改动后需执行的回归包。",
        "source": "techdebt",
        "source_original_id": "TD-330",
        "category": "cleanup",
        "workload_estimate": 3,
        "delivery_date": d(8),
        "actual_delivery_date": None,
        "progress": 48,
        "status": "in_progress",
        "priority": "medium",
        "difficulty": "medium",
        "difficulty_note": "需要测试平台开放标签同步接口。",
        "next_step": "和测试平台确认标签接口字段定义",
        "needs_pm_help": "coordinate",
        "assignee": "sun_ning",
        "investment_ratio": 25,
        "tags": ["qa", "automation", "tagging"],
        "ext_data": {"suiteCount": 26},
        "created_at": dt(-7, 10),
        "updated_at": dt(-1, 13),
    },
    {
        "title": "跨项目汇总看板需要支持多维透视",
        "description": "业务负责人希望按项目、人员、来源同时切片。",
        "source": "customer_excel",
        "source_original_id": "CUS-1930",
        "category": "requirement",
        "workload_estimate": 10,
        "delivery_date": d(18),
        "actual_delivery_date": None,
        "progress": 22,
        "status": "in_progress",
        "priority": "high",
        "difficulty": "hard",
        "difficulty_note": "前端表格和后端聚合模型都需调整。",
        "next_step": "先收敛 MVP 指标口径和透视维度",
        "needs_pm_help": "decision",
        "assignee": "lin_qiao",
        "investment_ratio": 30,
        "tags": ["pivot", "analytics", "executive"],
        "ext_data": {"sponsor": "业务负责人"},
        "created_at": dt(-8, 11),
        "updated_at": dt(-1, 18),
    },
    {
        "title": "来源删除后历史事项保留策略梳理",
        "description": "需明确删除来源时历史数据是否保留可见。",
        "source": "strategy",
        "source_original_id": "STR-2026-019",
        "category": "other",
        "workload_estimate": 1,
        "delivery_date": d(11),
        "actual_delivery_date": None,
        "progress": 0,
        "status": "pending",
        "priority": "medium",
        "difficulty": "easy",
        "difficulty_note": None,
        "next_step": "列出 3 种策略并组织评审",
        "needs_pm_help": "decision",
        "assignee": "lin_qiao",
        "investment_ratio": 0,
        "tags": ["data-policy", "source-management"],
        "ext_data": {"options": 3},
        "created_at": dt(-1, 9),
        "updated_at": dt(-1, 9),
    },
    {
        "title": "接入外部工单系统 Webhook",
        "description": "支持工单变更实时回推到事项列表。",
        "source": "support_csv",
        "source_original_id": "SUP-7900",
        "category": "requirement",
        "workload_estimate": 6,
        "delivery_date": d(15),
        "actual_delivery_date": None,
        "progress": 18,
        "status": "in_progress",
        "priority": "high",
        "difficulty": "hard",
        "difficulty_note": "外部系统网关白名单申请周期较长。",
        "next_step": "提交 webhook 白名单和重试策略文档",
        "needs_pm_help": "coordinate",
        "assignee": "zhou_mu",
        "investment_ratio": 40,
        "tags": ["webhook", "support", "integration"],
        "ext_data": {"system": "ServiceDesk-X"},
        "created_at": dt(-4, 14),
        "updated_at": dt(-1, 15),
    },
    {
        "title": "项目概览页增加周趋势图",
        "description": "展示进行中、阻塞、逾期事项的周变化趋势。",
        "source": "strategy",
        "source_original_id": "STR-2026-020",
        "category": "requirement",
        "workload_estimate": 4,
        "delivery_date": d(13),
        "actual_delivery_date": None,
        "progress": 33,
        "status": "in_progress",
        "priority": "medium",
        "difficulty": "medium",
        "difficulty_note": "需先沉淀历史快照数据。",
        "next_step": "定义趋势图口径并补一份周快照任务",
        "needs_pm_help": "resource",
        "assignee": "tang_mo",
        "investment_ratio": 28,
        "tags": ["dashboard", "trend", "chart"],
        "ext_data": {"metrics": ["in_progress", "blocked", "overdue"]},
        "created_at": dt(-5, 10),
        "updated_at": dt(-1, 11),
    },
    {
        "title": "来源导入失败时错误提示过于技术化",
        "description": "直接暴露 traceback，不便于业务用户理解。",
        "source": "customer_excel",
        "source_original_id": "CUS-1941",
        "category": "bug",
        "workload_estimate": 1.5,
        "delivery_date": d(6),
        "actual_delivery_date": None,
        "progress": 58,
        "status": "in_progress",
        "priority": "medium",
        "difficulty": "easy",
        "difficulty_note": None,
        "next_step": "整理 5 类常见错误并改为中文提示",
        "needs_pm_help": "no",
        "assignee": "feng_wei",
        "investment_ratio": 15,
        "tags": ["import", "error-message", "ux"],
        "ext_data": {"errorTypes": 5},
        "created_at": dt(-3, 10),
        "updated_at": dt(-1, 9),
    },
    {
        "title": "客服升级单字段规范文档",
        "description": "补齐客服和研发的字段对齐文档，减少后续映射返工。",
        "source": "support_csv",
        "source_original_id": "SUP-7908",
        "category": "other",
        "workload_estimate": 1,
        "delivery_date": d(4),
        "actual_delivery_date": None,
        "progress": 12,
        "status": "in_progress",
        "priority": "low",
        "difficulty": "easy",
        "difficulty_note": None,
        "next_step": "拉齐字段名、枚举值、示例数据",
        "needs_pm_help": "no",
        "assignee": "lin_qiao",
        "investment_ratio": 5,
        "tags": ["documentation", "support"],
        "ext_data": {"documentType": "spec"},
        "created_at": dt(-2, 13),
        "updated_at": dt(-1, 13),
    },
    {
        "title": "前端依赖升级到最新大版本",
        "description": "评估 React Router 和 Ant Design 升级兼容性。",
        "source": "techdebt",
        "source_original_id": "TD-341",
        "category": "cleanup",
        "workload_estimate": 5,
        "delivery_date": d(21),
        "actual_delivery_date": None,
        "progress": 0,
        "status": "pending",
        "priority": "low",
        "difficulty": "medium",
        "difficulty_note": "需要完整回归各个页面行为。",
        "next_step": "先做依赖差异分析和 breaking change 清单",
        "needs_pm_help": "no",
        "assignee": "chen_yu",
        "investment_ratio": 0,
        "tags": ["frontend", "upgrade"],
        "ext_data": {"libraries": ["antd", "react-router-dom"]},
        "created_at": dt(-1, 15),
        "updated_at": dt(-1, 15),
    },
    {
        "title": "无责任人的历史遗留事项清理",
        "description": "盘点未分配责任人的事项并补齐 owner。",
        "source": "strategy",
        "source_original_id": "STR-2026-021",
        "category": "cleanup",
        "workload_estimate": 2,
        "delivery_date": d(5),
        "actual_delivery_date": None,
        "progress": 5,
        "status": "in_progress",
        "priority": "high",
        "difficulty": "medium",
        "difficulty_note": "需要多个组长一起认领。",
        "next_step": "导出未认领事项清单并发到群里认领",
        "needs_pm_help": "coordinate",
        "assignee": None,
        "investment_ratio": None,
        "tags": ["owner", "cleanup"],
        "ext_data": {"count": 17},
        "created_at": dt(-2, 10),
        "updated_at": dt(-1, 12),
    },
    {
        "title": "导入模板增加示例文件下载",
        "description": "降低业务同学首次导入的学习成本。",
        "source": "customer_excel",
        "source_original_id": "CUS-1950",
        "category": "requirement",
        "workload_estimate": 1,
        "delivery_date": d(9),
        "actual_delivery_date": None,
        "progress": 72,
        "status": "in_progress",
        "priority": "medium",
        "difficulty": "easy",
        "difficulty_note": None,
        "next_step": "补一份 CSV 和一份 Excel 示例模板",
        "needs_pm_help": "no",
        "assignee": "feng_wei",
        "investment_ratio": 10,
        "tags": ["template", "import", "onboarding"],
        "ext_data": {"templateFormats": ["csv", "xlsx"]},
        "created_at": dt(-3, 9),
        "updated_at": dt(-1, 17),
    },
    {
        "title": "风险规则配置支持业务侧自定义",
        "description": "允许不同团队自定义严重级别和触发阈值。",
        "source": "strategy",
        "source_original_id": "STR-2026-022",
        "category": "requirement",
        "workload_estimate": 9,
        "delivery_date": d(25),
        "actual_delivery_date": None,
        "progress": 12,
        "status": "in_progress",
        "priority": "high",
        "difficulty": "hard",
        "difficulty_note": "会涉及规则存储和运行时解释执行。",
        "next_step": "先收敛需要开放的 5 个高频规则",
        "needs_pm_help": "decision",
        "assignee": "tang_mo",
        "investment_ratio": 36,
        "tags": ["risk", "rule-engine", "configurable"],
        "ext_data": {"targetTeams": 6},
        "created_at": dt(-4, 11),
        "updated_at": dt(-1, 18),
    },
    {
        "title": "仪表盘统计口径说明文档",
        "description": "补充总事项、逾期、阻塞等统计的计算口径。",
        "source": "strategy",
        "source_original_id": "STR-2026-023",
        "category": "other",
        "workload_estimate": 1,
        "delivery_date": d(3),
        "actual_delivery_date": None,
        "progress": 0,
        "status": "pending",
        "priority": "medium",
        "difficulty": "easy",
        "difficulty_note": None,
        "next_step": "把现有 SQL 和规则映射成业务语言",
        "needs_pm_help": "no",
        "assignee": "lin_qiao",
        "investment_ratio": 0,
        "tags": ["documentation", "dashboard"],
        "ext_data": {"audience": "业务+管理层"},
        "created_at": dt(-1, 11),
        "updated_at": dt(-1, 11),
    },
]


LOGS = [
    {
        "source": "customer_excel",
        "timestamp": dt(-10, 10),
        "records_imported": 18,
        "records_failed": 2,
        "status": "partial",
        "error_detail": "Row 6: title is required\nRow 14: invalid priority value",
    },
    {
        "source": "customer_excel",
        "timestamp": dt(-5, 11),
        "records_imported": 12,
        "records_failed": 0,
        "status": "success",
        "error_detail": None,
    },
    {
        "source": "ops_csv",
        "timestamp": dt(-3, 8),
        "records_imported": 9,
        "records_failed": 1,
        "status": "partial",
        "error_detail": "Row 3: delivery_date format error",
    },
    {
        "source": "support_csv",
        "timestamp": dt(-2, 14),
        "records_imported": 0,
        "records_failed": 16,
        "status": "failed",
        "error_detail": "Parse error: unsupported encoding GBK without BOM",
    },
    {
        "source": "techdebt",
        "timestamp": dt(-6, 16),
        "records_imported": 7,
        "records_failed": 0,
        "status": "success",
        "error_detail": None,
    },
]


def ensure_schema(conn: sqlite3.Connection) -> None:
    conn.execute(
        """
        CREATE TABLE IF NOT EXISTS persons (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            role TEXT NOT NULL DEFAULT '',
            resource_team TEXT,
            capacity_per_week REAL NOT NULL DEFAULT 5,
            status TEXT NOT NULL DEFAULT 'available',
            ext_data TEXT NOT NULL DEFAULT '{}',
            created_at TEXT NOT NULL DEFAULT (datetime('now')),
            updated_at TEXT NOT NULL DEFAULT (datetime('now'))
        )
        """
    )
    conn.execute(
        """
        CREATE TABLE IF NOT EXISTS sources (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            type TEXT NOT NULL,
            config TEXT NOT NULL DEFAULT '{}',
            created_at TEXT NOT NULL DEFAULT (datetime('now'))
        )
        """
    )
    conn.execute(
        """
        CREATE TABLE IF NOT EXISTS tasks (
            id TEXT PRIMARY KEY,
            title TEXT NOT NULL,
            description TEXT NOT NULL DEFAULT '',
            source_id TEXT,
            source_original_id TEXT,
            category TEXT NOT NULL DEFAULT 'other',
            workload_estimate REAL,
            delivery_date TEXT,
            actual_delivery_date TEXT,
            progress INTEGER NOT NULL DEFAULT 0,
            status TEXT NOT NULL DEFAULT 'pending',
            priority TEXT NOT NULL DEFAULT 'medium',
            difficulty TEXT NOT NULL DEFAULT 'unknown',
            difficulty_note TEXT,
            target_version TEXT,
            project TEXT,
            workload_actual REAL,
            blocked_by TEXT,
            next_step TEXT,
            needs_pm_help TEXT NOT NULL DEFAULT 'no',
            help_target TEXT,
            help_request TEXT,
            risk_status TEXT NOT NULL DEFAULT 'open',
            risk_ack_note TEXT,
            assignee_id TEXT,
            investment_ratio REAL,
            contributors TEXT NOT NULL DEFAULT '[]',
            tags TEXT NOT NULL DEFAULT '[]',
            ext_data TEXT NOT NULL DEFAULT '{}',
            created_at TEXT NOT NULL DEFAULT (datetime('now')),
            updated_at TEXT NOT NULL DEFAULT (datetime('now'))
        )
        """
    )
    conn.execute(
        """
        CREATE TABLE IF NOT EXISTS import_logs (
            id TEXT PRIMARY KEY,
            source_id TEXT NOT NULL,
            timestamp TEXT NOT NULL DEFAULT (datetime('now')),
            records_imported INTEGER NOT NULL DEFAULT 0,
            records_failed INTEGER NOT NULL DEFAULT 0,
            status TEXT NOT NULL DEFAULT 'success',
            error_detail TEXT
        )
        """
    )


def reset_tables(conn: sqlite3.Connection) -> None:
    conn.execute("DELETE FROM import_logs")
    conn.execute("DELETE FROM tasks")
    conn.execute("DELETE FROM sources")
    conn.execute("DELETE FROM persons")


def insert_people(conn: sqlite3.Connection) -> dict[str, str]:
    person_ids: dict[str, str] = {}
    for index, person in enumerate(PERSONS):
        person_id = new_id()
        person_ids[person.key] = person_id
        created_at = dt(-30 + index, 10)
        updated_at = dt(-1, 9 + (index % 5))
        conn.execute(
            """
            INSERT INTO persons (
                id, name, role, resource_team, capacity_per_week, status, ext_data, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                person_id,
                person.name,
                person.role,
                person.resource_team,
                person.capacity,
                person.status,
                json.dumps(person.ext_data, ensure_ascii=False),
                created_at,
                updated_at,
            ),
        )
    return person_ids


def insert_sources(conn: sqlite3.Connection) -> dict[str, str]:
    source_ids: dict[str, str] = {}
    for source in SOURCES:
        source_id = new_id()
        source_ids[source.key] = source_id
        conn.execute(
            """
            INSERT INTO sources (id, name, type, config, created_at)
            VALUES (?, ?, ?, ?, ?)
            """,
            (
                source_id,
                source.name,
                source.type,
                json.dumps(source.config, ensure_ascii=False),
                source.created_at,
            ),
        )
    return source_ids


def infer_project(task: dict) -> str | None:
    """Assign realistic project names based on task content."""
    title = task.get("title", "")
    category = task.get("category", "")
    tags = task.get("tags", [])

    if "统一待办" in title or "batch" in title.lower() or "import" in title.lower():
        return "统一待办中心"
    if "权限" in title:
        return "客户A权限升级"
    if "webhook" in title.lower() or "客服" in title or "工单" in title:
        return "客服系统集成"
    if "告警" in title or "CPU" in title or "批处理" in title or "组织架构同步" in title:
        return "稳定性治理"
    if "埋点" in title or "趋势" in title or "看板" in title or "透视" in title or "汇总" in title:
        return "数据分析平台"
    if "脱敏" in title or "合规" in title:
        return "数据合规"
    if "性能" in title or "搜索" in title:
        return "性能优化"
    if "风险" in title:
        return "风险引擎"
    if "测试" in title or "回归" in title or "用例" in title:
        return "测试自动化"
    if "样式" in title or "筛选栏" in title or "字段顺序" in title or "依赖升级" in title:
        return "前端工程化"
    if "交接" in title:
        return "人员管理"
    if category == "requirement":
        return "需求迭代"
    if category == "bug":
        return "缺陷修复"
    if category == "cleanup":
        return "技术债治理"
    if category == "alert":
        return "告警处理"
    return "日常运营"


def infer_workload_actual(task: dict) -> float | None:
    """Estimate actual workload based on progress and estimate."""
    if task.get("status") == "completed":
        return task.get("workload_estimate")
    progress = task.get("progress", 0)
    estimate = task.get("workload_estimate")
    if not estimate:
        return None
    if progress > 0:
        return round(estimate * progress / 100 * 1.1, 1)  # slightly over estimate
    return None


# Define some dependency relationships between tasks
BLOCKED_BY_MAP = {
    # "夜间批处理 CPU 冲高" is blocked by "历史事项搜索性能优化"
    "夜间批处理 CPU 冲高": "历史事项搜索性能优化",
    # "风险规则配置支持业务侧自定义" is blocked by "跨项目汇总看板需要支持多维透视"
    "风险规则配置支持业务侧自定义": "跨项目汇总看板需要支持多维透视",
}


def infer_blocked_by(task: dict) -> str | None:
    title = task.get("title", "")
    return BLOCKED_BY_MAP.get(title)


def infer_target_version(task: dict) -> str | None:
    if task.get("status") == "cancelled":
        return None
    delivery = task.get("delivery_date")
    if not delivery:
        return "2026-Backlog"
    try:
        due = date.fromisoformat(delivery)
    except ValueError:
        return "2026-Backlog"
    return f"{due.year}-Q{((due.month - 1) // 3) + 1}"


def infer_help_target(task: dict) -> str | None:
    if task.get("needs_pm_help") == "coordinate":
        return "跨团队负责人"
    if task.get("needs_pm_help") == "decision":
        return "产品 / PM 决策人"
    if task.get("needs_pm_help") == "resource":
        return "对应资源团队负责人"
    return None


def infer_help_request(task: dict) -> str | None:
    if task.get("needs_pm_help") == "coordinate":
        return f'推动"{task["title"]}"相关方对齐并明确依赖'
    if task.get("needs_pm_help") == "decision":
        return f'帮助"{task["title"]}"尽快拍板方案和优先级'
    if task.get("needs_pm_help") == "resource":
        return f'协调"{task["title"]}"所需人力或环境资源'
    return None


def build_contributors(task: dict) -> list[dict]:
    assignee = task.get("assignee")
    if not assignee:
        return []

    current_ratio = task.get("investment_ratio")
    if current_ratio is None:
        if task.get("status") in ("completed", "cancelled"):
            current_ratio = 0
        elif task.get("status") == "pending":
            current_ratio = 12
        else:
            current_ratio = 25

    templates: dict[str, list[tuple[str, int, str]]] = {
        "lin_qiao": [("chen_yu", 10, "coordination"), ("zhou_mu", 10, "coordination"), ("sun_ning", 5, "support")],
        "chen_yu": [("zhou_mu", 20, "support"), ("sun_ning", 10, "support"), ("he_yi", 8, "coordination")],
        "zhou_mu": [("sun_ning", 12, "support"), ("lin_qiao", 8, "coordination"), ("gu_xi", 10, "support")],
        "sun_ning": [("chen_yu", 8, "support"), ("zhou_mu", 8, "support")],
        "gu_xi": [("zhou_mu", 15, "support"), ("lin_qiao", 8, "coordination")],
        "yao_lan": [("zhou_mu", 10, "support"), ("sun_ning", 8, "support")],
        "feng_wei": [("chen_yu", 10, "support"), ("sun_ning", 8, "support"), ("lin_qiao", 5, "coordination")],
        "he_yi": [("chen_yu", 10, "support"), ("lin_qiao", 5, "coordination")],
        "tang_mo": [("lin_qiao", 8, "coordination"), ("zhou_mu", 10, "support")],
        "wu_yue": [("zhou_mu", 12, "support"), ("sun_ning", 5, "support")],
    }

    contributors = [{
        "person_id": assignee,
        "investment_ratio": current_ratio,
        "role": "owner",
    }]

    for person_key, ratio, role in templates.get(assignee, []):
        if task.get("status") in ("completed", "cancelled"):
            ratio = 0
        if task.get("category") == "alert" and person_key == "gu_xi":
            ratio += 5
        if task.get("category") == "requirement" and role == "coordination":
            ratio += 3
        contributors.append({
            "person_id": person_key,
            "investment_ratio": ratio,
            "role": role,
        })

    if task.get("category") == "cleanup" and assignee not in ("sun_ning", "yao_lan"):
        contributors.append({
            "person_id": "sun_ning",
            "investment_ratio": 6 if task.get("status") not in ("completed", "cancelled") else 0,
            "role": "support",
        })

    deduped: dict[str, dict] = {}
    for item in contributors:
        deduped[item["person_id"]] = item
    return list(deduped.values())


def insert_tasks(conn: sqlite3.Connection, person_ids: dict[str, str], source_ids: dict[str, str]) -> None:
    # Build a title->id map for blocked_by resolution
    task_ids_by_title: dict[str, str] = {}
    task_data = []
    for task in TASKS:
        tid = new_id()
        task_ids_by_title[task["title"]] = tid
        task_data.append((task, tid))

    for task, task_id in task_data:
        contributors = [
            {
                "person_id": person_ids[item["person_id"]],
                "investment_ratio": item["investment_ratio"],
                "role": item["role"],
            }
            for item in build_contributors(task)
        ]

        # Resolve blocked_by title to id
        blocked_by_title = infer_blocked_by(task)
        blocked_by_id = task_ids_by_title.get(blocked_by_title) if blocked_by_title else None

        conn.execute(
            """
            INSERT INTO tasks (
                id, title, description, source_id, source_original_id, category,
                workload_estimate, delivery_date, actual_delivery_date, progress, status,
                priority, difficulty, difficulty_note, target_version, project, workload_actual,
                blocked_by, next_step, needs_pm_help,
                help_target, help_request, risk_status, risk_ack_note,
                assignee_id, investment_ratio, contributors,
                tags, ext_data, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                task_id,
                task["title"],
                task["description"],
                source_ids[task["source"]],
                task["source_original_id"],
                task["category"],
                task["workload_estimate"],
                task["delivery_date"],
                task["actual_delivery_date"],
                task["progress"],
                task["status"],
                task["priority"],
                task["difficulty"],
                task["difficulty_note"],
                task.get("target_version") or infer_target_version(task),
                task.get("project") or infer_project(task),
                task.get("workload_actual") or infer_workload_actual(task),
                blocked_by_id,
                task["next_step"],
                task["needs_pm_help"],
                task.get("help_target") or infer_help_target(task),
                task.get("help_request") or infer_help_request(task),
                task.get("risk_status", "open"),
                task.get("risk_ack_note"),
                person_ids[task["assignee"]] if task["assignee"] else None,
                task["investment_ratio"],
                json.dumps(contributors, ensure_ascii=False, separators=(",", ":")),
                json.dumps(task["tags"], ensure_ascii=False),
                json.dumps(task["ext_data"], ensure_ascii=False),
                task["created_at"],
                task["updated_at"],
            ),
        )


def insert_logs(conn: sqlite3.Connection, source_ids: dict[str, str]) -> None:
    for log in LOGS:
        conn.execute(
            """
            INSERT INTO import_logs (
                id, source_id, timestamp, records_imported, records_failed, status, error_detail
            ) VALUES (?, ?, ?, ?, ?, ?, ?)
            """,
            (
                new_id(),
                source_ids[log["source"]],
                log["timestamp"],
                log["records_imported"],
                log["records_failed"],
                log["status"],
                log["error_detail"],
            ),
        )


def main() -> None:
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys=ON")

    with conn:
        ensure_schema(conn)
        reset_tables(conn)
        person_ids = insert_people(conn)
        source_ids = insert_sources(conn)
        insert_tasks(conn, person_ids, source_ids)
        insert_logs(conn, source_ids)

    task_count = conn.execute("SELECT COUNT(*) FROM tasks").fetchone()[0]
    person_count = conn.execute("SELECT COUNT(*) FROM persons").fetchone()[0]
    source_count = conn.execute("SELECT COUNT(*) FROM sources").fetchone()[0]
    log_count = conn.execute("SELECT COUNT(*) FROM import_logs").fetchone()[0]

    print(f"Seeded {person_count} persons, {source_count} sources, {task_count} tasks, {log_count} import logs.")


if __name__ == "__main__":
    main()
