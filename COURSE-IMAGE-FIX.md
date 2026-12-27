# Course images - production fix

## What changed
- `js/course-images.js`: validate stored image paths, resolve public backend uploads against the deployed API origin, map legacy localhost:8081 paths to that origin, and select bundled images by course title when the upload is missing.
- `js/api.js`: preserve the existing imageUrl export through the shared resolver.
- `js/ui.js`: attach the load-error handler before assigning src, try unique candidate URLs in order, and use the existing placeholder icon only after all image candidates fail.

Uses the original bundled images in `assets/uploads/` for Advanced Java, Android, Core Java, DSA Java, Python and Spring Boot/microservices. Unknown courses use the bundled banner if their uploaded image is unavailable. Successful custom backend uploads always take precedence over fallback images. No payment, authentication or endpoint changes.

## Deploy
Copy the ZIP's project contents into your existing frontend repository (keep your existing .git directory). Run:
```sh
npm test
npm run build
git add js/api.js js/ui.js js/course-images.js tests/course-images.test.js tests/browser-course-images.py COURSE-IMAGE-FIX.md assets/uploads assets/images
git commit -m "Fix course image loading and production fallbacks"
git push origin main
```

On Vercel, retain the existing build command `npm run build` and output directory `dist`. Let the Git push trigger redeployment, then hard-refresh the course catalog.

## Backend image persistence
If an API response references an image that no longer exists, the fallback does not restore the original file. For custom images to remain available across deployments, Railway needs durable storage mounted at the backend's configured upload directory, and any lost originals must be re-uploaded via Admin Course management. Do not store database secrets or JWTs in the frontend.

## Test
```sh
npm test
npm run build
npm start
```
In another terminal, with Python Playwright and Chromium installed:
```sh
python tests/browser-course-images.py
```
The browser test uses simulated API responses; it does not perform real purchases or require a production account.
