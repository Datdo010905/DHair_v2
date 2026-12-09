const express = require('express');
const { chat } = require('../controllers/hairAdvisorController');

// Giới hạn API công khai theo IP trong mỗi tiến trình, không lưu nội dung chat.
function createChatLimiter() {
  const visitors = new Map();
  return (req, res, next) => {
    const now = Date.now();
    for (const [ip, entry] of visitors) {
      if (entry.expires <= now) visitors.delete(ip);
    }
    const ip = req.ip;
    const entry = visitors.get(ip) || { count: 0, expires: now + 60000 };
    if (entry.count >= 10 || (!visitors.has(ip) && visitors.size >= 1000)) {
      res.set('Retry-After', '60');
      return res
        .status(429)
        .json({ success: false, message: 'Bạn vui lòng chờ một phút rồi gửi tiếp nhé.' });
    }
    entry.count++;
    visitors.set(ip, entry);
    next();
  };
}

const router = express.Router();
router.post('/chat', createChatLimiter(), chat);
module.exports = router;
module.exports.createChatLimiter = createChatLimiter;
