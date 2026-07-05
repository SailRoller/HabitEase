# HabitEase

轻量级习惯打卡桌面应用

## 技术栈

- Electron - 桌面应用框架
- Vite - 构建工具
- Vue 3 - 前端框架
- Pinia - 状态管理
- lowdb - 本地数据存储
- TypeScript - 类型安全

## 项目结构

```
HabitEase/
├── electron/         # Electron 主进程
│   ├── main.ts       # 主入口
│   └── preload.ts    # 预加载脚本
├── src/              # 渲染进程
│   ├── components/   # 组件
│   ├── stores/       # Pinia Store
│   ├── types/        # 类型定义
│   ├── utils/        # 工具函数
│   ├── App.vue       # 根组件
│   ├── main.ts       # 入口文件
│   └── style.css     # 全局样式
├── docs/             # 文档
├── package.json
└── tsconfig.json
```

## 开发

```bash
# 安装依赖
npm install

# 开发模式
npm run dev

# Electron 开发模式
npm run electron:dev

# 构建
npm run build

# 打包 Electron 应用
npm run electron:build
```

## 许可证

MIT