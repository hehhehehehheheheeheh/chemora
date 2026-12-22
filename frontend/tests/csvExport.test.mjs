import test from 'node:test';
import assert from 'node:assert/strict';

import {
  UTF8_BOM,
  buildCsvContent,
  escapeCsvCell,
  sanitizeCsvFilename,
  sanitizeCsvFormulaCell,
} from '../src/lib/csvExport.ts';

test('buildCsvContent starts with UTF-8 BOM and uses CRLF line endings', () => {
  const csv = buildCsvContent(
    ['Họ và tên', 'Điểm'],
    [
      ['Nguyễn Văn An', 9.5],
      ['Trần Thị Bình', 8],
    ],
  );

  assert.ok(csv.startsWith(UTF8_BOM), 'CSV must start with UTF-8 BOM (\\uFEFF)');
  assert.equal(csv.charCodeAt(0), 0xfeff);
  assert.equal(
    csv,
    '\uFEFFHọ và tên,Điểm\r\nNguyễn Văn An,9.5\r\nTrần Thị Bình,8\r\n',
  );
});

test('sanitizeCsvFormulaCell and escapeCsvCell neutralize spreadsheet formula injection payloads', () => {
  const payloads = [
    '=SUM(A1:A2)',
    "+cmd|' /C calc'!A0",
    '-1+1',
    '@HYPERLINK("https://example.com","Click")',
    '  =1+1',
    '\t=1+1',
    '\r=1+1',
  ];

  for (const payload of payloads) {
    const sanitized = sanitizeCsvFormulaCell(payload);
    assert.ok(
      sanitized.startsWith("'"),
      `Expected payload ${JSON.stringify(payload)} to be prefixed with single quote`,
    );
    assert.equal(sanitized.slice(1), payload);

    const escaped = escapeCsvCell(payload);
    assert.ok(
      escaped.startsWith('"\''),
      `Expected escaped formula cell ${JSON.stringify(payload)} to be quoted with leading quote, got ${escaped}`,
    );
    assert.ok(escaped.endsWith('"'));
  }

  assert.equal(sanitizeCsvFormulaCell(''), '');
  assert.equal(sanitizeCsvFormulaCell('Nguyễn Minh Khôi'), 'Nguyễn Minh Khôi');
});

test('escapeCsvCell properly escapes commas, double quotes, and newlines in Vietnamese text', () => {
  const nameWithComma = 'Lê, Hoàng Nam';
  assert.equal(escapeCsvCell(nameWithComma), '"Lê, Hoàng Nam"');

  const feedbackWithQuotes = 'Làm tốt câu "Cân bằng phản ứng oxi hóa - khử", cần ôn thêm phần este.';
  assert.equal(
    escapeCsvCell(feedbackWithQuotes),
    '"Làm tốt câu ""Cân bằng phản ứng oxi hóa - khử"", cần ôn thêm phần este."',
  );

  const multilineFeedback = 'Điểm tốt!\nCần chú ý:\n- Đọc kỹ đề câu trắc nghiệm đúng/sai';
  assert.equal(
    escapeCsvCell(multilineFeedback),
    '"Điểm tốt!\nCần chú ý:\n- Đọc kỹ đề câu trắc nghiệm đúng/sai"',
  );

  const csv = buildCsvContent(
    ['Học sinh', 'Nhận xét'],
    [[nameWithComma, feedbackWithQuotes]],
  );
  assert.equal(
    csv,
    '\uFEFFHọc sinh,Nhận xét\r\n"Lê, Hoàng Nam","Làm tốt câu ""Cân bằng phản ứng oxi hóa - khử"", cần ôn thêm phần este."\r\n',
  );
});

test('null, undefined, and empty cells render cleanly as empty strings without literal null/undefined', () => {
  assert.equal(escapeCsvCell(null), '');
  assert.equal(escapeCsvCell(undefined), '');
  assert.equal(escapeCsvCell(''), '');

  const csv = buildCsvContent(
    ['Học sinh', 'Điểm', 'Nộp bài lúc', 'Nhận xét'],
    [['Phạm Gia Huy', null, undefined, '']],
  );

  assert.equal(csv, '\uFEFFHọc sinh,Điểm,Nộp bài lúc,Nhận xét\r\nPhạm Gia Huy,,,\r\n');
  assert.ok(!csv.includes('null'));
  assert.ok(!csv.includes('undefined'));
});

test('sanitizeCsvFilename enforces clean .csv extension and strips unsafe characters', () => {
  assert.equal(sanitizeCsvFilename('bao-cao-lop-12A1.xlsx'), 'bao-cao-lop-12A1.csv');
  assert.equal(sanitizeCsvFilename('Lớp 11A / Bài 1: Este*'), 'Lớp-11A-_-Bài-1_-Este_.csv');
  assert.equal(sanitizeCsvFilename('   '), 'bao-cao-lop-hoc.csv');
});
