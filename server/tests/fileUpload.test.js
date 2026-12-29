const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { after, test } = require('node:test');
const {
  safeUnlink,
  verifyImageMagicBytes,
  verifyCsvFileContent,
  createImageUploader,
  createCsvUploader,
} = require('../src/utils/fileUpload');

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'fsktm-upload-tests-'));
function fixture(name, contents) {
  const filePath = path.join(tempDir, name);
  fs.writeFileSync(filePath, contents);
  return filePath;
}

after(() => {
  fs.rmSync(tempDir, { recursive: true, force: true });
});

test('verifyImageMagicBytes accepts JPEG, PNG, GIF, and WebP signatures', () => {
  assert.deepEqual(verifyImageMagicBytes(fixture('photo.jpg', Buffer.from([0xff, 0xd8, 0xff, 0x00]))), {
    ext: '.jpg', mime: 'image/jpeg',
  });
  assert.deepEqual(verifyImageMagicBytes(fixture('photo.png', Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))), {
    ext: '.png', mime: 'image/png',
  });
  assert.deepEqual(verifyImageMagicBytes(fixture('photo.gif', Buffer.from('GIF89a'))), {
    ext: '.gif', mime: 'image/gif',
  });
  assert.deepEqual(verifyImageMagicBytes(fixture('photo.webp', Buffer.from('RIFF0000WEBP'))), {
    ext: '.webp', mime: 'image/webp',
  });
});

test('upload content inspectors reject invalid, binary, empty, and missing files', () => {
  assert.equal(verifyImageMagicBytes(fixture('not-image.bin', Buffer.from('plain text'))), null);
  assert.equal(verifyImageMagicBytes(path.join(tempDir, 'missing.png')), null);
  assert.equal(verifyCsvFileContent(fixture('schedule.csv', Buffer.from('course,room\nWIF3001,LAB1'))), true);
  assert.equal(verifyCsvFileContent(fixture('binary.csv', Buffer.from([0x41, 0x00, 0x42]))), false);
  assert.equal(verifyCsvFileContent(fixture('empty.csv', Buffer.alloc(0))), false);
  assert.equal(verifyCsvFileContent(path.join(tempDir, 'missing.csv')), false);
});

test('safeUnlink removes existing files and tolerates missing paths', () => {
  const filePath = fixture('cleanup.tmp', Buffer.from('temporary'));
  safeUnlink(filePath);
  assert.equal(fs.existsSync(filePath), false);
  assert.equal(safeUnlink(undefined), undefined);
});

test('image and CSV uploaders expose single-file middleware', () => {
  assert.equal(typeof createImageUploader('../unsafe prefix').single('image'), 'function');
  assert.equal(typeof createCsvUploader().single('schedule'), 'function');
});
