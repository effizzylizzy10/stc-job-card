window.print = () => Android.print();
window.open = url => Android.open(url);
document.querySelector('#exp').onclick = () => Android.save(JSON.stringify(jobs));

// IMEI and card fee fields. The card fee is counted like labour.
f.address.parentElement.insertAdjacentHTML('afterend', '<label>IMEI / serial number<input name="imei"></label>');
f.labour.parentElement.insertAdjacentHTML('beforebegin', '<label>Card fee<input name="cardfee" type="number" min="0" step="0.01"></label>');
const baseSums = sums;
sums = () => {
  const sub = baseSums().sub + (+f.cardfee.value || 0);
  const tax = sub * (+f.tax.value || 0) / 100, t = sub + tax;
  return { sub, tax, t, bal: t - (+f.deposit.value || 0) };
};
total();

// 58 mm paper prints 48 mm wide, which is 384 dots. M keeps ink off the edges.
function receipt() {
  const W = 384, M = 6, R = W - M, c = document.createElement('canvas'), x = c.getContext('2d'), ops = [];
  let y = 8;
  const font = (size, bold) => (bold ? '700 ' : '500 ') + size + 'px sans-serif';
  const step = size => Math.round(size * 1.3);
  const put = (str, size, bold, align, at) => ops.push(() => {
    x.font = font(size, bold);
    x.textAlign = align;
    x.fillText(str, align === 'left' ? M : align === 'right' ? R : W / 2, at);
  });
  function text(str, size = 24, bold = false, align = 'left') {
    x.font = font(size, bold);
    const next = t => { put(t, size, bold, align, y + size); y += step(size); };
    for (const para of String(str).split('\n')) {
      let line = '';
      for (const ch of para) {
        if (x.measureText(line + ch).width > R - M) {
          const cut = line.lastIndexOf(' ');
          if (cut > 0) { next(line.slice(0, cut)); line = line.slice(cut + 1) + ch; }
          else { next(line); line = ch; }
        } else line += ch;
      }
      next(line);
    }
  }
  function pair(a, b, size = 24, bold = false) {
    x.font = font(size, bold);
    if (x.measureText(a + '  ' + b).width > R - M) { text(a, size, bold); a = ''; }
    put(a, size, bold, 'left', y + size);
    put(b, size, bold, 'right', y + size);
    y += step(size);
  }
  const rule = () => { const at = y + 6; ops.push(() => x.fillRect(M, at, R - M, 2)); y += 16; };
  const field = (label, value) => { if (value) text(label + ': ' + value); };
  const cash = n => (set.cur || '') + n.toLocaleString('en-NG', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const day = v => v && new Date(v + 'T00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  const s = sums();

  text(set.name || 'Smart Tech', 32, true, 'center');
  if (set.info) text(set.info, 22, false, 'center');
  rule();
  text('Job card ' + $('#no').textContent, 28, true, 'center');
  field('Date', day(f.date.value));
  field('Status', f.status.value);
  if (f.priority.value !== 'Normal') field('Priority', f.priority.value);
  field('Due', day(f.due.value));
  rule();
  field('Client', f.client.value);
  field('Phone', f.phone.value);
  field('Address', f.address.value);
  field('IMEI/SN', f.imei.value);
  for (const [label, v] of [['Job requested', f.job.value], ['Work done', f.work.value]])
    if (v) { rule(); text(label, 24, true); text(v); }
  rule();
  for (const p of parts().filter(p => p.n || p.q || p.p)) {
    text(p.n || 'Part');
    pair('  ' + (+p.q || 0) + ' x ' + cash(+p.p || 0), cash((+p.q || 0) * (+p.p || 0)));
  }
  if (+f.cardfee.value) pair('Card fee', cash(+f.cardfee.value));
  if (+f.labour.value) pair('Labour', cash(+f.labour.value));
  pair('Subtotal', cash(s.sub));
  if (s.tax) pair('Tax ' + f.tax.value + '%', cash(s.tax));
  pair('Total', cash(s.t), 30, true);
  if (+f.deposit.value) pair('Deposit', cash(+f.deposit.value));
  pair('Balance due', cash(s.bal), 26, true);
  rule();
  field('Technician', f.tech.value);
  text('Client signature:');
  if (signed) {
    // Four offset copies thicken the pen line so it survives black and white printing.
    const at = y;
    ops.push(() => { for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) x.drawImage(cv, M + dx, at + dy, R - M - 1, 86); });
    y += 90;
  } else y += 70;
  rule();

  c.width = W;
  c.height = y + 8;
  x.fillStyle = '#fff';
  x.fillRect(0, 0, W, c.height);
  x.fillStyle = '#000';
  ops.forEach(op => op());
  return c;
}

function escpos(c) {
  const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
  const out = [27, 64];
  for (let top = 0; top < c.height; top += 128) {
    const h = Math.min(128, c.height - top);
    out.push(29, 118, 48, 0, 48, 0, h, 0);
    for (let row = top; row < top + h; row++)
      for (let col = 0; col < 48; col++) {
        let byte = 0;
        for (let bit = 0; bit < 8; bit++) {
          const i = (row * c.width + col * 8 + bit) * 4;
          if (d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11 < 175) byte |= 128 >> bit;
        }
        out.push(byte);
      }
  }
  out.push(27, 100, 4);
  let bin = '';
  for (const b of out) bin += String.fromCharCode(b);
  return btoa(bin);
}

const printButton = document.querySelector('#print');
printButton.textContent = 'Print job card (58mm)';
printButton.className = 'main';
printButton.onclick = () => Printer.thermal(escpos(receipt()));
const pdfButton = document.createElement('button');
pdfButton.type = 'button';
pdfButton.textContent = 'Save as PDF';
pdfButton.onclick = () => Android.print();
printButton.after(pdfButton);
