import { calcNilaiRdm, getPredikatDeskripsi } from './format';
import type { NilaiLingkupMateri, Semester } from '../types/database';

export interface RdmLmColumn {
  id: string;
  kode: string;
  nama: string;
}

export interface RdmExportRow {
  nis: string;
  nisn: string;
  nama: string;
  lmValues: Record<string, number | null>;
  sas: number | null;
  catatan: string;
}

export interface RdmExportMeta {
  namaMadrasah: string;
  tahunAjaran: string;
  semester: Semester;
  mapel: string;
  kelas: string;
  guruNama: string;
}

function escapeXml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function sanitizeFilePart(raw: string): string {
  return (raw || 'data')
    .trim()
    .replace(/[^\w.-]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

function colIndexToLetters(idx: number): string {
  let n = idx + 1;
  let out = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    out = String.fromCharCode(65 + rem) + out;
    n = Math.floor((n - 1) / 26);
  }
  return out;
}

function xmlStringCell(ref: string, value: string, styleIdx = 0): string {
  return `<c r="${ref}" t="inlineStr" s="${styleIdx}"><is><t xml:space="preserve">${escapeXml(
    value
  )}</t></is></c>`;
}

function xmlNumberCell(ref: string, value: number, styleIdx = 0): string {
  return `<c r="${ref}" t="n" s="${styleIdx}"><v>${value}</v></c>`;
}

// Tabel CRC32 untuk ZIP STORE (tanpa dependensi eksternal)
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function writeUint16(view: DataView, offset: number, val: number): void {
  view.setUint16(offset, val, true);
}

function writeUint32(view: DataView, offset: number, val: number): void {
  view.setUint32(offset, val >>> 0, true);
}

function createZipStore(files: Array<{ name: string; content: string }>): Uint8Array {
  const encoder = new TextEncoder();
  const entries = files.map((f) => {
    const nameBytes = encoder.encode(f.name);
    const dataBytes = encoder.encode(f.content);
    return {
      nameBytes,
      dataBytes,
      crc: crc32(dataBytes),
      offset: 0,
    };
  });

  let localSize = 0;
  for (const e of entries) {
    e.offset = localSize;
    localSize += 30 + e.nameBytes.length + e.dataBytes.length;
  }

  let centralSize = 0;
  for (const e of entries) {
    centralSize += 46 + e.nameBytes.length;
  }

  const totalSize = localSize + centralSize + 22;
  const out = new Uint8Array(totalSize);
  const view = new DataView(out.buffer);

  let pos = 0;
  for (const e of entries) {
    writeUint32(view, pos, 0x04034b50); // Local file header signature
    writeUint16(view, pos + 4, 20); // Version needed
    writeUint16(view, pos + 6, 0); // Flags
    writeUint16(view, pos + 8, 0); // Method: STORE
    writeUint16(view, pos + 10, 0); // Mod time
    writeUint16(view, pos + 12, 0); // Mod date
    writeUint32(view, pos + 14, e.crc);
    writeUint32(view, pos + 18, e.dataBytes.length);
    writeUint32(view, pos + 22, e.dataBytes.length);
    writeUint16(view, pos + 26, e.nameBytes.length);
    writeUint16(view, pos + 28, 0); // Extra len
    out.set(e.nameBytes, pos + 30);
    out.set(e.dataBytes, pos + 30 + e.nameBytes.length);
    pos += 30 + e.nameBytes.length + e.dataBytes.length;
  }

  const centralOffset = pos;
  for (const e of entries) {
    writeUint32(view, pos, 0x02014b50); // Central directory header signature
    writeUint16(view, pos + 4, 20); // Version made by
    writeUint16(view, pos + 6, 20); // Version needed
    writeUint16(view, pos + 8, 0); // Flags
    writeUint16(view, pos + 10, 0); // Method: STORE
    writeUint16(view, pos + 12, 0);
    writeUint16(view, pos + 14, 0);
    writeUint32(view, pos + 16, e.crc);
    writeUint32(view, pos + 20, e.dataBytes.length);
    writeUint32(view, pos + 24, e.dataBytes.length);
    writeUint16(view, pos + 28, e.nameBytes.length);
    writeUint16(view, pos + 30, 0); // Extra len
    writeUint16(view, pos + 32, 0); // Comment len
    writeUint16(view, pos + 34, 0); // Disk start
    writeUint16(view, pos + 36, 0); // Internal attrs
    writeUint32(view, pos + 38, 0); // External attrs
    writeUint32(view, pos + 42, e.offset);
    out.set(e.nameBytes, pos + 46);
    pos += 46 + e.nameBytes.length;
  }

  writeUint32(view, pos, 0x06054b50); // End of central directory
  writeUint16(view, pos + 4, 0);
  writeUint16(view, pos + 6, 0);
  writeUint16(view, pos + 8, entries.length);
  writeUint16(view, pos + 10, entries.length);
  writeUint32(view, pos + 12, centralSize);
  writeUint32(view, pos + 16, centralOffset);
  writeUint16(view, pos + 20, 0);

  return out;
}

/**
 * Membangun file Excel `.xlsx` asli (OpenXML) berformat RDM Kurikulum Merdeka.
 * Tanpa dependensi library eksternal agar ukuran bundle tetap ramping.
 */
export function buildRdmXlsx(
  meta: RdmExportMeta,
  lmColumns: RdmLmColumn[],
  rows: RdmExportRow[]
): Uint8Array {
  const headers = [
    'No',
    'NIS',
    'NISN',
    'Nama Siswa',
    ...lmColumns.map((c) => (c.nama && c.nama !== c.kode ? `${c.kode} (${c.nama})` : c.kode)),
    'Rata-rata LM',
    'SAS / PAS',
    'Nilai Akhir',
    'Predikat',
    'Catatan / Deskripsi',
  ];

  const colWidths = headers.map((h, i) => {
    if (i === 0) return 6;
    if (i === 1 || i === 2) return 14;
    if (i === 3) return 28;
    if (i === headers.length - 1) return 34;
    return Math.max(13, Math.min(24, h.length + 3));
  });

  const lastCol = colIndexToLetters(headers.length - 1);

  const xmlRows: string[] = [];
  const addMetaRow = (rowNum: number, cells: string[]) => {
    xmlRows.push(`<row r="${rowNum}">${cells.join('')}</row>`);
  };

  addMetaRow(1, [xmlStringCell('A1', `TEMPLATE NILAI RDM KURIKULUM MERDEKA - ${meta.namaMadrasah}`, 1)]);
  addMetaRow(2, [
    xmlStringCell('A2', `Mata Pelajaran: ${meta.mapel}`, 0),
    xmlStringCell('D2', `Kelas: ${meta.kelas}`, 0),
    xmlStringCell('F2', `Semester: ${meta.semester}`, 0),
  ]);
  addMetaRow(3, [
    xmlStringCell('A3', `Tahun Pelajaran: ${meta.tahunAjaran}`, 0),
    xmlStringCell('D3', `Guru Pengampu: ${meta.guruNama || '-'}`, 0),
  ]);

  // Baris 4 kosong pemisah, baris 5 header tabel
  const headerCells = headers.map((h, i) => xmlStringCell(`${colIndexToLetters(i)}5`, h, 2));
  xmlRows.push(`<row r="5" ht="26" customHeight="1">${headerCells.join('')}</row>`);

  rows.forEach((row, rIdx) => {
    const excelRow = 6 + rIdx;
    const lmItems: NilaiLingkupMateri[] = lmColumns.map((col) => ({
      id: col.id,
      kode: col.kode,
      nama: col.nama,
      nilai: row.lmValues[col.id] ?? null,
    }));
    const calc = calcNilaiRdm(lmItems, row.sas);
    const desc =
      row.catatan.trim() || (calc.hasScore ? getPredikatDeskripsi(calc.predikat, meta.mapel) : '');

    const cells: string[] = [
      xmlNumberCell(`A${excelRow}`, rIdx + 1, 3),
      xmlStringCell(`B${excelRow}`, row.nis, 3),
      xmlStringCell(`C${excelRow}`, row.nisn || '-', 3),
      xmlStringCell(`D${excelRow}`, row.nama, 3),
    ];

    lmColumns.forEach((col, cIdx) => {
      const ref = `${colIndexToLetters(4 + cIdx)}${excelRow}`;
      const val = row.lmValues[col.id];
      cells.push(typeof val === 'number' && !Number.isNaN(val) ? xmlNumberCell(ref, val, 4) : xmlStringCell(ref, '', 4));
    });

    const baseCol = 4 + lmColumns.length;
    cells.push(
      calc.avgLm !== null
        ? xmlNumberCell(`${colIndexToLetters(baseCol)}${excelRow}`, calc.avgLm, 4)
        : xmlStringCell(`${colIndexToLetters(baseCol)}${excelRow}`, '', 4)
    );
    cells.push(
      typeof row.sas === 'number' && !Number.isNaN(row.sas)
        ? xmlNumberCell(`${colIndexToLetters(baseCol + 1)}${excelRow}`, row.sas, 4)
        : xmlStringCell(`${colIndexToLetters(baseCol + 1)}${excelRow}`, '', 4)
    );
    cells.push(
      calc.hasScore
        ? xmlNumberCell(`${colIndexToLetters(baseCol + 2)}${excelRow}`, calc.nilaiAkhir, 5)
        : xmlStringCell(`${colIndexToLetters(baseCol + 2)}${excelRow}`, '', 5)
    );
    cells.push(xmlStringCell(`${colIndexToLetters(baseCol + 3)}${excelRow}`, calc.predikat, 3));
    cells.push(xmlStringCell(`${colIndexToLetters(baseCol + 4)}${excelRow}`, desc, 3));

    xmlRows.push(`<row r="${excelRow}">${cells.join('')}</row>`);
  });

  const colsXml = colWidths
    .map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`)
    .join('');

  const sheetXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <cols>${colsXml}</cols>
  <sheetData>${xmlRows.join('')}</sheetData>
  <mergeCells count="1"><mergeCell ref="A1:${lastCol}1"/></mergeCells>
</worksheet>`;

  const stylesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <fonts count="3">
    <font><sz val="11"/><name val="Calibri"/></font>
    <font><b/><sz val="13"/><name val="Calibri"/><color rgb="FF1E1B4B"/></font>
    <font><b/><sz val="11"/><name val="Calibri"/><color rgb="FFFFFFFF"/></font>
  </fonts>
  <fills count="4">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF5B47B0"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFEFEAFF"/></patternFill></fill>
  </fills>
  <borders count="2">
    <border><left/><right/><top/><bottom/><diagonal/></border>
    <border>
      <left style="thin"><color rgb="FFCBD5E1"/></left>
      <right style="thin"><color rgb="FFCBD5E1"/></right>
      <top style="thin"><color rgb="FFCBD5E1"/></top>
      <bottom style="thin"><color rgb="FFCBD5E1"/></bottom>
      <diagonal/>
    </border>
  </borders>
  <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
  <cellXfs count="6">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
    <xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0"/>
    <xf numFmtId="0" fontId="2" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>
    <xf numFmtId="2" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="2" fontId="1" fillId="3" borderId="1" xfId="0" applyNumberFormat="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
  </cellXfs>
</styleSheet>`;

  const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
</Types>`;

  const relsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`;

  const workbookXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets><sheet name="Nilai RDM" sheetId="1" r:id="rId1"/></sheets>
</workbook>`;

  const workbookRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`;

  return createZipStore([
    { name: '[Content_Types].xml', content: contentTypesXml },
    { name: '_rels/.rels', content: relsXml },
    { name: 'xl/workbook.xml', content: workbookXml },
    { name: 'xl/_rels/workbook.xml.rels', content: workbookRelsXml },
    { name: 'xl/styles.xml', content: stylesXml },
    { name: 'xl/worksheets/sheet1.xml', content: sheetXml },
  ]);
}

export function downloadRdmExcel(
  meta: RdmExportMeta,
  lmColumns: RdmLmColumn[],
  rows: RdmExportRow[]
): string {
  const bytes = buildRdmXlsx(meta, lmColumns, rows);
  const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const fileName = `RDM_${sanitizeFilePart(meta.mapel)}_${sanitizeFilePart(
    meta.kelas
  )}_${sanitizeFilePart(meta.semester)}_${sanitizeFilePart(meta.tahunAjaran)}.xlsx`;

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.click();
  URL.revokeObjectURL(url);
  return fileName;
}
