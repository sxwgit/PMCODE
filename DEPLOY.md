# PM Dashboard 内网 Linux 部署文档

本文档面向将 PM Dashboard 部署到内网 Linux 环境的场景，目标是：

- 尽量少依赖外网
- 过程清晰、可重复
- 命令脚本化
- 适合后续升级和维护

本文推荐的部署方式是：

- `Nginx` 提供前端静态页面
- `systemd` 托管后端服务
- `Uvicorn + FastAPI` 提供 API
- `SQLite` 作为本地数据库

---

## 1. 推荐部署架构

```text
用户浏览器
   |
   v
Nginx :80
   |-- /            -> 前端静态文件 client/dist
   |-- /api/v1/*    -> 反向代理到 127.0.0.1:3001
   |
   v
Uvicorn / FastAPI :3001
   |
   v
SQLite 数据库
server/data/pm.db  -> 建议软链到持久化目录
```

说明：

- 对外只开放 `80` 端口
- 后端监听 `127.0.0.1:3001`
- SQLite 数据目录建议独立持久化，避免升级代码时误覆盖

---

## 2. 目录规划

建议在 Linux 服务器上使用如下目录结构：

```text
/opt/pm-dashboard/
├── current/                # 当前代码目录（git clone / rsync 到这里）
├── shared/
│   ├── data/               # 持久化数据库目录
│   └── logs/               # 预留日志目录
└── backups/                # 数据库备份目录（建议）
```

部署后，实际数据库会放在：

```text
/opt/pm-dashboard/shared/data/pm.db
```

并通过软链挂到代码目录：

```text
/opt/pm-dashboard/current/server/data -> /opt/pm-dashboard/shared/data
```

---

## 3. 环境要求

### 3.1 系统要求

- Linux x86_64
- 建议发行版：Ubuntu 22.04+ / Debian 12+ / CentOS Stream 9 / Rocky Linux 9

### 3.2 运行时要求

- Python `3.12+`
- Node.js `18+`，建议 `20 LTS`
- `pnpm`
- `uv`
- `nginx`
- `systemd`

### 3.3 内网环境额外说明

如果目标机器不能访问公网，推荐两种方式：

1. 目标机器可访问公司内网镜像源  
   - Python 使用内部 PyPI 镜像
   - Node 使用内部 npm 镜像

2. 在可联网机器提前准备依赖缓存，再同步到内网机器  
   - 适用于完全隔离环境
   - 这种方式比本文更复杂，本文先按“内网可访问内部镜像源”说明

如使用内部镜像，建议提前配置：

```bash
export UV_INDEX_URL=https://<your-internal-pypi>/simple
export NPM_CONFIG_REGISTRY=https://<your-internal-npm-registry>/
```

---

## 4. 部署用户与权限

建议创建专用用户运行服务。

```bash
sudo useradd --system --create-home --shell /bin/bash pm-dashboard
sudo mkdir -p /opt/pm-dashboard/current
sudo mkdir -p /opt/pm-dashboard/shared/data
sudo mkdir -p /opt/pm-dashboard/shared/logs
sudo mkdir -p /opt/pm-dashboard/backups
sudo chown -R pm-dashboard:pm-dashboard /opt/pm-dashboard
```

后续部署操作建议使用 `pm-dashboard` 用户执行。

---

## 5. 代码准备

将代码放到：

```bash
/opt/pm-dashboard/current
```

可以使用以下任一方式：

### 方式 A：git clone

```bash
sudo -u pm-dashboard git clone <your-git-url> /opt/pm-dashboard/current
```

### 方式 B：rsync / scp

在构建机上把代码同步到服务器：

```bash
rsync -av --delete ./ user@server:/opt/pm-dashboard/current/
```

---

## 6. 一次性初始化脚本

仓库已提供初始化脚本：

- [deploy/linux/bootstrap.sh](/Users/songxuwei/workplace/llm/PMCODE/deploy/linux/bootstrap.sh:1)

它会做这些事：

- 校验 `node / pnpm / python3 / uv`
- 创建共享目录
- 把 `server/data` 迁移/软链到持久化目录
- 安装前端依赖
- 安装后端依赖
- 构建前端
- 编译检查后端代码

执行方式：

```bash
cd /opt/pm-dashboard/current

sudo -u pm-dashboard \
  APP_BASE_DIR=/opt/pm-dashboard \
  bash deploy/linux/bootstrap.sh
```

成功后你会得到：

- 前端产物：`/opt/pm-dashboard/current/client/dist`
- 后端虚拟环境：`/opt/pm-dashboard/current/server/.venv`
- 数据目录软链：`/opt/pm-dashboard/current/server/data`

---

## 7. 安装 systemd 后端服务

仓库已提供脚本：

- [deploy/linux/install_systemd.sh](/Users/songxuwei/workplace/llm/PMCODE/deploy/linux/install_systemd.sh:1)

执行方式：

```bash
cd /opt/pm-dashboard/current

sudo \
  APP_ROOT=/opt/pm-dashboard/current \
  SERVICE_NAME=pm-dashboard-backend \
  RUN_USER=pm-dashboard \
  RUN_GROUP=pm-dashboard \
  bash deploy/linux/install_systemd.sh
```

