import { kv } from '@vercel/kv';

// ============ 核心配置 ============
const BOT_ID = process.env.BOT_ID || '99bcee06-195d-4e48-8d28-1b3d22cbcf84';
const BOT_NAME = '健身教练';
const WEB_URL = process.env.WEB_URL || 'https://emituofo.netlify.app/';

// ============ 辅助函数 ============

/**
 * 获取当前周的标识（如：2026-W12）
 */
function getCurrentWeek() {
  const now = new Date();
  const onejan = new Date(now.getFullYear(), 0, 1);
  const weekNum = Math.ceil((((now - onejan) / 86400000) + onejan.getDay() + 1) / 7);
  return `${now.getFullYear()}-W${weekNum.toString().padStart(2, '0')}`;
}

/**
 * 解析健身记录消息
 * 格式支持：
 * - "跑步5公里"
 * - "健身房1小时"
 * - "瑜伽30分钟"
 * - "游泳2000米"
 */
function parseWorkoutMessage(message) {
  const patterns = [
    /([^\d]+)(\d+(?:\.\d+)?)(公里|km)/i,
    /([^\d]+)(\d+(?:\.\d+)?)(小时|h|hour)/i,
    /([^\d]+)(\d+(?:\.\d+)?)(分钟|min|minute)/i,
    /([^\d]+)(\d+(?:\.\d+)?)(米|m)/i,
  ];
  
  for (const pattern of patterns) {
    const match = message.match(pattern);
    if (match) {
      return {
        activity: match[1].trim(),
        value: parseFloat(match[2]),
        unit: match[3]
      };
    }
  }
  
  return null;
}

/**
 * 记录健身打卡
 */
async function recordWorkout(userId, userName, message) {
  const week = getCurrentWeek();
  const timestamp = Date.now();
  const workout = parseWorkoutMessage(message);
  
  if (!workout) {
    return {
      success: false,
      message: '消息格式不正确，请使用类似"跑步5公里"、"健身房1小时"的格式'
    };
  }
  
  // 存储key: workout:{week}:{userId}
  const key = `workout:${week}:${userId}`;
  
  // 获取本周已有记录
  const existingRecords = await kv.get(key) || [];
  
  // 添加新记录
  const newRecord = {
    timestamp,
    date: new Date(timestamp).toISOString().split('T')[0],
    activity: workout.activity,
    value: workout.value,
    unit: workout.unit,
    originalMessage: message
  };
  
  existingRecords.push(newRecord);
  
  // 保存到KV
  await kv.set(key, existingRecords, { ex: 60 * 60 * 24 * 90 }); // 90天过期
  
  // 更新用户信息
  await kv.hset('user:info', {
    [userId]: userName
  });
  
  return {
    success: true,
    message: `✅ 打卡成功！${userName}本周已锻炼${existingRecords.length}次`,
    record: newRecord,
    weekTotal: existingRecords.length
  };
}

/**
 * 查询本周记录
 */
async function getWeeklyReport(userId) {
  const week = getCurrentWeek();
  const key = `workout:${week}:${userId}`;
  const records = await kv.get(key) || [];
  
  const userName = await kv.hget('user:info', userId) || '未知用户';
  
  if (records.length === 0) {
    return `📊 ${userName}本周还没有锻炼记录哦，加油💪`;
  }
  
  let report = `📊 ${userName}本周锻炼记录（${week}）\n\n`;
  records.forEach((r, i) => {
    report += `${i + 1}. ${r.date} - ${r.activity}${r.value}${r.unit}\n`;
  });
  report += `\n🎉 本周共锻炼${records.length}次，继续保持！`;
  
  return report;
}

/**
 * 查询所有人本周记录
 */
async function getAllWeeklyReport() {
  const week = getCurrentWeek();
  const pattern = `workout:${week}:*`;
  
  // 获取所有本周的key
  const keys = await kv.keys(pattern);
  
  if (keys.length === 0) {
    return `📊 本周还没有人打卡哦（${week}）`;
  }
  
  const userInfo = await kv.hgetall('user:info') || {};
  const reports = [];
  
  for (const key of keys) {
    const userId = key.split(':')[2];
    const records = await kv.get(key) || [];
    const userName = userInfo[userId] || userId;
    
    reports.push({
      userName,
      count: records.length,
      records
    });
  }
  
  // 按次数排序
  reports.sort((a, b) => b.count - a.count);
  
  let report = `📊 本周健身排行榜（${week}）\n\n`;
  reports.forEach((r, i) => {
    const medal = i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : '  ';
    report += `${medal} ${r.userName}: ${r.count}次\n`;
  });
  report += `\n💪 共${reports.length}人参与，总计${reports.reduce((sum, r) => sum + r.count, 0)}次`;
  
  return report;
}

