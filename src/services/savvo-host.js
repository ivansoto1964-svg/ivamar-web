const path = require('node:path');
const {openDatabase,initialize} = require('../../savvo/src/db');
const {createApp} = require('../../savvo/src/app');

function mountSavvo({isPBAdmin}) {
  const render = process.env.RENDER === 'true' || Boolean(process.env.RENDER_EXTERNAL_URL);
  const origin = render ? 'https://www.masboricuaqueunmofongo.com' : 'http://localhost:'+(process.env.PORT || 4000);
  const allowedHosts = new Set(['www.masboricuaqueunmofongo.com','masboricuaqueunmofongo.com']);
  const directory = process.env.SAVVO_DB_DIR || (render ? '/data/savvo' : path.resolve('.savvo-host-data'));
  let pending;

  async function initializeSavvo() {
    const db = await openDatabase({directory});
    try {
      await initialize(db);
      return createApp({db,base:'/savvo',origin,trustProxy:render?1:false,canBootstrap:isPBAdmin});
    } catch (error) {
      await db.close().catch(() => {});
      throw error;
    }
  }

  return async (req,res,next) => {
    if (render && !allowedHosts.has(req.hostname?.toLowerCase())) return next();
    try {
      pending ||= initializeSavvo();
      const app = await pending;
      return app(req,res,next);
    } catch (error) {
      pending = undefined;
      console.error('[savvo] initialization:',error.code || error.name);
      return res.status(503).set('Cache-Control','no-store').type('text').send('Savvo no está disponible temporalmente. / Savvo is temporarily unavailable.');
    }
  };
}

module.exports = {mountSavvo};
