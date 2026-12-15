const commercialUrl = 'https://asksavvo.com/';
const savingsPath = '/ahorro-local';
function legacySavings(pathname, originalUrl) {
  return savingsPath + pathname + new URL(originalUrl,'https://www.masboricuaqueunmofongo.com').search;
}
module.exports = {commercialUrl,savingsPath,legacySavings};
