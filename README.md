# EducationCRM Global — standalone frontend

Responsive HTML, Bootstrap 5.3.3, custom CSS and native ES-module JavaScript.
Works against the REST API in educationcrm-global(8).zip. Course images and the
Smart Programming logo are from resources.zip; its old Thymeleaf markup has
been replaced with standalone client-side pages. No backend secrets are included.

## Start locally (Windows)
1. Extract this folder. Make sure the Railway deployment at https://educationcrm-backend-production.up.railway.app is running.
2. Set these variables on the Railway backend for local frontend testing:
   CORS_ALLOWED_ORIGINS=http://127.0.0.1:5500,http://localhost:5500
   RESET_PAGE=http://127.0.0.1:5500/templates/reset-password.html
   Redeploy the Railway backend after changes. For a deployed frontend, use its exact HTTPS origin for CORS and its own reset-password page URL.
3. Open CMD inside this frontend directory and run:
   npm start
   (No npm install is required. Node 18+ is sufficient.)
4. Open http://127.0.0.1:5500 (do not double-click HTML files).
   Alternative: python -m http.server 5500 --bind 127.0.0.1
5. For another backend address, edit js/config.js API_ORIGIN and update the
   production hosting CSP connect-src / img-src to allow that origin (the included Node development server reads API_ORIGIN automatically). Deploy both frontend
   and backend over HTTPS in production. Keep explicit matching CORS origins.
   Bootstrap, icons and optional font are fetched from pinned CDN URLs; custom
   CSS still gives a usable layout offline. For air-gapped/production deployment
   self-host those fonts/styles. The local server is for development, not production.

## Pages
Only index.html remains at the frontend root. All other HTML documents are in templates/.
The shared JavaScript and CSS stay in js/ and css/, and images stay in assets/.
If migrating from the previous version, delete old root-level HTML copies or use a fresh extracted folder.
After updating RESET_PAGE, restart Spring Boot; previously sent reset links to the old root path may need to be requested again.

- index.html — public introduction and illustrative course topics, no public catalog API.
- templates/login.html?role=admin|employee|student, plus admin-templates/login.html, templates/employee-templates/login.html,
  student-templates/login.html — independent login portals against role-specific endpoints.
- templates/register.html — student registration.
- templates/forgot-password.html?role=... — role-specific reset request.
- templates/reset-password.html — consumes Gmail links using #role=...&token=... and removes
  the fragment from browser history. Do not put the token into persistent storage.
- templates/admin-dashboard.html — courses, students, employees, inquiry management,
  follow-ups, student purchase lookups, employee order assignments, feedback,
  sales reports, admin/employee account provisioning, authenticated account status.
- templates/employee-dashboard.html — course catalog, inquiry creation/search/status,
  follow-up scheduling/list/delete, assigned orders, own profile.
- templates/student-dashboard.html — course catalog, purchased courses, order history,
  feedback submission and profile editing.

Dashboards use role-scoped hash navigation and are lazy-loaded, with paginated
lists (12 rows/request). No background API polling or request retries. Session
countdown is local-only; a 429 shows Retry-After and blocks further non-logout
requests during the wait in the loaded page. The backend remains the authority
for validation, authorization and rate limits.

## Authentication and security
A successful login stores only the access token, role and server-bounded expiry
in sessionStorage (per tab; cleared on expiration or confirmed logout). No
refresh token, Google OAuth secret or database credential is sent to the front
end. The backend validates JWT signature, expiry, role and blacklist on every
protected call. A 401 clears the browser session. Sign-out calls the correct
role /logout endpoint; a revocation failure is shown and the user may retry
or explicitly clear this browser alone. The UI is not an authorization boundary.
For production review XSS prevention and token storage architecture; sessionStorage
is readable by same-origin JS. Use the provided local server CSP or equivalent
production headers. Backend error messages/records are rendered as text, not HTML.
Never put backend .env in the frontend directory.

