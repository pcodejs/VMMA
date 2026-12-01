const { validateRegistration, getLarkContext, requestBody, sendError } = require('../lib/registration');
const { MAX_REQUEST_BYTES, validateRequestId, validateImage, uploadReceipt } = require('../lib/receipt');

module.exports = async function portrait(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  try {
    const body = requestBody(req, MAX_REQUEST_BYTES);
    const data = validateRegistration(body);
    const requestId = validateRequestId(body.requestId);
    let image;
    try { image = validateImage(body.portrait); }
    catch (error) { error.message = error.message.replaceAll('biên lai', 'cá nhân'); throw error; }
    const context = await getLarkContext();
    const portraitHandle = await uploadReceipt(image, context, requestId, data, 'portrait');
    res.status(200).json({ portraitHandle });
  } catch (error) { sendError(res, error); }
};
