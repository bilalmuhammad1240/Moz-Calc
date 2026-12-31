/** Excel mínimo: um zip sem compressão com uma folha. number = célula numérica, string = texto. */
const enc = new TextEncoder();
const crc = (d: Uint8Array) => {
  let c = ~0;
  for (const b of d) { c ^= b; for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1)); }
  return ~c >>> 0;
};
const esc = (s: string) => s.replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function zip(files: [string, string][]) {
  const parts: Uint8Array[] = [], dir: Uint8Array[] = [];
  let offset = 0;
  const head = (size: number, fill: (v: DataView) => void) => { const b = new Uint8Array(size); fill(new DataView(b.buffer)); return b; };
  for (const [name, text] of files) {
    const n = enc.encode(name), d = enc.encode(text), sum = crc(d);
    const common = (v: DataView, at: number) => {
      v.setUint32(at + 10, sum, true); v.setUint32(at + 14, d.length, true); v.setUint32(at + 18, d.length, true); v.setUint16(at + 22, n.length, true);
    };
    parts.push(head(30, (v) => { v.setUint32(0, 0x04034b50, true); v.setUint16(4, 20, true); common(v, 4); }), n, d);
    dir.push(head(46, (v) => { v.setUint32(0, 0x02014b50, true); v.setUint16(4, 20, true); v.setUint16(6, 20, true); common(v, 6); v.setUint32(42, offset, true); }), n);
    offset += 30 + n.length + d.length;
  }
  const size = dir.reduce((t, b) => t + b.length, 0);
  const end = head(22, (v) => { v.setUint32(0, 0x06054b50, true); v.setUint16(8, files.length, true); v.setUint16(10, files.length, true); v.setUint32(12, size, true); v.setUint32(16, offset, true); });
  const all = [...parts, ...dir, end];
  const out = new Uint8Array(all.reduce((t, b) => t + b.length, 0));
  all.reduce((at, b) => { out.set(b, at); return at + b.length; }, 0);
  return out;
}

export function xlsx(rows: (string | { number: string })[][]) {
  const sheet = rows.map((r) => `<row>${r.map((c) => typeof c === 'string'
    ? `<c t="inlineStr"><is><t>${esc(c)}</t></is></c>` : `<c><v>${c.number}</v></c>`).join('')}</row>`).join('');
  const x = '<?xml version="1.0" encoding="UTF-8"?>';
  const pkg = 'http://schemas.openxmlformats.org/package/2006';
  const doc = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const main = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
  const type = 'application/vnd.openxmlformats-officedocument.spreadsheetml';
  return zip([
    ['[Content_Types].xml', `${x}<Types xmlns="${pkg}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/xl/workbook.xml" ContentType="${type}.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="${type}.worksheet+xml"/></Types>`],
    ['_rels/.rels', `${x}<Relationships xmlns="${pkg}/relationships"><Relationship Id="r1" Type="${doc}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ['xl/workbook.xml', `${x}<workbook xmlns="${main}" xmlns:r="${doc}"><sheets><sheet name="Mizan" sheetId="1" r:id="r1"/></sheets></workbook>`],
    ['xl/_rels/workbook.xml.rels', `${x}<Relationships xmlns="${pkg}/relationships"><Relationship Id="r1" Type="${doc}/worksheet" Target="worksheets/sheet1.xml"/></Relationships>`],
    ['xl/worksheets/sheet1.xml', `${x}<worksheet xmlns="${main}"><sheetData>${sheet}</sheetData></worksheet>`],
  ]);
}
