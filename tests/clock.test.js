import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DASHBOARD_TIME_ZONE, formatDashboardTime, startDashboardClock} from '../js/clock.js';

test('shared clock displays 24-hour India Standard Time, including midnight',()=>{
  assert.equal(DASHBOARD_TIME_ZONE,'Asia/Kolkata');
  assert.equal(formatDashboardTime(new Date('2026-12-27T07:35:06Z')),'13:05:06');
  assert.equal(formatDashboardTime(new Date('2026-12-27T18:30:00Z')),'00:00:00');
  assert.equal(formatDashboardTime(new Date('2026-12-27T18:29:59Z')),'23:59:59');
});

test('clock displays current wall time immediately and after delayed intervals or tab resume',()=>{
  let current = new Date('2026-12-27T07:35:06Z');
  let tick, cancelled;
  const doc=new EventTarget(), win=new EventTarget(), display={};
  const stop=startDashboardClock(display,{
    now:()=>current, schedule:(fn,ms)=>{assert.equal(ms,1000);tick=fn;return 77;},
    cancel:id=>{cancelled=id;}, documentTarget:doc, windowTarget:win
  });
  assert.equal(display.textContent,'13:05:06');
  assert.equal(display.dateTime,current.toISOString());
  current=new Date('2026-12-27T07:35:07Z');tick();
  assert.equal(display.textContent,'13:05:07');
  current=new Date('2026-12-27T07:42:01Z');doc.dispatchEvent(new Event('visibilitychange'));
  assert.equal(display.textContent,'13:12:01');
  current=new Date('2026-12-27T07:42:02Z');win.dispatchEvent(new Event('focus'));
  assert.equal(display.textContent,'13:12:02');
  current=new Date('2026-12-27T07:42:03Z');win.dispatchEvent(new Event('pageshow'));
  assert.equal(display.textContent,'13:12:03');
  stop();assert.equal(cancelled,77);
  current=new Date('2026-12-27T07:44:00Z');win.dispatchEvent(new Event('focus'));
  assert.equal(display.textContent,'13:12:03');
});

test('all three role templates wire the same clock and preserve session monitoring',()=>{
  for(const role of ['admin','employee','student']) {
    const html=readFileSync(new URL('../templates/'+role+'-dashboard.html',import.meta.url),'utf8');
    assert.match(html,/<time id="dashboard-clock">--:--:--<\/time> IST/);
    assert.match(html,/src="\.\.\/js\/dashboard\.js"/);
    assert.doesNotMatch(html,/id="session-time"/);
  }
  const js=readFileSync(new URL('../js/dashboard.js',import.meta.url),'utf8');
  assert.match(js,/startDashboardClock\(document\.querySelector\('#dashboard-clock'\)\);/);
  assert.match(js,/monitorSession\(\);/);
  assert.doesNotMatch(js,/monitorSession\(seconds/);
});