脚本会写入：

```text
/etc/systemd/system/pm-dashboard-backend.service
```

然后启用服务：

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now pm-dashboard-backend
sudo systemctl status pm-dashboard-backend --no-pager
```

常用命令：

```bash
sudo systemctl restart pm-dashboard-backend
sudo systemctl stop pm-dashboard-backend
sudo systemctl start pm-dashboard-backend
sudo journalctl -u pm-dashboard-backend -n 200 --no-pager
```

---

## 8. 安装 Nginx 前端站点

仓库已提供脚本：

- [deploy/linux/install_nginx.sh](/Users/songxuwei/workplace/llm/PMCODE/deploy/linux/install_nginx.sh:1)

执行方式：

```bash
cd /opt/pm-dashboard/current

sudo \
  APP_ROOT=/opt/pm-dashboard/current \
  SERVER_NAME=_ \
  NGINX_SITE_PATH=/etc/nginx/conf.d/pm-dashboard.conf \
  BACKEND_UPSTREAM=127.0.0.1:3001 \
  bash deploy/linux/install_nginx.sh
```

说明：

- `SERVER_NAME=_` 表示不限制域名，适合内网 IP 直接访问
- 如果内网有域名，可改成 `pm-dashboard.intra.example.com`

验证并重载 Nginx：

```bash
sudo nginx -t
sudo systemctl enable --now nginx
sudo systemctl reload nginx
```

---

## 9. 健康检查

仓库已提供检查脚本：

- [deploy/linux/healthcheck.sh](/Users/songxuwei/workplace/llm/PMCODE/deploy/linux/healthcheck.sh:1)

执行方式：

```bash
cd /opt/pm-dashboard/current
bash deploy/linux/healthcheck.sh
```

预期输出应包含：

- `backend health: ok`
- `frontend http: 200`

手工验证方式：

```bash
curl -s http://127.0.0.1:3001/api/v1/health
curl -I -s http://127.0.0.1/
```

---

## 10. 首次部署完整流程

下面是一套推荐的完整命令，按顺序执行即可。

### 10.1 安装系统依赖

Ubuntu / Debian：

```bash
sudo apt-get update
sudo apt-get install -y python3 python3-venv python3-pip curl git nginx
```

安装 Node.js、pnpm、uv 请按你们内网规范处理。若已通过内部镜像安装，可跳过。

### 10.2 创建运行用户和目录

```bash
sudo useradd --system --create-home --shell /bin/bash pm-dashboard || true
sudo mkdir -p /opt/pm-dashboard/current
sudo mkdir -p /opt/pm-dashboard/shared/data
sudo mkdir -p /opt/pm-dashboard/shared/logs
sudo mkdir -p /opt/pm-dashboard/backups
sudo chown -R pm-dashboard:pm-dashboard /opt/pm-dashboard
```

### 10.3 同步代码

```bash
sudo -u pm-dashboard git clone <your-git-url> /opt/pm-dashboard/current
```

如果目录已存在，可改为：

```bash
sudo -u pm-dashboard bash -lc 'cd /opt/pm-dashboard/current && git pull --ff-only'
```

### 10.4 初始化依赖和构建

```bash
cd /opt/pm-dashboard/current

sudo -u pm-dashboard \
  APP_BASE_DIR=/opt/pm-dashboard \
  bash deploy/linux/bootstrap.sh
```

### 10.5 安装 systemd 服务

```bash
cd /opt/pm-dashboard/current

sudo \
  APP_ROOT=/opt/pm-dashboard/current \
  SERVICE_NAME=pm-dashboard-backend \
  RUN_USER=pm-dashboard \
  RUN_GROUP=pm-dashboard \
  bash deploy/linux/install_systemd.sh

sudo systemctl daemon-reload
sudo systemctl enable --now pm-dashboard-backend
```

### 10.6 安装 Nginx 配置

```bash
cd /opt/pm-dashboard/current

sudo \
  APP_ROOT=/opt/pm-dashboard/current \
  SERVER_NAME=_ \
  NGINX_SITE_PATH=/etc/nginx/conf.d/pm-dashboard.conf \
  BACKEND_UPSTREAM=127.0.0.1:3001 \
  bash deploy/linux/install_nginx.sh

sudo nginx -t
sudo systemctl enable --now nginx
sudo systemctl reload nginx
```

### 10.7 健康检查

```bash
cd /opt/pm-dashboard/current
bash deploy/linux/healthcheck.sh
```

---

## 11. 升级流程

推荐升级步骤：

### 11.1 备份数据库

```bash
mkdir -p /opt/pm-dashboard/backups
cp /opt/pm-dashboard/shared/data/pm.db \
   /opt/pm-dashboard/backups/pm-$(date +%F-%H%M%S).db
```

### 11.2 更新代码

```bash
sudo -u pm-dashboard bash -lc '
  cd /opt/pm-dashboard/current &&
  git pull --ff-only
