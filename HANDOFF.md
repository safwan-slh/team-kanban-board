# Project Handoff

**Last Updated:** 2026-12-24 22:15
**Current Branch / Phase:** `feat/sidebar-polish` (พร้อม Merge เข้า `main` — Production Live at `https://team-kanban-board-beta.vercel.app`) — **Workspace Polish (`feat/workspace-polish` Merged), Sidebar Polish, Global Quick Switcher (`⌘K`) & `/settings` เสร็จสมบูรณ์**

## 1. Current Goal (เป้าหมายหลักตอนนี้)
ระบบ **Team Kanban Board (LinearBoard)** ผ่านการอัปเกรด UI/UX ชุดใหญ่ครบทั้ง **Workspace Pages** (`/workspaces`, `/workspaces/[workspaceId]`), **Collapsible Sidebar + Global Quick Switcher (`⌘K`)** และหน้า **`/settings`** (Profile + Appearance + Preferences) — พร้อม Merge `feat/sidebar-polish` เข้า `main` และต่อยอดฟีเจอร์ v3+

## 2. Completed in Last Session (สิ่งที่ทำเสร็จแล้ว)
- **Workspace Polish (`feat/workspace-polish` -> Merged เข้า `main` แล้ว):**
  - **Board Templates & Workspace Utilities:**
    - สร้าง `src/lib/board-templates.ts` รองรับ 4 เทมเพลต (`Blank`, `Software Sprint`, `Bug Triage`, `Content Calendar`) พร้อมคอลัมน์, สี, WIP Limit และ Starter Labels
    - สร้าง `src/lib/workspace-utils.ts` สำหรับ Monogram + Color Badge แบบ deterministic, คำนวณ Completion Rate และ Filter/Sort สำหรับ Workspaces & Boards
    - อัปเกรด `GET/POST /api/workspaces`, `GET/POST /api/workspaces/[workspaceId]/boards` (รองรับ `completedTaskCount` และ `template`) และสร้าง `GET /api/workspaces/[workspaceId]/overview` (คืน `stats`, `myTasks`, `recentActivities` พร้อม Workspace Member Guard)
  - **หน้า `/workspaces` (`src/components/workspaces/workspaces-client.tsx`):**
    - เพิ่ม Search, Role Filter (`All / Owner / Admin / Member`) พร้อมตัวเลขกำกับ และ Sort (`Recently Updated / Name / Most Boards / Most Members`)
    - อัปเกรดการ์ด Workspace ให้คลิกเข้าได้ทั้งใบ พร้อม Monogram Color Badge, Role Badge, จำนวนบอร์ด/สมาชิก และเวลาอัปเดตล่าสุด (ตัด Summary Strip และปุ่ม `Open →` ที่ซ้ำซ้อนออกเพื่อความคลีน)
  - **หน้า `/workspaces/[workspaceId]` (`src/app/(dashboard)/workspaces/[workspaceId]/page.tsx`):**
    - เปลี่ยน Header เป็น Avatar Group ของสมาชิก + ปุ่ม **Invite** (เปิด `InviteMemberDialog`) และย้ายปุ่ม **+ New Board** (เปิด `CreateBoardDialog` พร้อม Board Templates) ลงมาอยู่ข้างแถบ Filter/Sort ของแท็บ `Boards`
    - เพิ่ม **Workspace Stats Bar** (Boards, Total Tasks + % done, My Active, Overdue, Members) และแยกเนื้อหาเป็น **Tabs (`Boards` | `My Tasks` | `Activity`)** ที่ซิงก์กับ URL `?tab=my-tasks` / `?tab=activity`
    - อัปเกรด Board Card ให้คลิกได้ทั้งใบด้วย stretched link + เมนู `...` (`Edit / Delete`), ตัด placeholder `"No description provided."` ออก
