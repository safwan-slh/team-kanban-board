# Project Handoff

**Last Updated:** 2026-12-24 14:52
**Current Branch / Phase:** `main` (Production Live at `https://team-kanban-board-beta.vercel.app`) — **Board Power Features v2 (Phases 1–3) & Board UI Polish (Phases A–B) เสร็จสมบูรณ์และ Deploy แล้ว**

## 1. Current Goal (เป้าหมายหลักตอนนี้)
ระบบ **Team Kanban Board (LinearBoard)** พร้อมใช้งานจริงครบทั้ง Workspace RBAC, Board Enhancements และ Power-User Features v2 (Quick Card Menu, My Tasks, Keyboard Shortcuts, Markdown Description, Grouped List View, Command Palette `⌘K`, Calendar View และ Board Insights) พร้อมต่อยอดฟีเจอร์ถัดไปหรือตั้งค่า Production Operations

## 2. Completed in Last Session (สิ่งที่ทำเสร็จแล้ว)
- **Board Power Features v2 (Phases 1–3) + Board UI Polish (Phases A–B) — Merged เข้า `main` และ Push ขึ้น GitHub/Vercel Production แล้ว:**
  - **Phase 1 — Quick Wins:**
    - เพิ่ม endpoint `POST /api/tasks/[taskId]/duplicate` คัดลอกการ์ดพร้อม Labels & Subtasks (รีเซ็ต unchecked) วางต่อจากการ์ดต้นฉบับด้วย fractional indexing + rebalance + RBAC/IDOR guards + Activity Log (`duplicated "..." as "..."`)
    - สร้าง **Quick Card Menu (`...`)** บน `TaskCard` และ `BoardListView` สำหรับเปลี่ยน Priority (Optimistic UI), Assign/Unassign me, Duplicate และ Delete (RBAC-gated + AlertDialog ยืนยัน)
    - เพิ่มปุ่ม Quick Filter **`My Tasks`** บน Toolbar พร้อมตัวนับจำนวนงานของตัวเอง และ **Keyboard Shortcuts** (`C`, `/`, `1`/`2`/`3`, `?`, `⌘K`/`Ctrl+K`, `Esc`) ที่ปิดอัตโนมัติขณะพิมพ์ในช่องกรอกข้อความ
  - **Phase 2 — Rich Views & Navigation:**
    - เพิ่ม **Markdown Description** ใน `TaskDetailSheet` ด้วย AST parser แบบปลอดภัย 100% (ไม่มี `dangerouslySetInnerHTML`, แปลง raw HTML เป็นข้อความธรรมดา และอนุญาตเฉพาะ `http:`/`https:`/`mailto:`) พร้อมสลับ **Edit / Preview** และบันทึกด้วย `⌘+Enter`
    - เพิ่ม **Grouped List View** (`None` / `Status` / `Priority` / `Assignee`) พร้อมหัวกลุ่มพับ/กางได้ ตัวนับงาน และปุ่ม Collapse/Expand all
    - สร้าง **Command Palette (`⌘K` / `Ctrl+K`)** ค้นหา Task ข้ามคอลัมน์, สลับบอร์ดใน Workspace, เรียก Quick Actions และสลับ Light/Dark/System Theme จากคีย์บอร์ด
  - **Phase 3 — Calendar View & Board Insights:**
    - เพิ่ม **Calendar View (`Board | List | Calendar`)** ปฏิทินรายเดือนแสดงงานตาม Due Date พร้อมสี Priority/Label, Popover `+N more`, แถบ Unscheduled tasks และคลิกวันที่เพื่อเปิด New Task Modal พร้อม prefill Due Date นั้นทันที
    - เพิ่ม **Board Insights Modal** แสดง Completion % Ring, Total Tasks, Overdue (ไม่นับงานในคอลัมน์ Done), Due Soon, Subtask Progress, Tasks by Column (พร้อมเตือน WIP Limit), Tasks by Priority และ Team Workload รายคน
  - **Board UI Polish (Phases A–B):**
    - ปรับปุ่มบนหัวบอร์ด (`Command ⌘K`, `Labels`, `Insights`, `Activity`, `Add Column`) เป็น Icon-only + `Tooltip` คั่นด้วยเส้นแบ่งก่อนปุ่มหลัก `+ New Task`
    - เพิ่มปุ่ม `×` ล้างคำค้นหาในช่อง Search, ซ่อน `Sort` ใน Calendar View, แยก Badge นับตัวกรอง `Filter` ไม่ให้นับซ้ำกับ `My Tasks`, อัปเกรด `Tooltip` พร้อม `<kbd>` ทั้งหน้า
    - เชื่อม `resolveDoneColumnIds` เข้ากับทุกมุมมองและตัวกรอง `Overdue only` เพื่อไม่ให้การ์ดในคอลัมน์ Done ขึ้นสีแดงเตือน และใส่ `line-clamp-3` ให้ชื่อการ์ดบน `TaskCard`
- **Verification:** `typecheck`, `lint`, `test` (**43/43 tests** across 11 suites), `build` และ E2E บน Chrome จริงผ่านครบ **6/6 ขั้นตอน** (0 Console Errors / 0 React & Base UI warnings)

