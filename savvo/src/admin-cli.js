const {one,openDatabase,initialize} = require('./db');
const domain = require('./domain');

async function createAdmin(db,rawEmail,rawPassword) {
  const email=domain.email({email:rawEmail});
  const password=domain.password({password:rawPassword});
  const existing=await one(db,'SELECT role FROM accounts WHERE email=$1',[email]);
  if (existing && existing.role!=='admin') throw new Error('That email already belongs to a merchant.');
  const hashed=await domain.hashPassword(password);
  await db.transaction(async tx=>{
    const account=await one(tx,`INSERT INTO accounts(id,email,role,password_hash) VALUES($1,$2,'admin',$3)
      ON CONFLICT(email) DO UPDATE SET password_hash=EXCLUDED.password_hash WHERE accounts.role='admin' RETURNING id`,
    [domain.id(),email,hashed]);
    if (!account) throw new Error('That email already belongs to a merchant.');
    await tx.query('DELETE FROM sessions WHERE account_id=$1',[account.id]);
  });
}
if (require.main===module) {
  (async()=>{
    const db=await openDatabase({url:process.env.DATABASE_URL,directory:process.env.SAVVO_DB_DIR});
    try {
      await initialize(db);
      await createAdmin(db,process.env.ADMIN_EMAIL,process.env.ADMIN_PASSWORD);
      console.log('Savvo administrator configured.');
    } finally {await db.close();}
  })().catch(error=>{console.error(error.message);process.exitCode=1;});
}
module.exports = {createAdmin};