- **Sidebar Polish, Global Quick Switcher & `/settings` (`feat/sidebar-polish` -> พร้อม Merge):**
  - **Collapsible Sidebar (`src/components/layout/dashboard-shell.tsx` + `src/lib/sidebar-store.ts`):**
    - ย่อ/ขยาย Sidebar เป็น Icon-only Rail (`w-16` / `w-64`) ผ่านปุ่มบน Topbar หรือคีย์ลัด **`⌘B` / `Ctrl+B`** พร้อม Tooltip ทุกเมนูและจำค่าใน `localStorage` ผ่าน `useSyncExternalStore`
    - อัปเกรด Workspace Switcher ใช้ Monogram + Color Badge เดียวกันทั้งแอป พร้อมจุด/ตัวเลขแจ้งเตือน Pending Invitations
    - จัดลำดับ Sidebar ใน Workspace ใหม่เป็น **Workspace** (`Overview` + `My Tasks` พร้อมตัวเลขงาน active) → **Boards** (พับ/กางได้ + Hover Quick Actions `...` สำหรับ `Copy Link / Edit / Delete`) → **Manage** (`Members`, `Workspace Settings`)
    - เพิ่มหมวด **Your Workspaces** (พับ/กางได้ + ปุ่ม `+`) บน Sidebar เมื่ออยู่หน้า `/workspaces` หรือ `/settings` และลบ Avatar Group ที่ซ้ำซ้อนบน Top Navbar ออก
  - **Global Quick Switcher (`src/components/layout/global-quick-switcher.tsx`):**
    - ปุ่ม `Search... ⌘K` บน Sidebar และคีย์ลัด **`⌘K` / `Ctrl+K`** (ไม่ชนกับ Command Palette ของตัวบอร์ดเมื่ออยู่หน้า Board) ค้นหาและสลับไป Boards, Workspaces, Navigation และ Quick Actions ด้วยคีย์บอร์ด `↑↓`/`Enter`/`Esc`
  - **หน้า `/settings` ใหม่ (`src/app/(dashboard)/settings/page.tsx` + `src/components/settings/profile-settings-section.tsx`):**
    - รวม 3 แท็บ: **Profile** (แก้ไขชื่อ, อัปโหลด Avatar `160×160`, เปลี่ยนรหัสผ่าน), **Appearance** (เลือกธีม Light/Dark/System พร้อมพรีวิว + ตั้งค่า Sidebar Layout ซิงก์เรียลไทม์) และ **Preferences** (ตาราง Keyboard Shortcuts + Sign Out)
    - เปลี่ยน `/profile` ให้ redirect มา `/settings` และผูกปุ่ม Settings แถวล่างสุดของ Sidebar
  - **Workspace Settings Polish (`src/app/(dashboard)/workspaces/[workspaceId]/settings/page.tsx`):**
    - ปิดการใช้งาน (`disabled`) ปุ่ม **Save Name** จนกว่าจะมีการเปลี่ยนชื่อจริงและยาว ≥ 2 ตัวอักษร
- **Verification:** `typecheck`, `lint` (0 errors, 0 warnings), `test` (**59/59 tests** across 13 suites รวม 7 tests ใหม่ใน `src/lib/__tests__/workspace-utils.test.ts`) และ `next build` ผ่านครบสมบูรณ์

## 3. Files Modified / Added Recently (ไฟล์สำคัญที่เพิ่งเพิ่มและแก้ไข)
- `src/lib/board-templates.ts`, `src/lib/workspace-utils.ts`, `src/lib/sidebar-store.ts` — Board templates, workspace filter/sort/monogram helpers, shared sidebar state store
- `src/app/api/workspaces/route.ts`, `src/app/api/workspaces/[workspaceId]/boards/route.ts`, `src/app/api/workspaces/[workspaceId]/overview/route.ts`, `src/app/(dashboard)/layout.tsx` — `updatedAt`, `completedTaskCount`, board templates และ workspace overview API
- `src/components/workspaces/workspaces-client.tsx`, `src/components/workspaces/create-board-dialog.tsx`, `src/components/workspaces/invite-member-dialog.tsx`, `src/app/(dashboard)/workspaces/[workspaceId]/page.tsx`, `src/app/(dashboard)/workspaces/[workspaceId]/settings/page.tsx` — หน้า Workspace ทั้งหมด, Board Templates, Tabs `?tab=` และ Save Name guard
- `src/components/layout/dashboard-shell.tsx`, `src/components/layout/global-quick-switcher.tsx` — Collapsible Sidebar, Hover Quick Actions บนบอร์ด, `My Tasks` shortcut และ Global Quick Switcher (`⌘K`)
- `src/app/(dashboard)/settings/page.tsx`, `src/components/settings/profile-settings-section.tsx`, `src/app/(dashboard)/profile/page.tsx` — หน้า `/settings` ใหม่ (Profile / Appearance / Preferences) และ `/profile` redirect
- `src/types/kanban.ts`, `src/lib/validations/board.ts`, `src/lib/board-analytics.ts`, `src/lib/__tests__/workspace-utils.test.ts` — Types, validation และ Unit tests (59/59 tests)