## 3. Files Modified / Added Recently (ไฟล์สำคัญที่เพิ่งเพิ่มและแก้ไข)
- `src/app/api/tasks/[taskId]/duplicate/route.ts` — API คัดลอก Task พร้อม Labels, Subtasks, fractional indexing และ RBAC/IDOR guard
- `src/lib/task-duplicate.ts`, `src/lib/keyboard-shortcuts.ts`, `src/lib/markdown.ts`, `src/lib/command-palette.ts`, `src/lib/board-calendar.ts`, `src/lib/board-analytics.ts`, `src/lib/task-sort.ts`, `src/lib/format.ts` — Pure business logic & utilities สำหรับทุกฟีเจอร์ใน v2
- `src/components/kanban/task-quick-menu.tsx`, `src/components/kanban/markdown-preview.tsx`, `src/components/kanban/command-palette-dialog.tsx`, `src/components/kanban/board-calendar-view.tsx`, `src/components/kanban/board-insights-dialog.tsx` — คอมโพเนนต์ใหม่สำหรับ Power Features v2
- `src/components/kanban/kanban-board-client.tsx`, `src/components/kanban/kanban-column.tsx`, `src/components/kanban/task-card.tsx`, `src/components/kanban/board-list-view.tsx`, `src/components/kanban/task-detail-sheet.tsx`, `src/components/kanban/create-task-dialog.tsx` — อัปเกรด UI, Shortcuts, Markdown Editor, Grouped List, Calendar, Insights และ Header/Toolbar Polish
- `src/lib/__tests__/task-duplicate.test.ts`, `src/lib/__tests__/keyboard-shortcuts.test.ts`, `src/lib/__tests__/markdown.test.ts`, `src/lib/__tests__/command-palette.test.ts`, `src/lib/__tests__/board-calendar.test.ts`, `src/lib/__tests__/board-analytics.test.ts`, `src/lib/__tests__/task-sort.test.ts` — Unit tests รวม **43/43 tests**

## 4. Known Issues / Blockers (ปัญหาหรือ Bug ที่ยังค้างอยู่)
- OAuth (Google / GitHub) จะเปิดปุ่มอัตโนมัติเมื่อใส่ `GOOGLE_CLIENT_ID`/`SECRET` และ `GITHUB_CLIENT_ID`/`SECRET` ใน `.env` และ Vercel Environment Variables
- ระหว่างทดสอบ E2E รอบก่อนหน้ามี Label `Frontend`, การ์ด `E2E Full Modal Task` และ WIP Limit `1` บนคอลัมน์ `To Do` ในบอร์ด `Getting Started` (ไม่กระทบการทำงาน สามารถลบหรือปรับคืนได้ตามต้องการ; การ์ด `(Copy)` จากรอบ E2E ล่าสุดถูกลบคืนเรียบร้อยแล้ว)

## 5. Next Steps (ขั้นตอนถัดไป — ตัวเลือกสำหรับ v3 / Production)
1. **Board / Task Collaboration v3 (Optional):**
   - **File Attachments / Image Paste** ใน Task Detail & Comments (ผ่าน Vercel Blob)
   - **Real-time Notifications / `@mentions`** ใน Comment + Notification Bell บน Topbar
   - **Export / Import Board (CSV / JSON)** และ **Board Templates** (Software Sprint, Bug Triage, Content Calendar)
   - **Task Archive & Bulk Actions** (เลือกหลายการ์ดพร้อมกันเพื่อย้ายคอลัมน์, เปลี่ยน Priority หรือ Assign)
2. **Production Operations (Optional):**
   - ตั้งค่า Custom Domain, OAuth credentials (Google / GitHub) และ Monitoring / Log Drains บน Vercel Dashboard

## 6. Key Constraints / Decisions (ข้อตกลงสำคัญที่ห้ามลืม)
- **Stack:** Next.js 16 (App Router, `await params`/`searchParams`), React 19, TypeScript, Tailwind CSS v4, shadcn/ui (`@base-ui/react`), Prisma 7 (`prisma.config.ts` + `@prisma/adapter-pg` + output `src/generated/prisma`), Better Auth, Zod v4, Vitest
- **Base UI (`@base-ui/react`):** ใช้ prop `render={...}` แทน `asChild` และ **ต้องใส่ `nativeButton={false}`** เสมอเมื่อส่ง element ที่ไม่ใช่ `<button>` (เช่น `<Link>`) เข้าไปใน `<Button render={...} />`
- **Real-time Sync:** ใช้ Optimistic UI + Smart Polling (`@tanstack/react-query`, หยุด poll ระหว่างลากการ์ด และปิดการลากขณะเปิด Filter หรือเปลี่ยน Sort) เพื่อรองรับ Vercel Serverless + Neon 100%
- **Security & RBAC:** ตรวจ Session + Workspace RBAC และป้องกัน IDOR ในทุก API Route (`OWNER`/`ADMIN` จัดการ Boards, Columns, Labels; `ADMIN` เชิญได้เฉพาะ `MEMBER`; `OWNER` ต้อง Transfer Ownership ก่อนออกจาก Workspace), Markdown parser ไม่อนุญาต raw HTML และบล็อก `javascript:`/`data:` URLs
- **UI & Language:** English UI สไตล์ Linear/Vercel Minimalist (Light/Dark Mode), Avatar เก็บเป็น Data URL ขนาดเล็ก (`160×160` WebP/JPEG, บล็อก SVG) เพื่อให้ทำงานบน Serverless ได้โดยไม่ต้องพึ่ง local disk
