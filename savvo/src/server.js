const {createApp} = require('./app');
const {openDatabase,initialize,one} = require('./db');
const {createAdmin} = require('./admin-cli');

async function start() {
  const port = Number(process.env.PORT || 4100);
  const origin = new URL(process.env.PUBLIC_URL || process.env.RENDER_EXTERNAL_URL || 'http://localhost:'+port).origin;
  const runningOnRender = process.env.RENDER === 'true' || Boolean(process.env.RENDER_EXTERNAL_URL);
  if (runningOnRender && !process.env.DATABASE_URL) throw new Error('Configure DATABASE_URL for the separate Render deployment.');
  const db = await openDatabase({url:process.env.DATABASE_URL,directory:process.env.SAVVO_DB_DIR});
  await initialize(db);
  if (process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD && !await one(db,"SELECT 1 FROM accounts WHERE role='admin'")) {
    await createAdmin(db,process.env.ADMIN_EMAIL,process.env.ADMIN_PASSWORD);
  }
  const server=createApp({db,origin,trustProxy:runningOnRender?1:false}).listen(port,()=>console.log('Savvo listening on '+port));
  process.on('SIGTERM',()=>server.close(()=>db.close()));
}
if (require.main===module) start().catch(error=>{console.error(error.message);process.exitCode=1;});
module.exports = {start};
