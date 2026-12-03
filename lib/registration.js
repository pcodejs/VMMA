const config = require('../registration-config');
const { lookupDiscountCode } = require('./discount');

class RegistrationError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

function validateRegistration(input, requirePayment = false) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new RegistrationError('Thông tin đăng ký không hợp lệ.');
  const data = {};
  for (const [key, label] of Object.entries({ name: 'Họ và tên', phone: 'Số điện thoại', email: 'Email công việc', company: 'Công ty / Tổ chức', title: 'Chức danh' })) {
    if (typeof input[key] !== 'string' || !input[key].trim() || input[key].trim().length > 200) throw new RegistrationError(`Vui lòng kiểm tra ${label.toLowerCase()}.`);
    data[key] = input[key].trim().replace(/\s+/g, ' ');
  }
  data.phone = data.phone.replace(/[\s().-]/g, '');
  if (!/^(?:\+?[1-9]\d{7,14}|0\d{8,10})$/.test(data.phone)) throw new RegistrationError('Số điện thoại chưa đúng định dạng.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) throw new RegistrationError('Email công việc chưa đúng định dạng.');
  for (const [key, choices] of Object.entries({ companySize: config.companySizes, stage: config.stages, industry: config.industries, quantity: config.quantities })) {
    if (!choices.includes(input[key])) throw new RegistrationError('Vui lòng chọn đầy đủ thông tin doanh nghiệp và số lượng vé.');
    data[key] = input[key];
  }
  data.industryOther = data.industry === 'Khác' && typeof input.industryOther === 'string' ? input.industryOther.trim() : '';
  if (data.industry === 'Khác' && (!data.industryOther || data.industryOther.length > 200)) throw new RegistrationError('Vui lòng nhập lĩnh vực hoạt động của bạn, tối đa 200 ký tự.');
  if (!Array.isArray(input.connections) || !input.connections.length || input.connections.some(value => !config.connections.includes(value))) throw new RegistrationError('Vui lòng chọn doanh nghiệp bạn muốn kết nối.');
  data.connections = [...new Set(input.connections)];
  data.connectionsOther = data.connections.includes('Khác') && typeof input.connectionsOther === 'string' ? input.connectionsOther.trim() : '';
  if (data.connections.includes('Khác') && (!data.connectionsOther || data.connectionsOther.length > 200)) throw new RegistrationError('Vui lòng nhập doanh nghiệp bạn muốn kết nối, tối đa 200 ký tự.');
  if (!['paid', 'guest'].includes(input.attendeeType)) throw new RegistrationError('Vui lòng chọn hình thức tham dự.');
  data.attendeeType = input.attendeeType;
  const program = config.programs.find(choice => choice.value === input.program);
  if (!program) throw new RegistrationError('Vui lòng chọn phần chương trình bạn muốn tham dự.');
  data.program = program.value;
  data.invoiceType = input.invoiceType ?? 'Không';
  if (!config.invoiceTypes.includes(data.invoiceType)) throw new RegistrationError('Vui lòng chọn yêu cầu xuất hóa đơn VAT.');
  if (!config.privacyConsents.includes(input.privacyConsent)) throw new RegistrationError('Vui lòng chọn phạm vi đồng ý xử lý thông tin cá nhân trong biểu mẫu đăng ký.');
  data.privacyConsent = input.privacyConsent;
  const submittedDiscountCode = typeof input.inviteCode === 'string' ? input.inviteCode.trim() : '';
  if (submittedDiscountCode && !config.partnerCodesEnabled) throw new RegistrationError('Mã đối tác đang tạm ngừng áp dụng. Vui lòng xóa mã để tiếp tục với giá vé hiện tại.');
  if (submittedDiscountCode.length > 100) throw new RegistrationError('Mã đối tác quá dài.');
  const discount = submittedDiscountCode ? lookupDiscountCode(submittedDiscountCode) : null;
  if (submittedDiscountCode && !discount) throw new RegistrationError('Mã đối tác không hợp lệ hoặc đã hết hiệu lực.');
  data.discount = discount;
  data.inviteCode = discount ? `Mã đối tác: ${discount.code} · Đơn vị: ${discount.partner}` : '';
  data.companions = '';
  if (data.quantity !== config.quantities[0]) {
    if (typeof input.companions !== 'string' || !input.companions.trim() || input.companions.trim().length > 2000) {
      throw new RegistrationError('Vui lòng điền danh sách người đăng kí cùng bạn, tối đa 2.000 ký tự.');
    }
    data.companions = input.companions.trim();
  }
  const invoiceInfo = input.invoiceInfo ?? '';
  if (typeof invoiceInfo !== 'string' || invoiceInfo.trim().length > 2000) throw new RegistrationError('Vui lòng kiểm tra thông tin xuất hóa đơn VAT, tối đa 2.000 ký tự.');
  const invoiceFields = {};
  for (const key of ['invoiceTaxCode', 'invoiceName', 'invoiceAddress', 'invoiceEmail']) {
    const value = input[key] ?? '';
    if (typeof value !== 'string' || value.length > 1000) throw new RegistrationError('Vui lòng kiểm tra thông tin xuất hóa đơn VAT.');
    invoiceFields[key] = value.trim();
  }
  invoiceFields.invoiceTaxCode = invoiceFields.invoiceTaxCode.replace(/[\s-]/g, '');
  if (data.invoiceType !== 'Không' && (!invoiceFields.invoiceName || !invoiceFields.invoiceAddress)) throw new RegistrationError('Vui lòng điền tên và địa chỉ xuất hóa đơn VAT.');
  if (data.invoiceType === config.invoiceTypes[0] && !invoiceFields.invoiceTaxCode) throw new RegistrationError('Vui lòng nhập mã số thuế doanh nghiệp để xuất hóa đơn công ty.');
  if (invoiceFields.invoiceTaxCode && !/^(?:\d{10}|\d{13})$/.test(invoiceFields.invoiceTaxCode)) throw new RegistrationError('Mã số thuế doanh nghiệp cần gồm 10 số hoặc 13 số.');
  if (invoiceFields.invoiceTaxCode && (!invoiceFields.invoiceName || !invoiceFields.invoiceAddress)) throw new RegistrationError('Vui lòng điền tên doanh nghiệp và địa chỉ xuất hóa đơn VAT.');
  if (invoiceFields.invoiceEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(invoiceFields.invoiceEmail)) throw new RegistrationError('Email nhận hóa đơn chưa đúng định dạng.');
  const invoiceLabels = { invoiceTaxCode: 'Mã số thuế', invoiceName: 'Tên đơn vị', invoiceAddress: 'Địa chỉ', invoiceEmail: 'Email nhận hóa đơn' };
  const invoiceLines = Object.entries(invoiceLabels).filter(([key]) => invoiceFields[key]).map(([key, label]) => `${label}: ${invoiceFields[key]}`);
  data.invoiceInfo = [...invoiceLines, invoiceInfo.trim()].filter(Boolean).join('\n');
  if (data.invoiceInfo.length > 2000) throw new RegistrationError('Thông tin xuất hóa đơn VAT quá dài, vui lòng rút gọn còn tối đa 2.000 ký tự.');
  data.isFreeForum = program.price === 0;
  // Forum admission is free for everyone; it is not a guest exemption.
  if (data.isFreeForum) data.attendeeType = 'paid';
  const unitPrice = program.price;
  data.amount = data.attendeeType === 'guest' ? 0 : (config.quantities.indexOf(data.quantity) + 1) * unitPrice;
  data.unitPrice = unitPrice;
  data.payment = data.isFreeForum ? config.paymentLabels.forum : data.attendeeType === 'guest' ? config.paymentLabels.guest : config.paymentLabels.paid;
  data.reviewStatus = data.isFreeForum ? 'pending_forum_review' : data.attendeeType === 'guest' ? 'pending_guest_review' : 'pending_payment_review';
  if (requirePayment && data.amount > 0 && input.paymentConfirmed !== true) throw new RegistrationError('Vui lòng xác nhận đã chuyển khoản trước khi gửi đăng ký.');
  const transferName = data.name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D');
  if (data.amount > 0 && !/^[\x20-\x7e]+$/.test(transferName)) throw new RegistrationError('Vui lòng nhập họ tên bằng chữ Latin để tạo nội dung chuyển khoản.');
  const memoName = transferName.replace(/[^A-Za-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
  const memoPhone = data.phone.replace(/\D/g, '');
  data.memo = `${memoName} ${memoPhone} SK1312`;
  if (data.amount > 0 && data.memo.length > 50) throw new RegistrationError('Họ tên và số điện thoại vượt giới hạn 50 ký tự của nội dung chuyển khoản. Vui lòng liên hệ Ban Tổ chức.');
  return data;
}

let tokenCache;
let fieldsCache;

async function larkRequest(path, options = {}) {
  const response = await fetch(`https://open.larksuite.com/open-apis/${path}`, { ...options, signal: AbortSignal.timeout(15000) });
  const result = await response.json();
  if (!response.ok || result.code !== 0) {
    const error = new RegistrationError('Kênh đăng ký đang gặp gián đoạn. Vui lòng thử lại hoặc liên hệ Ban Tổ chức.', 502);
    error.upstreamCode = result.code;
    throw error;
  }
  return result;
}

async function getLarkContext({ refreshFields = false } = {}) {
  const { LARK_APP_ID, LARK_APP_SECRET, LARK_BASE_TOKEN, LARK_TABLE_ID } = process.env;
  if (![LARK_APP_ID, LARK_APP_SECRET, LARK_BASE_TOKEN, LARK_TABLE_ID].every(Boolean)) throw new RegistrationError('Kênh đăng ký đang được kết nối. Vui lòng liên hệ Ban Tổ chức qua 0913.989.365.', 503);
  if (!tokenCache || tokenCache.expires < Date.now()) {
    const result = await larkRequest('auth/v3/tenant_access_token/internal', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ app_id: LARK_APP_ID, app_secret: LARK_APP_SECRET })
    });
    tokenCache = { value: result.tenant_access_token, expires: Date.now() + (result.expire - 120) * 1000 };
  }
  const tablePath = `bitable/v1/apps/${encodeURIComponent(LARK_BASE_TOKEN)}/tables/${encodeURIComponent(LARK_TABLE_ID)}`;
  const headers = { Authorization: `Bearer ${tokenCache.value}`, 'Content-Type': 'application/json' };
  if (refreshFields || !fieldsCache || fieldsCache.expires < Date.now() || fieldsCache.path !== tablePath) {
    const fields = [];
    let pageToken = '';
    do {
      const query = new URLSearchParams({ page_size: '100' });
      if (pageToken) query.set('page_token', pageToken);
      const result = await larkRequest(`${tablePath}/fields?${query}`, { headers });
      fields.push(...result.data.items);
      pageToken = result.data.has_more ? result.data.page_token : '';
    } while (pageToken);
    fieldsCache = { fields, path: tablePath, expires: Date.now() + 300000 };
  }
  for (const fieldId of Object.values(config.fieldIds)) {
    if (!fieldsCache.fields.some(field => field.field_id === fieldId)) throw new RegistrationError('Biểu mẫu vừa được cập nhật. Vui lòng liên hệ Ban Tổ chức để hoàn tất đăng ký.', 503);
  }
  const expectedChoices = {
    companySize: config.companySizes, stage: config.stages, industry: config.industries,
    connections: config.connections, quantity: config.quantities, program: config.programs.map(choice => choice.value), invoiceType: config.invoiceTypes,
    payment: [config.paymentLabels.paid, config.legacyGuestPaymentLabel], privacyConsent: config.privacyConsents
  };
  for (const [key, choices] of Object.entries(expectedChoices)) {
    const field = fieldsCache.fields.find(item => item.field_id === config.fieldIds[key]);
    const options = field.property?.options?.map(option => option.name);
    // Optional review choices are checked again for the selected route before any QR or write.
    const allowed = key === 'payment' ? [...choices, config.paymentLabels.guest, config.paymentLabels.forum, config.paymentLabels.bulk] : choices;
    if (!options || options.some(option => !allowed.includes(option)) || choices.some(choice => !options.includes(choice))) {
      throw new RegistrationError('Biểu mẫu đăng ký đang được cập nhật. Vui lòng quay lại sau hoặc liên hệ Ban Tổ chức qua 0913.989.365.', 503);
    }
  }
  const receiptField = fieldsCache.fields.find(field => field.field_id === config.receiptFieldId && field.type === 17);
  if (!receiptField) throw new RegistrationError('Mục biên lai vừa được cập nhật. Vui lòng liên hệ Ban Tổ chức để hoàn tất đăng ký.', 503);
  const portraitField = fieldsCache.fields.find(field => field.field_id === config.portraitFieldId && field.type === 17);
  if (!portraitField) throw new RegistrationError('Mục ảnh cá nhân vừa được cập nhật. Vui lòng liên hệ Ban Tổ chức.', 503);
  return { headers, tablePath, fields: fieldsCache.fields, receiptField, portraitField };
}

