# Admin console: Figma coverage map

Figma file `AkBLkNFleih5zNQC1QQUCy`, page **Admin Panel · Super Admin** (2134:2). Routes live under `/admin` (lazy-loaded). Sign-in is at `/admin/login` (Google only; `?invite=TOKEN` accepts an admin invite). Data comes from `/api/admin/*` (backend `src/routes/admin*.js`). Every screen is shown only if the signed-in admin's role allows it (`src/lib/permissions.js`); a Super Admin (admin with no custom role) can do everything.

| Figma frame | Id | Route | Status |
|---|---|---|---|
| A.1 Dashboard · Overview | 2137:140 | `/admin` | Built. MRR, churn, D7 retention, avg session and token budget are replaced by revenue (last N days), AI calls today and AI spend, because the app has no auto-renewal or session tracking |
| A.3 Learners · List | 2139:502 | `/admin/learners` | Built: tabs (All, Active, Suspended, Deletion requests), search, Exam/Plan/Level/Joined filters, paging, row checkboxes with bulk Suspend and bulk Delete (asks for second-admin approval), row menu, Export CSV of the filtered list, masked contact details by role. Not built: bulk Refund, Unverified status, .xls format (CSV opens in Excel) |
| A.4 Learner detail | 2139:1323 | `/admin/learners/:id` | Built: Overview, Billing, Referrals; plan and level chips, Admin controls (AI access, leaderboard, referral rewards: all enforced), Send password reset link (password accounts only), Change plan (give or end Pro with a reason), Issue refund, Delete account (a second admin approves). Not built: Subject-mastery date filter, richer activity feed |
| M.3 Suspend learner | 2151:7932 | learner detail | Built, audit logged |
| A.5 Subscriptions & revenue | 2146:4721 | `/admin/subscriptions` | Built, with Export CSV of payments. Not built: coupons, payment method column. Pro is a **monthly auto-pay subscription** (Razorpay Subscriptions, ₹99/month with ₹1,000 struck out by default); shows monthly recurring revenue and learners on auto-pay. Price is edited in Settings |
| A.5.1 Refund requests | 2171:9311 | Subscriptions → Refund | Built as an admin-issued refund through Razorpay (there is no learner refund request). **Not tested against Razorpay**; it needs keys and a real paid payment |
| Plan price, Discount offer | 2189:12986, 2189:13053 | Settings → Plan & limits | Price and struck-out price are editable and go live at once. Coupon codes are not supported by checkout |
| A.6 Referrals | 2146:5308 | `/admin/referrals` | Built (read-only). Reward is bonus AI chats, so rule/fraud-check editing is not built |
| A.7 Question bank | 2144:3450 | `/admin/questions` | Built: subject tree, filters, add, edit, import/export CSV, draft → review → live workflow with approve/reject |
| A.7.1 Subjects (+ M.7.1) | 2450:13288 | `/admin/subjects` | Built: add, rename, delete. The list is what learners see at onboarding |
| A.8 Question review | 2144:4104 | `/admin/reports/:id` | Built for learner reports: question, option signals, reports list, resolve, save corrected copy to bank. Not built: "Mastishq AI check" panel, hindi translation, re-scoring |
| A.11 Mastishq AI | 2145:4121 | `/admin/ai` | Built: overview, **Pause Ask AI** for everyone, and guardrails (stay within the syllabus, reply in the learner's language) added to the AI's instructions. Not built: Prompt library, Model & budget tabs, response time |
| A.13 Gamification (+ badge modals) | 2148:5266 | `/admin/gamification` | Built read-only (levels, badges earned, leaderboard). Badge add/edit is not built: badges are defined in code. **Figma could not be opened for this frame (tool limit)**, so the layout is not checked against it |
| A.15 Roles, A.16 Create role, M.2 Delete role | 2140:1274, 2141:1897, 2151:7602 | `/admin/roles`, `/admin/roles/new`, `/admin/roles/:id` | Built: role cards, access matrix, permission grid (view/create/edit/delete/approve/export), quick sets, summary, delete. Not built: two-factor, session timeout and access-expiry options (admins use Google sign-in) |
| A.17 Admin team, M.1 Invite | not in Figma | `/admin/team` | Built (designed in the same style): members, invite links (shown once), change role, remove |
| A.18 Audit log | not in Figma | `/admin/audit` | Built: search, area filter, dates, CSV export |
| A.19 Settings, A.19.1-A.19.7, M.19.x | 2150:7119, 2211-2219 | `/admin/settings` | Built from the frame names only (Figma tool limit): **General** (platform name, support email, maintenance mode with a "We'll be right back" screen, pause new sign-ups), Plan & limits (monthly price, struck-out price, **separate Free and Pro daily limits for quiz questions, chats, web-source answers and file reads**, a cost estimate, AI budget, FX), Security (admin sessions, 3-step ownership transfer), Integrations (status only), Data & privacy (3-step CSV export, retention facts). Not built: Branding, API keys, Google Analytics connect, Razorpay manage/disconnect, learner data requests |
| A.2, A.9, A.10, A.12, A.14 | not in Figma | n/a | Referenced by the Read-me frame, not designed |

## Behaviour added
- Roles and permissions are enforced on the server for every route (`need(module, action)`); the menu and pages follow the same rules. Contact details are masked unless the role has "Learner contact details".
- Suspended accounts get 403 on every call, cannot sign in, and are signed out everywhere. Deactivated or demoted admins lose access within about 15 seconds.
- Settings saved from the admin (price, AI limits, subjects) are stored in the `settings` collection and applied at start-up and on save.
- Admin invites: a one-time link (7 days). The invited person signs in with the invited Google account at `/admin/login?invite=...` and gets the role.
- Guards: an admin cannot suspend themselves, another admin or the last admin; the owner can only change through ownership transfer.
- Ownership: the owner is the one Super Admin who can transfer ownership (defaults to the oldest Super Admin).

## How to check a screen against Figma
1. `get_design_context` / `get_screenshot` for the frame id above.
2. Run backend (`npm start`) and frontend (`npm run dev`); sign in at `/admin/login` with a Google account that has the admin role (`node src/set-role.js <email> admin` in `mastishqAI-backend`).
3. Open the route at a 1440 px wide window and compare layout, spacing, type and states (empty, loading, error).
