const PDFDocument = require('pdfkit');
const QRCode = require('qrcode');
const { offers } = require('../data/pb-aguzao-demo');
const demoIds = new Set(offers.map(offer=>offer.id));

function clean(text,limit) {
  return typeof text==='string' ? text.trim().replace(/[\u0000-\u001f\u007f]/g,' ').slice(0,limit) : '';
}

function downloadList(req,res) {
  const items = req.body?.items;
  if (!req.is('application/json') || !Array.isArray(items) || items.length<1 || items.length>100) {
    return res.sendStatus(400);
  }
  const rows = items.map(item=>({name:clean(item?.name,100),note:clean(item?.note,180),checked:item?.checked===true}))
    .filter(item=>item.name);
  if (!rows.length) return res.sendStatus(400);
  res.set('Cache-Control','private, no-store').attachment('mi-libreta-bori-aguzao.pdf').type('application/pdf');
  const pdf = new PDFDocument({size:'LETTER', margin:48,info:{Title:'Mi libreta de compra · Bori-Aguza’o'}});
  pdf.pipe(res);
  pdf.font('Helvetica-Bold').fontSize(24).fillColor('#14382e').text('Mi libreta de compra');
  pdf.font('Helvetica').fontSize(11).text('Bori-Aguza’o · Planeta Boricua').moveDown(1.4);
  for (const item of rows) {
    if (pdf.y>680) pdf.addPage();
    pdf.font('Helvetica').fillColor('#193127').fontSize(12).text((item.checked?'[x] ':'[   ] ')+item.name);
    if (item.note) pdf.fontSize(9).fillColor('#43594f').text(item.note,{indent:18});
    pdf.moveDown(.65);
  }
  pdf.end();
}

async function downloadDemoQr(req,res) {
  const {id} = req.params;
  if (!demoIds.has(id)) return res.sendStatus(404);
  const url = 'https://www.masboricuaqueunmofongo.com/bori-aguzao?vista=2036&oferta='+id+'#ofertas-demo';
  const bytes = await QRCode.toBuffer(url,{width:420,margin:4,errorCorrectionLevel:'M'});
  res.set('Cache-Control','public, max-age=86400').attachment('bori-aguzao-demo-'+id+'.png').type('image/png').send(bytes);
}

module.exports = { downloadList, downloadDemoQr };
