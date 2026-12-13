window.print = () => Android.print();
window.open = url => Android.open(url);
document.querySelector('#exp').onclick = () => Android.save(JSON.stringify(jobs));

function receipt() {
  const W = 384, c = document.createElement('canvas'), x = c.getContext('2d'), ops = [];
  let y = 8;
  const font = (size, bold) => (bold ? 'bold ' : '') + size + 'px sans-serif';
  function text(str, size = 24, bold = false, center = false) {
    x.font = font(size, bold);
    for (const para of String(str).split('\n')) {
      let line = '';
      const put = t => {
        const at = y + size;
        ops.push(() => { x.font = font(size, bold); x.textAlign = center ? 'center' : 'left'; x.fillText(t, center ? W / 2 : 0, at); });
        y += Math.round(size * 1.3);
      };
      for (const ch of para) {
        if (x.measureText(line + ch).width > W) {
          const cut = line.lastIndexOf(' ');
          if (cut > 0) { put(line.slice(0, cut)); line = line.slice(cut + 1) + ch; }
          else { put(line); line = ch; }
        } else line += ch;
      }
      put(line);
    }
  }
  function pair(a, b, size = 24, bold = false) {
    x.font = font(size, bold);
    if (x.measureText(a + '  ' + b).width > W) { text(a, size, bold); a = ''; }
    const at = y + size;
    ops.push(() => { x.font = font(size, bold); x.textAlign = 'left'; x.fillText(a, 0, at); x.textAlign = 'right'; x.fillText(b, W, at); });
    y += Math.round(size * 1.3);
  }
  const rule = () => { const at = y + 6; ops.push(() => x.fillRect(0, at, W, 2)); y += 16; };
  const field = (label, value) => { if (value) text(label + ': ' + value); };
  const s = sums();

  text(set.name || 'Smart Tech', 34, true, true);
  if (set.info) text(set.info, 22, false, true);
  rule();
  text('JOB CARD ' + $('#no').textContent, 28, true, true);
  field('Date', f.date.value); field('Status', f.status.value);
  if (f.priority.value !== 'Normal') field('Priority', f.priority.value);
  field('Due', f.due.value);
  rule();
  field('Client', f.client.value); field('Phone', f.phone.value); field('Address', f.address.value);
  for (const [label, v] of [['Job requested', f.job.value], ['Work done', f.work.value]])
    if (v) { rule(); text(label, 24, true); text(v); }
  rule();
  for (const p of parts().filter(p => p.n || p.q || p.p)) {
    text(p.n || 'Part');
    pair('  ' + (+p.q || 0) + ' x ' + money(+p.p || 0), money((+p.q || 0) * (+p.p || 0)));
  }
  if (+f.labour.value) pair('Labour', money(+f.labour.value));
  pair('Subtotal', money(s.sub));
  if (s.tax) pair('Tax ' + f.tax.value + '%', money(s.tax));
  pair('TOTAL', money(s.t), 30, true);
  if (+f.deposit.value) pair('Deposit', money(+f.deposit.value));
  pair('Balance due', money(s.bal), 26, true);
  rule();
  field('Technician', f.tech.value);
  text('Client signature:');
  if (signed) { const at = y; ops.push(() => x.drawImage(cv, 0, at, W, 90)); y += 90; }
  else y += 70;
  rule();

  c.width = W; c.height = y + 8;
  x.fillStyle = '#fff'; x.fillRect(0, 0, W, c.height);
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
          if (d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11 < 160) byte |= 128 >> bit;
        }
        out.push(byte);
      }
  }
  out.push(27, 100, 4);
  let bin = '';
  for (const b of out) bin += String.fromCharCode(b);
  return btoa(bin);
}

const thermal = document.createElement('button');
thermal.type = 'button';
thermal.className = 'main';
thermal.textContent = 'Print 58mm receipt';
thermal.onclick = () => Printer.thermal(escpos(receipt()));
document.querySelector('#print').before(thermal);
