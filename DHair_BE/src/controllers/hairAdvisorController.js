const { getHairAdvice } = require('../services/hairAdvisorService');

async function chat(req, res) {
  try {
    const data = await getHairAdvice(req.body?.messages);
    res.json({ success: true, data });
  } catch (error) {
    res
      .status(error.status || 500)
      .json({
        success: false,
        message: error.status ? error.message : 'Trợ lý gặp lỗi. Vui lòng thử lại.',
      });
  }
}

module.exports = { chat };
