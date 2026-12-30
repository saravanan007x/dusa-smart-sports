# DUSA Smart Sports Management — implementation plan

## Architecture

React + TypeScript + Vite client calls a same-origin Express API. Prisma persists all fictional demo records in SQLite. Session tokens identify Owner, Receptionist, and Customer roles. Server services own booking conflict checks, payment and renewal transactions, audit records, and report aggregation. The client never calculates authoritative totals.

## Module workflows

1. Booking: choose branch, court, date and time → server checks hours, blocks and overlaps → create pending booking → simulate payment → atomically confirm, create payment and transaction → calendar and dashboard refresh. Reception can create walk-ins, check in, block courts, and change status. Customer can view and cancel their reservations.
2. CRM: capture enquiry → advance status → register member against plan → record purchase and expiration → generate 30/15/7/0-day reminders in internal notification log → renew and create transaction → analytics refresh.
3. Owner analytics: read persisted bookings, members and transactions using date, branch and sport filters → show KPIs, charts and recent activity → export CSV.

## Database design

Role 1:N User; Branch 1:N Court; Court 1:N CourtPricing, Booking, CourtBlock. Customer 1:N Booking, Enquiry, Membership. Booking 1:1 Payment; MembershipPlan 1:N Membership; Membership 1:N Renewal. User 1:N FollowUpTask, AuditLog. Notification belongs to Customer. Transaction references a booking or membership operation. Unique payment and transaction keys prevent duplicates. Booking overlap is checked within an immediate SQLite transaction.

## Page inventory

- Sign in / role switch and demo notice
- Owner: overview, bookings, CRM, reports, settings
- Reception: booking desk, CRM, follow-ups
- Customer: book a court, my bookings, membership

## Acceptance checklist

- [x] Seed two locations and six courts, fictional customers and plans
- [x] Role access enforced on API and interface
- [x] Conflicts, opening hours and blocks rejected on server
- [x] Paid booking creates one payment and one transaction
- [x] Renewal extends expiration and creates a transaction; reminder log is simulated
- [x] Dashboard values derived from persisted records and CSV export is available
- [x] Reset demo data requires administrator and confirmation
- [x] Keyboard usable responsive layout and form errors
- [x] Automated booking, renewal and revenue checks
- [x] Production build and customer booking browser workflow verified

## Current demo limits

The interface displays court configuration but does not yet expose its editing endpoint. Weekly scheduling and booking rescheduling are available through API operations but have no dedicated controls. The customer booking screen shows fixed hourly starts and relies on the server to reject occupied slots. Customer membership purchase is handled by reception. These items should be completed before presenting the app as a production candidate.

## Eight minute demo route

Sign in as Owner → inspect revenue and branch charts (1 min) → inspect booking desk (1 min) → switch to Customer and book a Tiruppalai slot with mock payment (2 min) → switch to Reception and check in the reservation (1 min) → open CRM, create an enquiry and renew a member (2 min) → return to Owner dashboard and export CSV (1 min).