/**
 * 发送Kim消息
 */
async function sendKimMessage(content, msgId) {
  const KIM_API_URL = `https://kim-robot.kwaitalk.com/api/robot/send?key=${BOT_ID}`;
  
  const payload = {
    msgtype: 'markdown',
    markdown: {
      content
    }
  };
  
  // 如果有msgId，回复该消息
  if (msgId) {
    payload.msgId = msgId;
  }
  
  try {
    const response = await fetch(KIM_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload)
    });
    
    const result = await response.json();
    return result;
  } catch (error) {
    console.error('发送Kim消息失败:', error);
    return null;
  }
}

// ============ 主处理函数 ============

export default async function handler(req, res) {
  // 只处理POST请求
  if (req.method !== 'POST') {
    return res.status(200).json({ 
      status: 'ok',
      message: `健身打卡机器人【${BOT_NAME}】运行中`,
      botId: BOT_ID
    });
  }
  
  try {
    const body = req.body;
    console.log('收到webhook:', JSON.stringify(body, null, 2));
    
    // 解析消息
    const msgType = body.msgtype;
    const msgId = body.msgId;
    
    // 只处理文本消息和@消息
    if (msgType !== 'text') {
      return res.status(200).json({ status: 'ignored', reason: 'not text message' });
    }
    
    const content = body.text?.content || '';
    const atUsers = body.text?.mentioned_list || [];
    
    // 检查是否@了机器人
    const isMentioned = atUsers.some(user => user.userId === BOT_ID || user.name === BOT_NAME);
    
    if (!isMentioned) {
      return res.status(200).json({ status: 'ignored', reason: 'bot not mentioned' });
    }
    
    // 获取发送者信息
    const senderId = body.sender?.userId || 'unknown';
    const senderName = body.sender?.name || '未知用户';
    
    // 清理消息内容（去掉@部分）
    const cleanContent = content.replace(/@[^\s]+/g, '').trim();
    
    // 命令处理
    let responseMessage = '';
    
    if (cleanContent.includes('我的记录') || cleanContent.includes('查看记录') || cleanContent.includes('我的打卡')) {
      // 查询个人记录
      responseMessage = await getWeeklyReport(senderId);
    } else if (cleanContent.includes('排行榜') || cleanContent.includes('所有记录') || cleanContent.includes('全部记录')) {
      // 查询所有人记录
      responseMessage = await getAllWeeklyReport();
    } else if (cleanContent.includes('帮助') || cleanContent.includes('help')) {
      // 帮助信息
      responseMessage = `💪 健身教练使用指南

**打卡格式：**
@${BOT_NAME} + 锻炼内容
示例：
• 跑步5公里
• 健身房1.5小时
• 瑜伽30分钟
• 游泳2000米

**查询命令：**
• @${BOT_NAME} 我的记录 - 查看本周个人记录
• @${BOT_NAME} 排行榜 - 查看本周所有人排行
• @${BOT_NAME} 帮助 - 显示此帮助信息

坚持锻炼，健康生活！🏃‍♂️`;
    } else {
      // 记录健身打卡
      const result = await recordWorkout(senderId, senderName, cleanContent);
      
      if (result.success) {
        responseMessage = `${result.message}\n\n📝 记录详情：${result.record.activity}${result.record.value}${result.record.unit}`;
      } else {
        responseMessage = `❌ ${result.message}\n\n💡 示例：跑步5公里、健身房1小时`;
      }
    }
    
    // 发送回复
    await sendKimMessage(responseMessage, msgId);
    
    return res.status(200).json({ 
      status: 'success',
      message: responseMessage 
    });
    
  } catch (error) {
    console.error('处理webhook失败:', error);
    return res.status(500).json({ 
      status: 'error',
      message: error.message 
    });
  }
}