## 4. Known Issues / Blockers (ปัญหาหรือ Bug ที่ยังค้างอยู่)
- OAuth (Google / GitHub) จะเปิดปุ่มอัตโนมัติเมื่อใส่ `GOOGLE_CLIENT_ID`/`SECRET` และ `GITHUB_CLIENT_ID`/`SECRET` ใน `.env` และ Vercel Environment Variables
- ระหว่างทดสอบ E2E รอบก่อนหน้ามี Label `Frontend`, การ์ด `E2E Full Modal Task` และ WIP Limit `1` บนคอลัมน์ `To Do` ในบอร์ด `Getting Started` (สามารถลบหรือปรับคืนได้ตามต้องการ)

## 5. Next Steps (ขั้นตอนถัดไป — พร้อมเริ่มในแชตใหม่)
1. **Merge `feat/sidebar-polish` เข้า `main` และ Push ขึ้น Production (Vercel)**
2. **ฟีเจอร์ต่อยอด v3+ (เลือกทำตามลำดับความสำคัญ):**
   - **File Attachments / Image Paste** ใน Task Detail & Comments (ผ่าน Vercel Blob)
   - **Export / Import Board (CSV / JSON)**
   - **Task Archive & Bulk Actions** (เลือกหลายการ์ดพร้อมกันเพื่อย้ายคอลัมน์, เปลี่ยน Priority หรือ Assign)
   - **Board Header Member Avatars** (แสดง Avatar Group ของสมาชิกในบอร์ดบนหน้า `/boards/[boardId]`)
3. **Production Operations (Optional):**
   - ตั้งค่า Custom Domain, OAuth credentials (Google / GitHub) และ Monitoring / Log Drains บน Vercel Dashboard

## 6. Key Constraints / Decisions (ข้อตกลงสำคัญที่ห้ามลืม)
- **Stack:** Next.js 16 (App Router, `await params`/`searchParams`), React 19, TypeScript, Tailwind CSS v4, shadcn/ui (`@base-ui/react`), Prisma 7 (`prisma.config.ts` + `@prisma/adapter-pg` + output `src/generated/prisma`), Better Auth, Zod v4, Vitest
- **Base UI (`@base-ui/react`):** ใช้ prop `render={...}` แทน `asChild` และ **ต้องใส่ `nativeButton={false}`** เสมอเมื่อส่ง element ที่ไม่ใช่ `<button>` (เช่น `<Link>`) เข้าไปใน `<Button render={...} />`
- **shadcn v4 Components:** `CardFooter` มี `border-t bg-muted/50 p-(--card-spacing)` ในตัว (อย่าใส่ `pt-0`), `Input` มี `dark:bg-input/30` (ถ้าจะทำ transparent input ต้องใส่ `dark:bg-transparent`)
- **Real-time Sync:** ใช้ Optimistic UI + Smart Polling (`@tanstack/react-query`, หยุด poll ระหว่างลากการ์ด และปิดการลากขณะเปิด Filter หรือเปลี่ยน Sort) เพื่อรองรับ Vercel Serverless + Neon 100%
- **Security & RBAC:** ตรวจ Session + Workspace RBAC และป้องกัน IDOR ในทุก API Route (`OWNER`/`ADMIN` จัดการ Boards, Columns, Labels; `ADMIN` เชิญได้เฉพาะ `MEMBER`; `OWNER` ต้อง Transfer Ownership ก่อนออกจาก Workspace; Notification ตรวจ `recipientId === session.user.id`), Markdown parser ไม่อนุญาต raw HTML และบล็อก `javascript:`/`data:` URLs
- **UI & Language:** English UI สไตล์ Linear/Vercel Minimalist (Light/Dark Mode), Avatar เก็บเป็น Data URL ขนาดเล็ก (`160×160` WebP/JPEG, บล็อก SVG) เพื่อให้ทำงานบน Serverless ได้โดยไม่ต้องพึ่ง local disk
