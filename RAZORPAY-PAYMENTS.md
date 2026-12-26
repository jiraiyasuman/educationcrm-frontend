# Student purchases
Run npm start. Sign in as a student and open Course catalog.
Select Buy / resume payment. Confirm by choosing Continue to Razorpay.
Use only Razorpay Test Mode until the backend and recovery tests pass.
The catalog sends the course UUID only. Razorpay receives the server order ID and amount.
A success callback is not purchase confirmation; only the backend CONFIRMED result is.
If Checkout closes or the connection fails, use Check payment status or reopen the course.
The same provider order is reused, so do not start another payment while processing.
My courses / My orders use the existing verified backend endpoints.
The Node static server allows the official Razorpay checkout script and iframe. If deployed
elsewhere, mirror its Content-Security-Policy on your web server and validate in Test Mode.
Do not put key secrets in frontend files.
Run npm test for frontend contracts.
