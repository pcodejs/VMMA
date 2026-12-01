const { config, RegistrationError, requestBody, sendError } = require('../lib/registration');
const { lookupDiscountCode } = require('../lib/discount');

module.exports = async function discount(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  try {
    const body = requestBody(req, 4000);
    if (!config.partnerCodesEnabled) throw new RegistrationError('Mã đối tác đang tạm ngừng áp dụng. Vui lòng xóa mã để tiếp tục với giá vé hiện tại.');
    const match = lookupDiscountCode(body?.code);
    if (!match) throw new RegistrationError('Mã đối tác không hợp lệ hoặc đã hết hiệu lực.');
    res.status(200).json({
      valid: true,
      code: match.code,
      partner: match.partner,
      message: `Cảm ơn bạn! Mã đối tác đã được ghi nhận.\n${match.code} — ${match.partner}\nPhí tham dự được tính theo chương trình bạn lựa chọn.`
    });
  } catch (error) { sendError(res, error); }
};
