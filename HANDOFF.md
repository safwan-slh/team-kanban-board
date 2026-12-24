# Project Handoff

**Last Updated:** 2026-12-24 19:22
**Current Branch / Phase:** `main` (Production Live at `https://team-kanban-board-beta.vercel.app`) — **Real-time Notifications, `@mentions` & Workspace Invitation Notifications เสร็จสมบูรณ์และ Merge เข้า `main` แล้ว**

## 1. Current Goal (เป้าหมายหลักตอนนี้)
ระบบ **Team Kanban Board (LinearBoard)** พร้อมใช้งานจริงครบทั้ง Workspace RBAC, Board Enhancements, Power-User Features v2 และระบบ **Real-time Notifications + `@mentions` + Workspace Invitation Notifications** — ขั้นถัดไปเตรียมแยก branch ใหม่เพื่อ **ปรับแต่งและอัปเกรดหน้า Workspace (`/workspaces` และ `/workspaces/[workspaceId]`)**

## 2. Completed in Last Session (สิ่งที่ทำเสร็จแล้ว)
- **Real-time Notifications, `@mentions` & Workspace Invitation Notifications (`feat/realtime-notifications` -> Merged เข้า `main` แล้ว):**
  - **Database Schema (`prisma/schema.prisma` + Neon DB synced):**
    - เพิ่ม enum `NotificationType` (`TASK_ASSIGNED`, `COMMENT_MENTION`, `TASK_COMMENTED`, `WORKSPACE_INVITE`, `WORKSPACE_INVITE_ACCEPTED`, `WORKSPACE_INVITE_DECLINED`) และ model `Notification` พร้อม composite indexes (`recipientId`, `readAt`, `createdAt`) และความสัมพันธ์กับ `User`, `Workspace`, `Board`, `Task`, `WorkspaceInvitation`
  - **Mention Parser & Notification Engine:**
    - สร้าง `src/lib/mentions.ts` สำหรับแยก `@Name` / `@email` จากคอมเมนต์ (เรียงชื่อยาวสุดก่อน, ไม่จับอีเมลทั่วไปผิดพลาด), `tokenizeMentions` สำหรับไฮไลต์แบบปลอดภัย (ไม่ใช้ `dangerouslySetInnerHTML`) และ helper สำหรับ autocomplete
    - สร้าง `src/lib/notification-utils.ts` และ `src/lib/notifications.ts` กรอง self-notification, deduplicate ต่อ recipient (ให้สิทธิ์ `COMMENT_MENTION` ก่อน `TASK_COMMENTED`), ตัดข้อความยาว และสร้าง deep-link URL ตามประเภทแจ้งเตือน
  - **Notification API & Triggers (พร้อม IDOR Guard):**
    - `GET /api/notifications` (คืนรายการพร้อม normalize สถานะ invite ที่หมดอายุ + `unreadCount`) และ `PATCH /api/notifications` (Mark all read)
    - `PATCH` / `DELETE /api/notifications/[notificationId]` ตรวจ `recipientId === session.user.id`
    - เชื่อม trigger แจ้งเตือนครบทั้ง: สร้าง/เปลี่ยน Assignee งาน (`TASK_ASSIGNED`), แท็กเพื่อนในคอมเมนต์ (`COMMENT_MENTION`), คอมเมนต์งาน (`TASK_COMMENTED`), เชิญเข้า Workspace (`WORKSPACE_INVITE`), ตอบรับคำเชิญ (`WORKSPACE_INVITE_ACCEPTED`) และปฏิเสธคำเชิญ (`WORKSPACE_INVITE_DECLINED`)
  - **UI & UX:**
    - สร้าง `NotificationBell` บน Topbar (`DashboardShell`) พร้อม Smart Polling ทุก 5 วินาที, เด้ง Toast เรียลไทม์เมื่อมีแจ้งเตือนใหม่, ตัวกรอง `All / Unread`, Optimistic UI (Mark read / Mark all read / Dismiss) และปุ่ม **Accept / Decline** คำเชิญเข้า Workspace ได้ทันทีจากกระดิ่ง
    - รองรับ deep-link `?task=<taskId>` ใน `BoardPage` และ `KanbanBoardClient` เพื่อคลิกจาก Notification แล้วเปิด `TaskDetailSheet` ทันที
    - สร้าง `MentionCommentInput` พิมพ์ `@` หรือกดปุ่ม `@` เพื่อเลือกสมาชิกใน Workspace (รองรับคีย์บอร์ด `↑`/`↓`/`Enter`/`Tab`/`Esc`) พร้อมไฮไลต์ `@mention` เป็น pill ในคอมเมนต์
  - **Bug Fixes & Stability:**
    - แก้ไข `ScrollArea` ใน `TaskDetailSheet`, `BoardActivitySheet` และ `scroll-area.tsx` (`min-h-0` + `overflow-hidden`) ให้เลื่อนดูคอมเมนต์ล่าสุดได้สมบูรณ์ พร้อม auto-scroll ลงไปคอมเมนต์ใหม่หลังส่ง
    - เพิ่ม `PRISMA_SCHEMA_VERSION` และเช็ก `"notification"` ใน `src/lib/prisma.ts` เพื่อให้ `next dev` รีเฟรช `PrismaClient` อัตโนมัติหลังเปลี่ยน schema
