# HabitEase

轻量级习惯打卡桌面应用

## 技术栈

- Electron - 桌面应用框架
- Vite - 构建工具
- Vue 3 - 前端框架
- Pinia - 状态管理
- SQLite（Node 内置 `node:sqlite`）- 本地数据存储，WAL 模式
- TypeScript - 类型安全

## 数据存储

所有数据保存在 `userData/habitease.db`（SQLite，WAL 模式）：

- 密码使用 scrypt + 随机盐哈希存储，不落明文
- 「记住密码」通过 Windows DPAPI（Electron safeStorage）加密后存于本地，只在本机可解
- 每次打卡只写单条记录（细粒度 IPC），不再全量重写文件
- 旧版 electron-store 的 `habitease.json` 会在首次启动时自动迁移（原文件改名为 `habitease.json.migrated` 保留）
- 支持在用户菜单中导出/导入 JSON 备份

## 打包产物（`npm run electron:build`）

- `HabitEase Setup x.x.x.exe` —— NSIS 安装版（**推荐日常使用**，安装后启动约 1 秒）
- `HabitEase x.x.x.exe` —— 单文件便携版（免安装，但每次启动需自解压，约 10 秒量级，适合 U 盘场景）
- 已裁剪非中英文语言包；应用本体（vue/pinia）由 Vite 打进产物，不再携带 node_modules

## 项目结构

```
HabitEase/
├── electron/         # Electron 主进程
│   ├── main.ts       # 主入口（窗口、IPC）
│   ├── db.ts         # SQLite 数据层
│   └── preload.ts    # 预加载脚本
├── shared/           # 主进程/渲染进程共享类型
├── src/              # 渲染进程
│   ├── components/   # 组件
│   ├── composables/  # 组合式函数
│   ├── stores/       # Pinia Store
│   ├── types/        # 类型定义入口
│   ├── utils/        # 工具函数（日期/统计/数据门面）
│   ├── App.vue       # 根组件
│   ├── main.ts       # 入口文件
│   └── style.css     # 全局样式
├── tests/            # 单元测试（vitest）+ SQLite 冒烟测试
├── docs/             # 文档
├── package.json
└── tsconfig.json
```

## 开发

```bash
# 安装依赖
npm install

# 开发模式（纯浏览器，数据存 localStorage）
npm run dev

# Electron 开发模式（数据存 SQLite）
npm run electron:dev

# 构建
npm run build

# 打包 Electron 应用
npm run electron:build

# 运行单元测试
npm test

# SQLite 数据层冒烟测试（需先 npm run electron:compile）
node tests/run-db-smoke.js
```

## 调试日志

主进程默认静默；需要详细日志时设置环境变量 `HABITEASE_VERBOSE=1`。

## 许可证

MIT
