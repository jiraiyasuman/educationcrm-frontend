# Admin, Employee and Student current time

The original header showed the per-session JWT countdown (15:00 down to 00:00), not the time of day. Since users sign in at different times, the values differed by role.

The shared js/clock.js now formats the device's current instant in Asia/Kolkata (India Standard Time, UTC+05:30) using 24-hour HH:mm:ss. All three dashboard templates call the same function through js/dashboard.js. Each refresh reads real wall time, so an inactive tab catches up immediately on focus, visibility change or page restoration. Correct device system time is still required.

The separate monitorSession() remains active and still signs the user out when the 15-minute JWT expires. There are no changes to authentication, payment, API URL or the previously fixed course images.

## Deployment
Extract and copy the contents into your existing frontend Git repository. Retain its existing .git folder. If the previous image fix is already deployed, commit the clock files:
```bash
npm test
npm run build
git add js/clock.js js/dashboard.js templates/admin-dashboard.html templates/employee-dashboard.html templates/student-dashboard.html tests/clock.test.js DASHBOARD-CLOCK-FIX.md
git commit -m "Show synchronized IST clock on all dashboards"
git push origin main
```
If the previous course-image fix has not been committed, include its files according to COURSE-IMAGE-FIX.md. After Vercel redeploys, hard refresh each dashboard (Ctrl+Shift+R). No Railway redeploy is needed.

## Verification
`npm test` covers clock formatting, midnight, background-tab resumption, event cleanup and shared wiring across all three roles, plus the existing payment, authentication and image tests. Live Vercel deployment requires your Git push.
