import { kv } from '@vercel/kv';

/**
 * 获取指定周的统计数据API
 * 路径: /api/stats?week=2026-W12
 */

// 获取周次标识
function getWeekNumber(date) {
  const onejan = new Date(date.getFullYear(), 0, 1);
  const weekNum = Math.ceil((((date - onejan) / 86400000) + onejan.getDay() + 1) / 7);
  return `${date.getFullYear()}-W${weekNum.toString().padStart(2, '0')}`;
}

export default async function handler(req, res) {
  // 支持CORS
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  
  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }
  
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }
  
  try {
    // 获取查询参数
    const week = req.query.week || getWeekNumber(new Date());
    
    // 获取该周所有记录
    const pattern = `workout:${week}:*`;
    const keys = await kv.keys(pattern);
    
    if (keys.length === 0) {
      return res.status(200).json({
        week,
        totalUsers: 0,
        totalWorkouts: 0,
        avgWorkouts: 0,
        champion: null,
        leaderboard: []
      });
    }
    
    // 获取用户信息
    const userInfo = await kv.hgetall('user:info') || {};
    
    // 统计数据
    const userStats = [];
    let totalWorkouts = 0;
    
    for (const key of keys) {
      const userId = key.split(':')[2];
      const records = await kv.get(key) || [];
      const userName = userInfo[userId] || userId;
      
      // 统计活动类型
      const activities = {};
      records.forEach(r => {
        const activity = r.activity;
        activities[activity] = (activities[activity] || 0) + 1;
      });
      
      const activitySummary = Object.entries(activities)
        .map(([name, count]) => `${name}×${count}`)
        .slice(0, 3); // 最多显示3种活动
      
      userStats.push({
        userId,
        userName,
        count: records.length,
        activities: activitySummary,
        records
      });
      
      totalWorkouts += records.length;
    }
    
    // 按次数排序
    userStats.sort((a, b) => b.count - a.count);
    
    // 统计结果
    const result = {
      week,
      totalUsers: userStats.length,
      totalWorkouts,
      avgWorkouts: totalWorkouts / userStats.length,
      champion: userStats[0]?.userName || null,
      leaderboard: userStats
    };
    
    return res.status(200).json(result);
    
  } catch (error) {
    console.error('获取统计数据失败:', error);
    return res.status(500).json({
      error: '获取统计数据失败',
      message: error.message
    });
  }
}
