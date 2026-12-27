/* =====================================================================
   Zero-Dependency Multi-Sheet XLSX & CSV Spreadsheet Exporter
   Produces valid OOXML (.xlsx) files readable by Microsoft Excel,
   Google Sheets, LibreOffice Calc, and Apple Numbers — works 100% offline.
   ===================================================================== */

const SpreadsheetExport = (() => {
  const encoder = new TextEncoder();

  // Precomputed CRC32 table for ZIP archive integrity
  const crcTable = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
    }
    crcTable[i] = c >>> 0;
  }

  function crc32(bytes) {
    let crc = 0xFFFFFFFF;
    for (let i = 0; i < bytes.length; i++) {
      crc = crcTable[(crc ^ bytes[i]) & 0xFF] ^ (crc >>> 8);
    }
    return (crc ^ 0xFFFFFFFF) >>> 0;
  }

  function escapeXml(str) {
    return String(str ?? '')
      .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');
  }

  function colIndexToLetter(idx) {
    let col = '';
    let n = idx + 1;
    while (n > 0) {
      const rem = (n - 1) % 26;
      col = String.fromCharCode(65 + rem) + col;
      n = Math.floor((n - 1) / 26);
    }
    return col;
  }

  function sanitizeSheetName(name, fallback) {
    const clean = String(name || fallback)
      .replace(/[\\/?*[\]:]/g, ' ')
      .trim()
      .slice(0, 31);
    return clean || fallback;
  }

  function buildWorksheetXml(sheet) {
    const { title, subtitle, headers, rows } = sheet;
    const colCount = Math.max(headers.length, 1);

    // Calculate column widths based on content
    const widths = headers.map((h, ci) => {
      let maxLen = String(h ?? '').length;
      for (const r of rows) {
        const len = String(r[ci] ?? '').length;
        if (len > maxLen) maxLen = len;
      }
      return Math.min(Math.max(maxLen + 4, 12), 46);
    });

    const colsXml = widths
      .map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`)
      .join('');

    let rowIdx = 1;
    const rowsXml = [];
    const mergeRefs = [];

    if (title) {
      const lastCol = colIndexToLetter(colCount - 1);
      rowsXml.push(
        `<row r="${rowIdx}" ht="26" customHeight="1">` +
        `<c r="A${rowIdx}" t="inlineStr" s="2"><is><t>${escapeXml(title)}</t></is></c>` +
        `</row>`
      );
      if (colCount > 1) mergeRefs.push(`A${rowIdx}:${lastCol}${rowIdx}`);
      rowIdx++;
    }

    if (subtitle) {
      const lastCol = colIndexToLetter(colCount - 1);
      rowsXml.push(
        `<row r="${rowIdx}" ht="18" customHeight="1">` +
        `<c r="A${rowIdx}" t="inlineStr" s="3"><is><t>${escapeXml(subtitle)}</t></is></c>` +
        `</row>`
      );
      if (colCount > 1) mergeRefs.push(`A${rowIdx}:${lastCol}${rowIdx}`);
      rowIdx++;
    }

    if (title || subtitle) {
      rowIdx++; // Blank spacer row
    }

    const headerRowNum = rowIdx;
    const headerCells = headers
      .map((h, ci) => {
        const ref = `${colIndexToLetter(ci)}${headerRowNum}`;
        return `<c r="${ref}" t="inlineStr" s="1"><is><t>${escapeXml(h)}</t></is></c>`;
      })
      .join('');
    rowsXml.push(`<row r="${headerRowNum}" ht="24" customHeight="1">${headerCells}</row>`);
    rowIdx++;

    rows.forEach((r, ri) => {
      const zebraStyle = ri % 2 === 1 ? 5 : 4;
      const cells = headers
        .map((_, ci) => {
          const val = r[ci];
          const ref = `${colIndexToLetter(ci)}${rowIdx}`;
          if (typeof val === 'number' && Number.isFinite(val)) {
            return `<c r="${ref}" s="${zebraStyle}"><v>${val}</v></c>`;
          }
          return `<c r="${ref}" t="inlineStr" s="${zebraStyle}"><is><t xml:space="preserve">${escapeXml(val ?? '')}</t></is></c>`;
        })
        .join('');
      rowsXml.push(`<row r="${rowIdx}" ht="20" customHeight="1">${cells}</row>`);
      rowIdx++;
    });

    const lastCol = colIndexToLetter(colCount - 1);
    const lastDataRow = Math.max(headerRowNum, rowIdx - 1);
    const mergeXml = mergeRefs.length
      ? `<mergeCells count="${mergeRefs.length}">${mergeRefs.map((m) => `<mergeCell ref="${m}"/>`).join('')}</mergeCells>`
      : '';

    return (
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
      `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
      `<sheetViews><sheetView workbookViewId="0"><pane ySplit="${headerRowNum}" topLeftCell="A${headerRowNum + 1}" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>` +
      `<cols>${colsXml}</cols>` +
      `<sheetData>${rowsXml.join('')}</sheetData>` +
      `<autoFilter ref="A${headerRowNum}:${lastCol}${lastDataRow}"/>` +
      mergeXml +
      `</worksheet>`
    );
  }

  function buildStylesXml() {
    // 0: default, 1: emerald header bold white, 2: title, 3: subtitle, 4: data cell, 5: zebra data cell
    return (
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
      `<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
      `<fonts count="4">` +
        `<font><sz val="10"/><name val="Calibri"/><color rgb="FF1B2421"/></font>` +
        `<font><b/><sz val="10"/><name val="Calibri"/><color rgb="FFFFFFFF"/></font>` +
        `<font><b/><sz val="14"/><name val="Calibri"/><color rgb="FF0D3530"/></font>` +
        `<font><i/><sz val="9"/><name val="Calibri"/><color rgb="FF52605C"/></font>` +
      `</fonts>` +
      `<fills count="4">` +
        `<fill><patternFill patternType="none"/></fill>` +
        `<fill><patternFill patternType="gray125"/></fill>` +
        `<fill><patternFill patternType="solid"><fgColor rgb="FF0D3530"/></patternFill></fill>` +
        `<fill><patternFill patternType="solid"><fgColor rgb="FFF4EFE6"/></patternFill></fill>` +
      `</fills>` +
      `<borders count="2">` +
        `<border><left/><right/><top/><bottom/><diagonal/></border>` +
        `<border>` +
          `<left style="thin"><color rgb="FFD9D0BF"/></left>` +
          `<right style="thin"><color rgb="FFD9D0BF"/></right>` +
          `<top style="thin"><color rgb="FFD9D0BF"/></top>` +
          `<bottom style="thin"><color rgb="FFD9D0BF"/></bottom>` +
          `<diagonal/>` +
        `</border>` +
      `</borders>` +
      `<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>` +
      `<cellXfs count="6">` +
        `<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>` +
        `<xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>` +
        `<xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment vertical="center"/></xf>` +
        `<xf numFmtId="0" fontId="3" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment vertical="center"/></xf>` +
        `<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>` +
        `<xf numFmtId="0" fontId="0" fillId="3" borderId="1" xfId="0" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>` +
      `</cellXfs>` +
      `</styleSheet>`
    );
  }

  function writeUint16(arr, offset, val) {
    arr[offset] = val & 0xFF;
    arr[offset + 1] = (val >>> 8) & 0xFF;
  }

  function writeUint32(arr, offset, val) {
    arr[offset] = val & 0xFF;
    arr[offset + 1] = (val >>> 8) & 0xFF;
    arr[offset + 2] = (val >>> 16) & 0xFF;
    arr[offset + 3] = (val >>> 24) & 0xFF;
  }

  function buildZip(files) {
    const localParts = [];
    const centralParts = [];
    let offset = 0;

    // DOS timestamp for current date
    const now = new Date();
    const dosTime = ((now.getHours() << 11) | (now.getMinutes() << 5) | (Math.floor(now.getSeconds() / 2))) & 0xFFFF;
    const dosDate = ((((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate())) & 0xFFFF;

    for (const file of files) {
      const nameBytes = encoder.encode(file.name);
      const dataBytes = encoder.encode(file.content);
      const crc = crc32(dataBytes);
      const size = dataBytes.length;

      // Local file header (30 bytes + name)
      const localHeader = new Uint8Array(30 + nameBytes.length);
      writeUint32(localHeader, 0, 0x04034B50);
      writeUint16(localHeader, 4, 20); // version needed
      writeUint16(localHeader, 6, 0x0800); // UTF-8 flag
      writeUint16(localHeader, 8, 0); // STORE
      writeUint16(localHeader, 10, dosTime);
      writeUint16(localHeader, 12, dosDate);
      writeUint32(localHeader, 14, crc);
      writeUint32(localHeader, 18, size);
      writeUint32(localHeader, 22, size);
      writeUint16(localHeader, 26, nameBytes.length);
      writeUint16(localHeader, 28, 0);
      localHeader.set(nameBytes, 30);

      localParts.push(localHeader, dataBytes);

      // Central directory header (46 bytes + name)
      const centralHeader = new Uint8Array(46 + nameBytes.length);
      writeUint32(centralHeader, 0, 0x02014B50);
      writeUint16(centralHeader, 4, 20); // version made by
      writeUint16(centralHeader, 6, 20); // version needed
      writeUint16(centralHeader, 8, 0x0800);
      writeUint16(centralHeader, 10, 0);
      writeUint16(centralHeader, 12, dosTime);
      writeUint16(centralHeader, 14, dosDate);
      writeUint32(centralHeader, 16, crc);
      writeUint32(centralHeader, 20, size);
      writeUint32(centralHeader, 24, size);
      writeUint16(centralHeader, 28, nameBytes.length);
      writeUint16(centralHeader, 30, 0);
      writeUint16(centralHeader, 32, 0);
      writeUint16(centralHeader, 34, 0);
      writeUint16(centralHeader, 36, 0);
      writeUint32(centralHeader, 38, 0);
      writeUint32(centralHeader, 42, offset);
      centralHeader.set(nameBytes, 46);

      centralParts.push(centralHeader);
      offset += localHeader.length + size;
    }

    const centralSize = centralParts.reduce((s, p) => s + p.length, 0);
    const eocd = new Uint8Array(22);
    writeUint32(eocd, 0, 0x06054B50);
    writeUint16(eocd, 4, 0);
    writeUint16(eocd, 6, 0);
    writeUint16(eocd, 8, files.length);
    writeUint16(eocd, 10, files.length);
    writeUint32(eocd, 12, centralSize);
    writeUint32(eocd, 16, offset);
    writeUint16(eocd, 20, 0);

    return new Blob([...localParts, ...centralParts, eocd], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
  }

  function triggerDownload(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      a.remove();
      URL.revokeObjectURL(url);
    }, 300);
  }

  function downloadXlsx(filename, sheets) {
    const safeSheets = sheets.map((s, idx) => ({
      ...s,
      name: sanitizeSheetName(s.name, `Sheet${idx + 1}`),
    }));

    // Ensure unique sheet names
    const seen = new Map();
    for (const s of safeSheets) {
      const count = seen.get(s.name) || 0;
      seen.set(s.name, count + 1);
      if (count > 0) s.name = `${s.name.slice(0, 27)}_${count}`;
    }

    const files = [];
    const sheetOverrides = safeSheets
      .map(
        (_, i) =>
          `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`
      )
      .join('');

    files.push({
      name: '[Content_Types].xml',
      content:
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
        `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">` +
        `<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>` +
        `<Default Extension="xml" ContentType="application/xml"/>` +
        `<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>` +
        `<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>` +
        sheetOverrides +
        `</Types>`,
    });

    files.push({
      name: '_rels/.rels',
      content:
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
        `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
        `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>` +
        `</Relationships>`,
    });

    const sheetTags = safeSheets
      .map((s, i) => `<sheet name="${escapeXml(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`)
      .join('');

    files.push({
      name: 'xl/workbook.xml',
      content:
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
        `<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" ` +
        `xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">` +
        `<sheets>${sheetTags}</sheets>` +
        `</workbook>`,
    });

    const wbRels = safeSheets
      .map(
        (_, i) =>
          `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`
      )
      .join('');

    files.push({
      name: 'xl/_rels/workbook.xml.rels',
      content:
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
        `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
        wbRels +
        `<Relationship Id="rId${safeSheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>` +
        `</Relationships>`,
    });

    files.push({
      name: 'xl/styles.xml',
      content: buildStylesXml(),
    });

    safeSheets.forEach((sheet, i) => {
      files.push({
        name: `xl/worksheets/sheet${i + 1}.xml`,
        content: buildWorksheetXml(sheet),
      });
    });

    const blob = buildZip(files);
    triggerDownload(blob, filename.endsWith('.xlsx') ? filename : `${filename}.xlsx`);
  }

  function downloadCsv(filename, headers, rows) {
    const csvEscape = (val) => {
      const s = String(val ?? '');
      if (/[",;\n\r]/.test(s)) {
        return `"${s.replace(/"/g, '""')}"`;
      }
      return s;
    };
    const lines = [
      headers.map(csvEscape).join(','),
      ...rows.map((r) => headers.map((_, ci) => csvEscape(r[ci])).join(',')),
    ];
    // UTF-8 BOM ensures Excel & Google Sheets display Indonesian characters properly
    const blob = new Blob(['\uFEFF' + lines.join('\r\n')], {
      type: 'text/csv;charset=utf-8;',
    });
    triggerDownload(blob, filename.endsWith('.csv') ? filename : `${filename}.csv`);
  }

  function downloadJson(filename, data) {
    const blob = new Blob([JSON.stringify(data, null, 2)], {
      type: 'application/json;charset=utf-8;',
    });
    triggerDownload(blob, filename.endsWith('.json') ? filename : `${filename}.json`);
  }

  return { downloadXlsx, downloadCsv, downloadJson };
})();