## Backend contract
All paths below begin with /api/v1.
| Portal | Feature | Requests |
|---|---|---|
| All | Login, forgot/reset, logout | POST /{role}/login, /forgot-password, /reset-password, /logout |
| All | Course catalog/details | GET /courses, /courses/detail?name=... |
| Student | Self-register | POST /student/register |
| Student | Profile | GET, PUT /student/profile |
| Student | Purchases | GET /student/purchased-courses, /student/orders |
| Student | Feedback | POST /student/feedback |
| Employee | Profile | GET /employee/profile |
| Employee | Course list for inquiry | GET /courses/names |
| Employee | New inquiry | POST /inquiries |
| Employee/Admin | Inquiries | GET /inquiries?status=..., /inquiries/search?phoneNumber=..., PATCH /inquiries/{id}/status |
| Employee | Follow-up | GET /employee/follow-ups?date=..., PUT /employee/follow-ups, DELETE /employee/follow-ups?phoneNumber=... |
| Employee | Assignments | GET /employee/orders |
| Admin | Account provisioning | POST /admin/register, /employee/register (admin bearer required) |
| Admin | Courses | POST, PUT /courses (multipart course JSON blob + JPEG/PNG image), DELETE /courses?name=... |
| Admin | Student list/detail/ban | GET /admin/students, /admin/students/detail?email=..., PATCH /admin/students/ban-status?email=... |
| Admin | Employee CRUD | GET /admin/employees, /admin/employees/detail, PUT, DELETE /admin/employees, PATCH /admin/employees/ban-status |
| Admin | Follow-ups | GET /admin/follow-ups?employeeEmail=... |
| Admin | Student purchases | GET /admin/orders?email=..., /admin/purchased-courses?email=... |
| Admin | Order assignment lookup | GET /admin/employee-orders?employeeEmail=..., /admin/employee-orders/assignments?orderId=... |
| Admin | Feedback | GET /admin/feedback, /admin/feedback/unread-count, PATCH /admin/feedback/{id}/status |
| Admin | Sales | GET /admin/sales/total, /admin/sales/by-employee, /admin/charts/daily-revenue, /admin/charts/daily-sales, /admin/charts/course-sales |
| Admin | Account | GET /admin/me |

Course image links point to backend /uploads/{filename}; known original images
can fall back to packaged assets. Backend purchase orders are read-only in the
current controller contract: no browser checkout/payment capture, purchase
record creation, course-content player or employee self-registration is invented.
Admin /me returns a message only; no admin profile edit endpoint exists. Employee
profile updates are admin-only. Currency is displayed in INR based on old supplied
resources. Dates returned by backend are shown as supplied, with follow-up date
validation based on UTC (matches Java). Dashboard values come from live endpoints,
not demo data. The public course topics are explicitly examples.

## Check locally
- npm test: Node contract tests (form validation, session expiry/role mismatch,
  bearer header, URL encoding, 401 handling and image URL safety).
- Optional: install Python playwright and its Chromium browser. With npm start
  running, execute python tests/browser-smoke.py in another terminal. The suite
  intercepts REST calls using mock data and does not use your real database.
- Live validation: sign in to each role with actual seeded accounts; check
  pagination, course uploads, inquiry updates, student profile/feedback and
  sign-out. Check that expiry sends the browser back to login.

JavaScript syntax and Node contract tests passed during creation. Actual
Spring Boot service integration, browser screenshots and browser smoke test
could not be completed in the authoring environment (Chromium binary missing);
the supplied optional browser test requires local Playwright/Chromium and
live integration requires your running backend.

## Deploy to Vercel
- Delete the old root server.mjs from Git (local server moved to scripts/local-server.mjs).
- Set Framework Preset to Other, Root Directory to the directory containing package.json and vercel.json, Build Command to npm run build, Output Directory to dist.
- npm run build publishes index.html, templates, assets, css, js only; do not upload backend secrets.
- Keep the .html extensions in links. The backend API origin is already Railway.
- Add https://educationcrm-frontend.vercel.app to the Railway CORS_ALLOWED_ORIGINS variable and set PASSWORD_RESET_FRONTEND_URL to https://educationcrm-frontend.vercel.app/templates/reset-password.html.

## Student checkout
See RAZORPAY-PAYMENTS.md for the restored Vercel-compatible Razorpay checkout.