- **Verification:** `typecheck`, `lint`, `test` (**52/52 tests** across 12 suites รวมถึง 9 tests ใหม่ใน `src/lib/__tests__/mentions.test.ts`) และ `next build` ผ่านครบ 0 errors

## 3. Files Modified / Added Recently (ไฟล์สำคัญที่เพิ่งเพิ่มและแก้ไข)
- `prisma/schema.prisma` — เพิ่ม `NotificationType` และ `Notification` model
- `src/lib/mentions.ts`, `src/lib/notification-utils.ts`, `src/lib/notifications.ts`, `src/lib/validations/notification.ts`, `src/lib/prisma.ts` — Mention parser, notification dispatch/helpers, validation และ dev Prisma auto-refresh
- `src/app/api/notifications/route.ts`, `src/app/api/notifications/[notificationId]/route.ts` — API จัดการ Notification
- `src/app/api/boards/[boardId]/tasks/route.ts`, `src/app/api/tasks/[taskId]/route.ts`, `src/app/api/tasks/[taskId]/comments/route.ts`, `src/app/api/workspaces/[workspaceId]/invitations/route.ts`, `src/app/api/invitations/[token]/route.ts` — เชื่อม notification triggers ทุกจุด
- `src/components/notifications/notification-bell.tsx`, `src/components/layout/dashboard-shell.tsx` — Notification Bell UI + Inline Invite Accept/Decline
- `src/components/kanban/mention-comment-input.tsx`, `src/components/kanban/task-detail-sheet.tsx`, `src/components/kanban/board-activity-sheet.tsx`, `src/components/kanban/kanban-board-client.tsx`, `src/components/ui/scroll-area.tsx`, `src/app/(dashboard)/workspaces/[workspaceId]/boards/[boardId]/page.tsx` — Mention autocomplete/highlighting, `?task=` deep-linking และแก้ ScrollArea
- `src/types/kanban.ts`, `src/lib/__tests__/mentions.test.ts` — Types และ Unit tests (52/52 tests)

## 4. Known Issues / Blockers (ปัญหาหรือ Bug ที่ยังค้างอยู่)
- OAuth (Google / GitHub) จะเปิดปุ่มอัตโนมัติเมื่อใส่ `GOOGLE_CLIENT_ID`/`SECRET` และ `GITHUB_CLIENT_ID`/`SECRET` ใน `.env` และ Vercel Environment Variables
- ระหว่างทดสอบ E2E รอบก่อนหน้ามี Label `Frontend`, การ์ด `E2E Full Modal Task` และ WIP Limit `1` บนคอลัมน์ `To Do` ในบอร์ด `Getting Started` (สามารถลบหรือปรับคืนได้ตามต้องการ)