'
```

### 11.3 重新安装依赖并构建

```bash
cd /opt/pm-dashboard/current

sudo -u pm-dashboard \
  APP_BASE_DIR=/opt/pm-dashboard \
  bash deploy/linux/bootstrap.sh
```

### 11.4 重启服务

```bash
sudo systemctl restart pm-dashboard-backend
sudo systemctl reload nginx
```

### 11.5 检查

```bash
cd /opt/pm-dashboard/current
bash deploy/linux/healthcheck.sh
```

---

## 12. 回滚建议

SQLite 单机部署最简单的回滚方式是：

1. 回退代码到上一个可用版本
2. 恢复数据库备份
3. 重启服务

示例：

```bash
sudo systemctl stop pm-dashboard-backend

cp /opt/pm-dashboard/backups/pm-2026-04-25-090000.db \
   /opt/pm-dashboard/shared/data/pm.db

sudo -u pm-dashboard bash -lc '
  cd /opt/pm-dashboard/current &&
  git checkout <last-good-commit>
'

sudo -u pm-dashboard \
  APP_BASE_DIR=/opt/pm-dashboard \
  bash /opt/pm-dashboard/current/deploy/linux/bootstrap.sh

sudo systemctl start pm-dashboard-backend
sudo systemctl reload nginx
```

---

## 13. 常见问题

### 13.1 前端打开是空白页

重点检查：

- `client/dist` 是否存在
- Nginx `root` 是否指向 `client/dist`
- 是否配置了 `try_files $uri $uri/ /index.html`

### 13.2 页面能开但接口报错

重点检查：

- 后端服务是否运行：

```bash
systemctl status pm-dashboard-backend --no-pager
```

- 后端健康检查：

```bash
curl -s http://127.0.0.1:3001/api/v1/health
```

- Nginx 是否正确反代 `/api/`

### 13.3 数据丢失

重点检查：

- `server/data` 是否为软链
- 是否误删了 `/opt/pm-dashboard/shared/data/pm.db`
- 升级前是否做了数据库备份

### 13.4 启动时报依赖问题

重点检查：

- `uv sync` 是否成功
- `pnpm install --frozen-lockfile` 是否成功
- 是否正确配置了内网 npm / PyPI 镜像

---

## 14. 生产化建议

当前这套部署方案适合：

- 小团队内网部署
- 单机部署
- 少量并发访问

如果后面继续演进，建议优先考虑：

- 把 SQLite 备份做成定时任务
- 为 Nginx 增加 HTTPS
- 把服务监控接入内网监控系统
- 给部署脚本接入 CI/CD

---

## 15. 文档对应脚本

本仓库已提供以下部署脚本：

- [deploy/linux/bootstrap.sh](/Users/songxuwei/workplace/llm/PMCODE/deploy/linux/bootstrap.sh:1)
- [deploy/linux/install_systemd.sh](/Users/songxuwei/workplace/llm/PMCODE/deploy/linux/install_systemd.sh:1)
- [deploy/linux/install_nginx.sh](/Users/songxuwei/workplace/llm/PMCODE/deploy/linux/install_nginx.sh:1)
- [deploy/linux/healthcheck.sh](/Users/songxuwei/workplace/llm/PMCODE/deploy/linux/healthcheck.sh:1)
- [deploy/linux/release.sh](/Users/songxuwei/workplace/llm/PMCODE/deploy/linux/release.sh:1)

其中：

- `bootstrap.sh` 负责安装依赖、构建和数据目录初始化
- `install_systemd.sh` 负责安装后端服务
- `install_nginx.sh` 负责安装前端站点配置
- `healthcheck.sh` 负责部署后检查
- `release.sh` 是可选的一键发布包装脚本

`release.sh` 不替代前面的脚本，也不改变原有部署方式。它只是把以下动作串起来：

- 备份数据库
- 可选执行 `git pull`
- 调用 `bootstrap.sh`
- 重启后端服务
- 重载 Nginx
- 调用 `healthcheck.sh`

适用场景：

- 已经完成首次部署
- 需要后续升级发布
- 希望减少人工漏步骤

示例：

```bash
cd /opt/pm-dashboard/current

sudo \
  APP_BASE_DIR=/opt/pm-dashboard \
  APP_ROOT=/opt/pm-dashboard/current \
  RUN_USER=pm-dashboard \
  SERVICE_NAME=pm-dashboard-backend \
  bash deploy/linux/release.sh
```

如果你本次只是同步已经放好的代码，不希望脚本内部再执行 `git pull`，可以这样：

```bash
sudo \
  APP_BASE_DIR=/opt/pm-dashboard \
  APP_ROOT=/opt/pm-dashboard/current \
  RUN_USER=pm-dashboard \
  SERVICE_NAME=pm-dashboard-backend \
  DO_GIT_PULL=0 \
  bash deploy/linux/release.sh
```

如果你后面要把这套部署继续推进成“完整发布包”，下一步最自然的是：

- 支持一键备份、构建、重启、健康检查
- 接入你们内网 CI/CD 或制品系统
