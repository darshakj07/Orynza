# Orynza Luxury Jewellery Marketplace — REST API Documentation

Base URL (via Next.js proxy): `/api` · Direct Express server: `http://localhost:4000/api`
Authentication: HTTP-only MongoDB-backed session cookies (`credentials: 'include'`).

## 1. Authentication & Client Account (`/api/auth`)
- `POST /api/auth/register` — Register buyer account (`name`, `email`, `phone`, `password`).
- `POST /api/auth/register-seller` — Register luxury jewellery house (`multipart/form-data`, encrypts bank account AES-256-GCM, status `Pending`).
- `POST /api/auth/login` — Sign in (`email`, `password`).
- `POST /api/auth/logout` — Destroy session.
- `GET /api/auth/me` — Current authenticated user, seller profile, wishlist IDs, cart count, unread notifications.
- `PUT /api/auth/profile` — Update name, phone, or password (`isLoggedIn`).
- `GET /api/auth/wishlist`, `POST /api/auth/wishlist/toggle` — Saved jewellery wishlist.
- `GET /api/auth/addresses`, `POST /api/auth/addresses`, `DELETE /api/auth/addresses/:id` — Insured delivery addresses.
- `GET /api/auth/purchase-history` — Buyer order & shipment tracking history.
- `GET /api/auth/notifications`, `POST /api/auth/notifications/read-all` — Client/Seller notifications.

## 2. Public Jewellery Catalogue & Seller Listing API (`/api/products`)
- `GET /api/products/marketplace` — Approved & in-stock jewellery only (`q`, `cat`, `metalType`, `purity`, `seller`, `min`, `max`, `featured`, `bestseller`, `sort`, `page`, `limit`).
- `GET /api/products/categories` — Active 14 luxury jewellery categories.
- `GET /api/products/houses` — Approved verified jewellery houses.
- `GET /api/products/settings` — Public announcement bar & active campaigns.
- `GET /api/products/:id` — Single jewellery piece by ObjectId or slug + related creations.
- `POST /api/products` — **STRICTLY Approved Sellers Only (`403` for Super Admin, Admin, Sub-Admin, Buyer, Pending Seller)**. Forces `approvalStatus: 'Pending'`.
- `PUT /api/products/:id` — **Owning Seller Only** (ownership enforced; cannot self-approve or change owner).
- `DELETE /api/products/:id` — **Owning Seller Only**.
- `POST /api/products/:id/rate` — Verified buyer review.

## 3. Seller Atelier APIs (`/api/seller` — `requireSeller`)
- `GET /api/seller/overview` — Revenue, commissions, net earnings, available balance, low stock, 14-day sales trend.
- `GET /api/seller/products` — All seller listings across `Pending`, `Approved`, `Rejected`, `Suspended`.
- `PATCH /api/seller/inventory/:id` — Update vault stock for own listing.
- `GET /api/seller/orders`, `PATCH /api/seller/orders/:orderId/shipping` — Update order status & insured tracking number.
- `GET /api/seller/payouts`, `POST /api/seller/payouts/request` — Commission ledger & withdrawal requests.
- `GET /api/seller/profile`, `PUT /api/seller/profile` — Customize jewellery house profile.
- `GET /api/seller/reviews` — Patron reviews on seller pieces.

## 4. Cart, Checkout, Razorpay & Refunds (`/api/cart`, `/api/orders`)
- `GET /api/cart`, `POST /api/cart/add`, `POST /api/cart/update`, `POST /api/cart/remove/:productId`, `GET /api/cart/count`.
- `GET /api/cart/checkout`, `POST /api/cart/checkout` — Multi-vendor order creation with commission calculation and stock reservation.
- `POST /api/orders/razorpay/create`, `POST /api/orders/razorpay/verify` — Razorpay payment order & HMAC verification.
- `POST /api/orders/:orderId/refund-request` — Buyer return/refund request.

## 5. Governance & Moderation APIs (`/api/admin`)
- `POST /api/admin/products` — **Hard-blocked `403 Forbidden`** (staff cannot create products).
- `GET /api/admin/dashboard` (`dashboardAccess`) — Real MongoDB GMV, commissions, pending queues, sales trend, audit trail.
- `GET /api/admin/staff`, `POST /api/admin/staff`, `PUT /api/admin/staff/:id/permissions` (**Super Admin Only**).
- `GET /api/admin/sellers`, `POST /api/admin/sellers/:id/verify` (`sellerManagement`).
- `GET /api/admin/products`, `POST /api/admin/products/:id/moderate`, `DELETE /api/admin/products/:id` (`productModeration`).
- `GET /api/admin/orders` (`orderManagement`), `POST /api/admin/orders/:id/refund` (`refundManagement`).
- `GET /api/admin/payouts`, `POST /api/admin/payouts/:id/process` (`payoutManagement`).
- `GET /api/admin/users`, `POST /api/admin/users/:id/block`, `POST /api/admin/users/:id/unblock` (`userManagement`).
- `GET /api/admin/categories`, `POST /api/admin/categories`, `DELETE /api/admin/categories/:id` (`categoryManagement`).
- `GET /api/admin/settings`, `PUT /api/admin/settings` (`contentManagement` / Super Admin).
- `GET /api/admin/audit-logs` (`reportsAnalytics`), `GET /api/admin/messages` (`customerSupport`).

## 6. Newsletter & AI Concierge
- `POST /api/newsletter` — Subscribe to Orynza Private Circle.
- `POST /api/ai/chat` — Orynza Private Jewellery Concierge (Groq auto-discovering chat model).
- `GET /api/health` — Service & MongoDB health check.
