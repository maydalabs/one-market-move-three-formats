const fs = require('node:fs');
const test = require('node:test');
const assert = require('node:assert/strict');
const page = fs.readFileSync(__dirname + '/index.html','utf8');
const data = JSON.parse(page.match(/<script id="data"[^>]*>(.*?)<\/script>/s)[1]);
test('Three weekly disclosures reconcile to the closing balances',()=>{
  const rows=data.csv.trim().split(/\r?\n/).slice(1).map(line=>line.split(','));
  assert.deepEqual(rows.map(r=>r.slice(1,5)),[
    ['2026-12-06','2026-12-07','500','853000'],
    ['2026-12-13','2026-12-14','500','853500'],
    ['2026-12-20','2026-12-21','1500','855000']
  ]);
  for (const row of rows) assert.match(row[5],/^https:\/\/www\.sec\.gov\/Archives\//);
  const m=data.n;
  assert.equal(m.total,m.buy+m.old);
  assert.equal(m.dots*m.unit,m.total);
  assert.equal(m.buy/m.unit,3);
  assert.equal(m.ratio,3);
  assert.equal((100*m.buy/m.old).toFixed(2),m.growth);
  assert.equal((data.svg.match(/<circle /g)||[]).length,m.dots+4);
});
test('Subject changes preserve each editorial treatment',()=>{
  assert.equal(data.emails.length,4);
  for(const [i,mail] of data.emails.entries()){
    assert.ok(mail.includes(data.intros[i>>1]));
    assert.ok(mail.includes(data.subjects[i%2]));
    assert.ok(mail.includes('mstr-20261221.htm'));
    assert.ok(!/<script|<form/i.test(mail));
    if(i%2)assert.equal(mail.split('</title>')[1], data.emails[i-1].split('</title>')[1]);
  }
});
test('Embedded film, timed captions and privacy checks',()=>{
  const film=Buffer.from(page.match(/<script id="mp4"[^>]*>(.*?)<\/script>/s)[1],'base64');
  assert.equal(film.subarray(4,8).toString(),'ftyp');
  assert.equal((data.srt.match(/-->/g)||[]).length,14);
  assert.ok(page.includes("connect-src 'none'"));
  assert.doesNotMatch(page,/localhost|file:\/\/\/|127\.0\.0\.1|mailto:|<iframe|<form/i);
});
test('Use deliveries for each group and reject invalid measurements',()=>{
  const logic=page.slice(page.indexOf('function rates('),page.indexOf('function report('));
  const rates=require('node:vm').runInNewContext('('+logic+')',Object.create(null),{timeout:300});
  const sample=['100','200','50','91','7','18','1','3'];
  assert.deepEqual([...rates(sample).r],[50,45.5,7,9,1,1.5]);
  for (const [idx,value] of [[1,'0'],[1,''],[2,'101'],[3,'-2'],[5,'2.3']]) {
    const bad=[...sample]; bad[idx]=value;
    assert.equal(rates(bad).r,undefined);
  }
});
