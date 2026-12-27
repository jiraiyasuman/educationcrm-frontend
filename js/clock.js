// All three workspaces use the same wall clock and time zone.
// Session expiry is managed separately by monitorSession() in api.js.
export const DASHBOARD_TIME_ZONE = 'Asia/Kolkata';

const formatter = new Intl.DateTimeFormat('en-GB', {
  timeZone: DASHBOARD_TIME_ZONE,
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23'
});

export function formatDashboardTime(now = new Date()) {
  return formatter.format(now);
}

export function startDashboardClock(element, {
  now = () => new Date(),
  schedule = setInterval,
  cancel = clearInterval,
  documentTarget = globalThis.document,
  windowTarget = globalThis.window
} = {}) {
  if (!element) return () => {};
  const update = () => {
    const current = now();
    element.textContent = formatDashboardTime(current);
    element.dateTime = current.toISOString();
  };

  // Read actual wall time on every update, rather than counting elapsed ticks.
  update();
  const interval = schedule(update, 1000);
  documentTarget?.addEventListener('visibilitychange', update);
  windowTarget?.addEventListener('focus', update);
  windowTarget?.addEventListener('pageshow', update);

  return () => {
    cancel(interval);
    documentTarget?.removeEventListener('visibilitychange', update);
    windowTarget?.removeEventListener('focus', update);
    windowTarget?.removeEventListener('pageshow', update);
  };
}