function recordFields(data, schema) {
  const fields = {};
  for (const [key, fieldId] of Object.entries(config.fieldIds)) {
    const field = schema.find(item => item.field_id === fieldId);
    let value = data[key];
    if (value === '') continue;
    // Base creates new single-select options on record creation. Only these two
    // server-owned review statuses may be introduced; all other choices stay strict.
    const newReviewStatus = key === 'payment' && [config.paymentLabels.forum, config.paymentLabels.guest].includes(value);
    if (field.type === 3 && !newReviewStatus && !field.property?.options?.some(option => option.name === value)) throw new RegistrationError('Biểu mẫu đăng ký đang được cập nhật. Vui lòng quay lại sau hoặc liên hệ Ban Tổ chức qua 0913.989.365.', 503);
    if (field.type === 4 && !Array.isArray(value)) value = [value];
    if (field.type !== 4 && Array.isArray(value)) {
      if (field.type === 1) value = value.join('\n');
      else if (value.length === 1) value = value[0];
      else throw new RegistrationError('Lựa chọn đăng ký chưa khớp cấu hình Lark. Vui lòng liên hệ Ban Tổ chức.', 503);
    }
    fields[field.field_name] = value;
  }
  return fields;
}

function requestBody(req, maxBytes = 32000) {
  if (req.method !== 'POST') throw new RegistrationError('Phương thức không được hỗ trợ.', 405);
  const origin = req.headers.origin;
  if (origin) {
    let originHost;
    try { originHost = new URL(origin).host; } catch { throw new RegistrationError('Nguồn gửi biểu mẫu không hợp lệ.', 403); }
    if (originHost !== req.headers.host) throw new RegistrationError('Nguồn gửi biểu mẫu không hợp lệ.', 403);
  }
  if (!req.headers['content-type']?.includes('application/json')) throw new RegistrationError('Định dạng dữ liệu không hợp lệ.', 415);
  let body = req.body;
  if (typeof body === 'string') {
    if (Buffer.byteLength(body) > maxBytes) throw new RegistrationError('Thông tin đăng ký quá dài.', 413);
    try { body = JSON.parse(body); } catch { throw new RegistrationError('Thông tin đăng ký không hợp lệ.'); }
  }
  if (Buffer.byteLength(JSON.stringify(body || {})) > maxBytes) throw new RegistrationError('Thông tin đăng ký quá dài.', 413);
  return body;
}

function sendError(res, error) {
  console.error('registration_error', { status: error.status || 500, upstreamCode: error.upstreamCode });
  res.status(error.status || 500).json({ error: error.status ? error.message : 'Kết nối đang gián đoạn. Vui lòng thử lại hoặc liên hệ Ban Tổ chức.' });
}

module.exports = { config, RegistrationError, validateRegistration, getLarkContext, larkRequest, recordFields, requestBody, sendError };