## 5. Next Steps (ขั้นตอนถัดไป — พร้อมเริ่มในแชตใหม่)
1. **ปรับแต่งและอัปเกรดหน้า Workspace (เป้าหมายถัดไป — แตก branch ใหม่ เช่น `feat/workspace-polish`):**
   - **หน้า `/workspaces` (`src/components/workspaces/workspaces-client.tsx`):**
     - เพิ่ม Search + Filter ตาม Role (`All / Owner / Admin / Member`) และ Sort (`Name / Boards / Members`)
     - อัปเกรดการ์ด Workspace (Monogram/Color Badge, วันที่อัปเดตล่าสุด, คลิกเข้าได้ทั้งใบ) + แถบสรุปภาพรวม (Workspaces, Boards, Pending Invitations)
   - **หน้า `/workspaces/[workspaceId]` (`src/app/(dashboard)/workspaces/[workspaceId]/page.tsx`):**
     - เพิ่ม **Workspace Stats Bar** (Boards, Total Tasks, My Assigned Tasks, Overdue, Team Members)
     - เพิ่ม **Search / Sort บอร์ด** + อัปเกรด Board Card (เวลาอัปเดตล่าสุด, Progress bar ของงาน)
     - เพิ่ม **Board Templates** ตอนสร้างบอร์ดใหม่ (Blank, Software Sprint, Bug Triage, Content Calendar)
     - เพิ่มส่วน **My Tasks in this Workspace** หรือ **Recent Activity** รวมทุกบอร์ด ให้คลิกเปิดการ์ดผ่าน `?task=<id>` ได้ทันที
2. **ฟีเจอร์ต่อยอดอื่น ๆ (Optional v3+):**
   - **File Attachments / Image Paste** ใน Task Detail & Comments (ผ่าน Vercel Blob)
   - **Export / Import Board (CSV / JSON)**
   - **Task Archive & Bulk Actions** (เลือกหลายการ์ดพร้อมกันเพื่อย้ายคอลัมน์, เปลี่ยน Priority หรือ Assign)
3. **Production Operations (Optional):**
   - ตั้งค่า Custom Domain, OAuth credentials (Google / GitHub) และ Monitoring / Log Drains บน Vercel Dashboard

## 6. Key Constraints / Decisions (ข้อตกลงสำคัญที่ห้ามลืม)
- **Stack:** Next.js 16 (App Router, `await params`/`searchParams`), React 19, TypeScript, Tailwind CSS v4, shadcn/ui (`@base-ui/react`), Prisma 7 (`prisma.config.ts` + `@prisma/adapter-pg` + output `src/generated/prisma`), Better Auth, Zod v4, Vitest
- **Base UI (`@base-ui/react`):** ใช้ prop `render={...}` แทน `asChild` และ **ต้องใส่ `nativeButton={false}`** เสมอเมื่อส่ง element ที่ไม่ใช่ `<button>` (เช่น `<Link>`) เข้าไปใน `<Button render={...} />`
- **Real-time Sync:** ใช้ Optimistic UI + Smart Polling (`@tanstack/react-query`, หยุด poll ระหว่างลากการ์ด และปิดการลากขณะเปิด Filter หรือเปลี่ยน Sort) เพื่อรองรับ Vercel Serverless + Neon 100%
- **Security & RBAC:** ตรวจ Session + Workspace RBAC และป้องกัน IDOR ในทุก API Route (`OWNER`/`ADMIN` จัดการ Boards, Columns, Labels; `ADMIN` เชิญได้เฉพาะ `MEMBER`; `OWNER` ต้อง Transfer Ownership ก่อนออกจาก Workspace; Notification ตรวจ `recipientId === session.user.id`), Markdown parser ไม่อนุญาต raw HTML และบล็อก `javascript:`/`data:` URLs
- **UI & Language:** English UI สไตล์ Linear/Vercel Minimalist (Light/Dark Mode), Avatar เก็บเป็น Data URL ขนาดเล็ก (`160×160` WebP/JPEG, บล็อก SVG) เพื่อให้ทำงานบน Serverless ได้โดยไม่ต้องพึ่ง local disk
