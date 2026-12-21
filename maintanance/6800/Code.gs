// วางโค้ดนี้ใน Google Sheet F-CP-68030 → ส่วนเสริม → Apps Script
// Deploy → New deployment → Web App → Execute as: Me, Access: Anyone
// แล้วคัดลอก Web app URL มาใส่ในฟอร์ม

var GS_VERSION = 3;

// จัดหน้า Google Sheet ให้เหมือนแบบฟอร์มบนเว็บ และพอดีกระดาษ A4 แนวนอน
function doPost(e) {
  // กันสองคำขอเขียน sheet เดียวกันพร้อมกัน (autosync + sendBeacon + กดปุ่ม)
  var lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    var data = JSON.parse(e.postData.contents);
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheetName = data.sheetLabel;   // เช่น "ส.ค. 2569"
    var NC = 32;                       // A = รายการ, B..AF = วันที่ 1-31
    var BORDER = '#c8d0da';

    var sh = ss.getSheetByName(sheetName);
    if (!sh) {
      sh = ss.insertSheet(sheetName);
    } else {
      // ลบรูปลายเซ็นเก่าทิ้ง — clear() ไม่ลบรูป ถ้าไม่ลบรูปจะซ้อนสะสม
      var oldImgs = sh.getImages();
      for (var oi = 0; oi < oldImgs.length; oi++) oldImgs[oi].remove();
      sh.clear();
    }

    // แถวรายการ (มีหัวข้อ Daily / START OF DAY ... เหมือนบนเว็บ)
    var rows = data.rows;
    if (!rows) {
      rows = [];
      for (var t = 0; t < data.tasks.length; t++) rows.push({ key: data.tasks[t].key, label: data.tasks[t].label, type: 'task' });
    }
    var nDays = data.days.length;
    var checks = data.checks || {};
    var notes = data.notes || [];
    var nNotes = Math.max(notes.length, 1);

    var HDR = 3;                         // แถวหัวตาราง
    var FIRST = 4;                       // แถวรายการแรก
    var perfRow = FIRST + rows.length;   // แถว Perform by
    var noteTitle = perfRow + 2;         // "Additional Note"
    var noteHead = noteTitle + 1;        // # | บันทึกเพิ่มเติม
    var totalRows = noteHead + nNotes;

    if (sh.getMaxRows() < totalRows) sh.insertRowsAfter(sh.getMaxRows(), totalRows - sh.getMaxRows());
    if (sh.getMaxColumns() < NC) sh.insertColumnsAfter(sh.getMaxColumns(), NC - sh.getMaxColumns());
    sh.getRange(1, 1, sh.getMaxRows(), sh.getMaxColumns()).breakApart();

    // สร้างค่า/รูปแบบทั้งหมดในหน่วยความจำ แล้วเขียนทีเดียว
    function rowOf(v) { var a = []; for (var c = 0; c < NC; c++) a.push(v); return a; }
    function fillRow(a, v) { for (var c = 0; c < a.length; c++) a[c] = v; }
    var vals = [], bg = [], fw = [], fc = [], fs = [], ha = [];
    for (var r = 0; r < totalRows; r++) {
      vals.push(rowOf('')); bg.push(rowOf(null)); fw.push(rowOf('normal'));
      fc.push(rowOf('#000000')); fs.push(rowOf(10)); ha.push(rowOf('center'));
    }

    // แถว 1: หัวข้อแบบฟอร์ม
    vals[0][0] = 'F-CP-68030  แบบบันทึกตารางการบำรุงรักษาเครื่อง cobas 6800 V2.0 system';
    fw[0][0] = 'bold'; fs[0][0] = 13; fc[0][0] = '#1a3c6e'; ha[0][0] = 'left';

    // แถว 2: Serial No / เดือน
    vals[1][0] = 'Serial NO: ' + (data.serialNo || '');
    vals[1][15] = 'ประจำเดือน: ' + sheetName;
    fw[1][0] = fw[1][15] = 'bold'; ha[1][0] = 'left'; ha[1][15] = 'right';

    // แถว 3: หัวตาราง
    var h = HDR - 1;
    vals[h][0] = 'รายการ / วันที่';
    fillRow(bg[h], '#1a3c6e'); fillRow(fc[h], '#ffffff'); fillRow(fw[h], 'bold'); fs[h][0] = 11;
    for (var d = 1; d <= 31; d++) {
      vals[h][d] = d;
      if (d > nDays) { bg[h][d] = '#2d4a7a'; fc[h][d] = '#88aabb'; }
    }

    // แถวรายการ
    for (var i = 0; i < rows.length; i++) {
      var ri = FIRST - 1 + i, row = rows[i];
      vals[ri][0] = row.label;
      ha[ri][0] = 'left';
      if (row.type === 'section' || row.type === 'sub') {
        fillRow(bg[ri], row.type === 'section' ? '#1a3c6e' : '#2b5299');
        fillRow(fc[ri], '#ffffff'); fillRow(fw[ri], 'bold');
        fs[ri][0] = row.type === 'section' ? 10 : 9;
        continue;
      }
      fs[ri][0] = 9;
      for (var d2 = 1; d2 <= 31; d2++) {
        if (d2 > nDays) { bg[ri][d2] = '#efefef'; continue; }
        var v = checks[row.key + '_' + d2] || '';
        vals[ri][d2] = v;
        fs[ri][d2] = 11;
        if (v) { bg[ri][d2] = '#ceead6'; fc[ri][d2] = '#137333'; fw[ri][d2] = 'bold'; }
      }
    }

    // แถว Perform by
    var pr = perfRow - 1;
    vals[pr][0] = '✍️ Perform by';
    fillRow(bg[pr], '#fef7e0'); fw[pr][0] = 'bold'; fc[pr][0] = '#7a5800'; ha[pr][0] = 'left';
    for (var d4 = nDays + 1; d4 <= 31; d4++) bg[pr][d4] = '#efefef';

    // Additional Note
    var nt = noteTitle - 1, nh = noteHead - 1;
    vals[nt][0] = 'Additional Note'; fw[nt][0] = 'bold'; fc[nt][0] = '#1a3c6e'; fs[nt][0] = 11; ha[nt][0] = 'left';
    vals[nh][0] = '#'; vals[nh][1] = 'บันทึกเพิ่มเติม';
    fillRow(bg[nh], '#e8f0fe'); fillRow(fc[nh], '#1a3c6e'); fillRow(fw[nh], 'bold');
    for (var k = 0; k < nNotes; k++) {
      var nr = nh + 1 + k, note = notes[k] || {};
      vals[nr][0] = notes[k] ? (note.no || k + 1) : '';
      vals[nr][1] = note.text || '';
      ha[nr][1] = 'left';
    }

    var all = sh.getRange(1, 1, totalRows, NC);
    all.setValues(vals);
    all.setBackgrounds(bg);
    all.setFontWeights(fw);
    all.setFontColors(fc);
    all.setFontSizes(fs);
    all.setHorizontalAlignments(ha);
    all.setVerticalAlignment('middle');
    sh.getRange(FIRST, 1, rows.length + 1, 1).setWrap(true);

    // ผสานเซลล์
    sh.getRange(1, 1, 1, NC).merge();
    sh.getRange(2, 1, 1, 15).merge();
    sh.getRange(2, 16, 1, NC - 15).merge();
    for (var m = 0; m < rows.length; m++) {
      if (rows[m].type === 'section' || rows[m].type === 'sub') sh.getRange(FIRST + m, 1, 1, NC).merge();
    }
    sh.getRange(noteTitle, 1, 1, NC).merge();
    for (var nm = 0; nm <= nNotes; nm++) sh.getRange(noteHead + nm, 2, 1, NC - 1).merge();

    // เส้นตาราง (ซ่อนเส้นกริดของ Sheet ให้เหลือแต่เส้นตารางเหมือนกระดาษ)
    var SOLID = SpreadsheetApp.BorderStyle.SOLID;
    sh.getRange(HDR, 1, perfRow - HDR + 1, NC).setBorder(true, true, true, true, true, true, BORDER, SOLID);
    sh.getRange(noteHead, 1, nNotes + 1, NC).setBorder(true, true, true, true, true, true, BORDER, SOLID);
    sh.setHiddenGridlines(true);

    // ขนาดให้พอดี A4 แนวนอน (กว้างรวม ~1040 px)
    sh.setColumnWidth(1, 358);
    sh.setColumnWidths(2, 31, 22);
    sh.setRowHeight(1, 32);
    sh.setRowHeight(2, 24);
    sh.setRowHeight(HDR, 26);
    sh.setRowHeights(FIRST, rows.length, 24);
    sh.setRowHeight(perfRow, 46);
    sh.setRowHeight(perfRow + 1, 12);
    sh.setRowHeight(noteTitle, 26);
    sh.setRowHeights(noteHead, nNotes + 1, 24);

    // รูปลายเซ็น (กึ่งกลางช่อง)
    var sigs = data.sigs || {};
    for (var d5 = 1; d5 <= nDays; d5++) {
      var sigData = sigs[d5];
      if (!sigData) continue;
      try {
        var commaIdx = sigData.indexOf(',');
        var b64 = commaIdx >= 0 ? sigData.substring(commaIdx + 1) : sigData;
        var sigBlob = Utilities.newBlob(Utilities.base64Decode(b64), 'image/png', 'sig_' + d5 + '.png');
        sh.insertImage(sigBlob, d5 + 1, perfRow, 1, 3).setWidth(20).setHeight(40);
      } catch (imgErr) {
        // ข้ามรูปที่เสีย ไม่ให้กระทบข้อมูลแถวอื่น
      }
    }

    return ContentService
      .createTextOutput(JSON.stringify({ status: 'ok', sheet: sheetName, v: GS_VERSION }))
      .setMimeType(ContentService.MimeType.JSON);

  } catch (err) {
    return ContentService
      .createTextOutput(JSON.stringify({ status: 'error', message: err.toString() }))
      .setMimeType(ContentService.MimeType.JSON);
  } finally {
    lock.releaseLock();
  }
}
