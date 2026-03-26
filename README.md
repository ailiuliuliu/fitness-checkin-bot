# 💪 Kim健身打卡机器人

这是一个基于Vercel + Kim机器人的健身打卡系统，帮助团队记录和统计每周的锻炼情况。

## ✨ 功能特性

### 📝 打卡记录
- 支持多种锻炼类型：跑步、健身房、瑜伽、游泳等
- 自动识别：距离（公里/米）、时长（小时/分钟）
- 实时反馈：打卡成功后立即显示本周锻炼次数

### 📊 数据统计
- 个人记录查询：查看本周锻炼详情
- 排行榜：显示所有成员的打卡排名
- 多维度统计：参与人数、总次数、人均次数、本周冠军
- 历史查询：支持查看最近4周的数据

### 🎨 可视化面板
- 精美的统计看板
- 实时数据展示
- 排行榜动态效果
- 自动刷新功能

## 🚀 快速开始

### 1. 配置Kim机器人

在Kim管理后台配置Webhook地址：
```
https://你的域名.vercel.app/api/webhook
```

### 2. 部署到Vercel

```bash
cd kim-soul-master
npm install
vercel --prod
```

### 3. 配置Vercel KV

在Vercel项目设置中：
1. 进入 Storage 标签
2. 创建 KV Database
3. 连接到你的项目

### 4. 设置环境变量

在Vercel项目设置中添加：
```
BOT_ID=你的Kim机器人ID
WEB_URL=https://你的域名.vercel.app
```

## 📱 使用方法

### 打卡格式

在群里@机器人 + 锻炼内容：

```
@健身助手 跑步5公里
@健身助手 健身房1.5小时
@健身助手 瑜伽30分钟
@健身助手 游泳2000米
```

支持的单位：
- 距离：公里、km、米、m
- 时长：小时、h、hour、分钟、min、minute

### 查询命令

```
@健身助手 我的记录      # 查看个人本周记录
@健身助手 排行榜        # 查看所有人排行
@健身助手 帮助          # 显示使用帮助
```

### 统计面板

访问 `https://你的域名.vercel.app/fitness-stats.html` 查看可视化统计面板。

## 📁 项目结构

```
kim-soul-master/
├── api/
│   ├── webhook.js          # Kim webhook接收器
│   └── stats.js            # 统计数据API
├── public/
│   └── fitness-stats.html  # 统计可视化面板
├── package.json
├── vercel.json
└── README.md
```

## 🔧 技术栈

- **后端**: Node.js + Vercel Serverless Functions
- **存储**: Vercel KV (Redis)
- **前端**: 原生HTML/CSS/JavaScript
- **部署**: Vercel

## 📊 数据结构

### KV存储键设计

```
workout:{week}:{userId}    # 用户每周记录
  → Array<{timestamp, date, activity, value, unit, originalMessage}>

user:info                  # 用户信息映射
  → Hash{userId: userName}
```

### 记录示例

```json
{
  "timestamp": 1711459200000,
  "date": "2026-03-26",
  "activity": "跑步",
  "value": 5,
  "unit": "公里",
  "originalMessage": "跑步5公里"
}
```

## 🎯 特性说明

### 自动解析

系统会自动识别消息中的：
- 活动类型（跑步、健身房、瑜伽等）
- 数值（支持小数）
- 单位（公里、小时、分钟等）

### 周次计算

- 自动按ISO周次标准计算（如：2026-W12）
- 支持查询历史周次
- 数据保留90天

### 排行规则

1. 按本周打卡次数排序
2. 前三名显示金银铜牌效果
3. 显示每个人的活动类型统计

## 🛠️ 本地开发

```bash
# 安装依赖
npm install

# 启动本地开发服务器
vercel dev

# 访问本地服务
open http://localhost:3000
```

需要配置本地环境变量 `.env.local`：
```
BOT_ID=你的机器人ID
WEB_URL=http://localhost:3000
KV_REST_API_URL=你的KV地址
KV_REST_API_TOKEN=你的KV令牌
```

## 📝 待办事项

- [ ] 添加月度统计
- [ ] 支持目标设定
- [ ] 添加勋章系统
- [ ] 支持团队挑战
- [ ] 数据导出功能

## 🤝 贡献

欢迎提交Issue和Pull Request！

## 📄 许可

MIT License
