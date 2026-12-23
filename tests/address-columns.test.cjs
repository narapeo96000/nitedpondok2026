// Run: node tests/address-columns.test.cjs — ทะเบียนปอเนาะต้องอ่าน/เขียนตามหัวตาราง ไม่ใช่ตำแหน่งคอลัมน์
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const harness = fs.readFileSync(path.join(__dirname, 'auth_api_test.cjs'), 'utf8').split('// --- ทุก action')[0];
const setup = new Function('require', '__dirname', harness + ';return setup;')(require, __dirname);
const OLD = ['รหัส', 'ชื่อปอเนาะ', 'ที่อยู่', 'อำเภอ', 'ตำบล', 'โทรศัพท์', 'จำนวนบุคลากร', 'จำนวนผู้เรียน', 'จำนวนผู้เรียนต่างชาติ', 'พิกัดแผนที่'];
const NOW = ['รหัสสถาบัน', 'สถานะ', 'ชื่อสถาบัน(ปอเนาะ)', 'ที่อยู่', 'อำเภอ', 'ตำบล', 'โทรศัพท์', 'จำนวนบุคลากร', 'จำนวนผู้เรียน', 'จำนวนผู้เรียนต่างชาติ', 'พิกัด'];
const base = ['A', 'ปอเนาะ ก', '1 ม.2', 'แว้ง', 'ฆอเลาะ', '080', 4, 123, 1, '6.1,101.9'];
const withStatus = r => [r[0], 'จดทะเบียน', ...r.slice(1)];

for (const [header, shape] of [[OLD, r => [...r]], [NOW, withStatus]]) {
  const { sheets, call, login } = setup();
  sheets.ADDR_PONDOK.rows = [['ข้อมูล'], [...header], shape(base)];
  sheets.ADDR_PONDOK.getMaxRows = () => 1000;
  const rows = () => sheets.ADDR_PONDOK.rows;
  const token = login('staff', '12345678').userData.sessionToken;

  const [item] = call('getPondokList').data;
  assert.deepEqual([item.name, item.dist, item.staff, item.students, item.foreign, item.coords], ['ปอเนาะ ก', 'แว้ง', 4, 123, 1, '6.1,101.9']);
  const stats = call('getStatsPondok').data;
  assert.deepEqual([stats.totalPondok, stats.staff, stats.students, stats.foreign], [1, 4, 123, 1]);

  const loaded = call('getPondokData', { id: 'A' }, token).data;
  assert.equal(loaded.row, 3);
  assert.equal(call('savePondokPin', { id: 'A', coords: '6.5,101.5' }, token).success, true);
  assert.equal(call('savePondokEvaluation', { pondokData: { ...loaded, students: 130 }, evalData: { formType: 'แบบที่ 8' } }, token).success, true);
  const expected = [...base]; expected[7] = 130; expected[9] = '6.5,101.5';
  assert.deepEqual(rows()[2], shape(expected));

  assert.equal(call('addPondok', { institution: { id: 'N1', name: 'ใหม่', students: '5', coords: '6.4, 101.8' } }, token).success, true);
  const added = call('getPondokData', { id: 'N1' }, token).data;
  assert.deepEqual([added.name, added.students, added.coords], ['ใหม่', 5, '6.4, 101.8']);

  const before = JSON.stringify(sheets);
  assert.equal(call('savePondokEvaluation', { pondokData: { ...loaded, name: 'จดทะเบียน', address: 'ปอเนาะ ก' }, evalData: {} }, token).success, false);
  assert.equal(JSON.stringify(sheets), before, 'Stale shifted data must not be written');

  rows()[1][header.indexOf(header.find(h => h.startsWith('ชื่อ')))] = 'อื่น';
  assert.equal(call('getPondokList').success, false, 'Unknown header must stop instead of guessing');
}
console.log('Address column tests passed');
