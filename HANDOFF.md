# Project Handoff

**Last Updated:** 2026-12-24 13:53
**Current Branch / Phase:** `main` (Production Live at `https://team-kanban-board-beta.vercel.app`) → เตรียมพัฒนา **Board Power Features v2** (`feat/board-power-features`)

## 1. Current Goal (เป้าหมายหลักตอนนี้)
ต่อยอดฟีเจอร์ระดับ Power-User ให้หน้า Kanban Board ของ **Team Kanban Board (LinearBoard)** ให้ใช้งานจริงในทีมได้ลื่นและครบเครื่องยิ่งขึ้น (Quick Card Menu, My Tasks Filter, Keyboard Shortcuts, Markdown Description, Grouped List View, Command Palette `⌘K`, Calendar View และ Board Analytics)

## 2. Completed in Last Session (สิ่งที่ทำเสร็จแล้ว)
- **Board Enhancements Phases 1–3 (Merged เข้า `main` และ Push ขึ้น GitHub/Vercel Production แล้วที่ commit `523696f`):**
  - **Phase 1:** Full Create Task Modal (`New Task` บนหัวบอร์ด + ปุ่มขยายจาก Quick Add ในแต่ละคอลัมน์), สลับมุมมอง **Board / List (Table) View** และ **Sorting** (`Manual` / `Priority` / `Due Date`) โดยคง Drag & Drop ในโหมด `Manual`
  - **Phase 2:** อัปเดต Prisma Schema (`Column.color`, `Column.wipLimit`, `Label`, `TaskLabel`, `Subtask`) + `npm run db:push` ขึ้น Neon, เพิ่ม **Column Colors & WIP Limit** (8 สี, แถบสีหัวคอลัมน์, เตือนเมื่อเกิน limit), เพิ่ม **Labels / Tags สี** (จัดการต่อบอร์ดด้วย RBAC, ติด/ถอดบน Task พร้อมกัน IDOR ข้ามบอร์ด, กรองตาม Label ได้), นำป้าย `Live / Syncing...` ออก, ยุบตัวกรองลงใน **Filter Popover** พร้อม Active Filter Chips แถวแยกด้านล่าง และเพิ่ม `hasLatestDelegates` ใน `src/lib/prisma.ts`
  - **Phase 3:** เพิ่ม **Checklist / Subtasks** (`POST /api/tasks/[taskId]/subtasks`, `PATCH`/`DELETE /api/subtasks/[subtaskId]`) ใน `TaskDetailSheet` พร้อม Progress Bar, แสดง **Circular Progress Ring** บนการ์ดใน Board View และ progress indicator ใน List View
- **Verification:** `typecheck`, `lint`, `test` (**22/22 tests**), `build` และ E2E บน Chrome จริงผ่านครบ **7/7 ขั้นตอน** (0 Console Errors / 0 Base UI `nativeButton` warnings)

## 3. Files Modified / Added Recently (ไฟล์สำคัญที่เพิ่งเพิ่มและแก้ไข)
- `prisma/schema.prisma`, `src/lib/prisma.ts` — เพิ่ม `Column.color`, `Column.wipLimit`, `Label`, `TaskLabel`, `Subtask` และ auto-refresh dev client
- `src/lib/board-colors.ts`, `src/lib/task-sort.ts`, `src/lib/rbac.ts`, `src/lib/auth-guard.ts` — ชุดสี 8 สี, Sorting/List flattening, RBAC `canManageLabels` และ IDOR guards (`requireLabelAccess`, `requireSubtaskAccess`)
- `src/lib/validations/board.ts`, `src/lib/validations/task.ts`, `src/types/kanban.ts` — Zod schemas และ TypeScript types สำหรับ Column color/WIP, Labels และ Subtasks
- `src/app/api/boards/[boardId]/labels/route.ts`, `src/app/api/labels/[labelId]/route.ts`, `src/app/api/tasks/[taskId]/subtasks/route.ts`, `src/app/api/subtasks/[subtaskId]/route.ts` — APIs จัดการ Labels และ Subtasks
- `src/components/kanban/create-task-dialog.tsx`, `src/components/kanban/board-list-view.tsx`, `src/components/kanban/column-settings-dialog.tsx`, `src/components/kanban/manage-labels-dialog.tsx`, `src/components/kanban/label-badge.tsx` — คอมโพเนนต์ใหม่สำหรับ Board Enhancements
- `src/components/kanban/kanban-board-client.tsx`, `src/components/kanban/kanban-column.tsx`, `src/components/kanban/task-card.tsx`, `src/components/kanban/task-detail-sheet.tsx` — Filter Popover, Column Color/WIP, Circular Progress Ring และ Checklist UI
- `src/lib/__tests__/task-sort.test.ts`, `src/lib/__tests__/validations.test.ts`, `src/lib/__tests__/rbac.test.ts` — Unit tests รวม 22/22

## 4. Known Issues / Blockers (ปัญหาหรือ Bug ที่ยังค้างอยู่)
- OAuth (Google / GitHub) จะเปิดปุ่มอัตโนมัติเมื่อใส่ `GOOGLE_CLIENT_ID`/`SECRET` และ `GITHUB_CLIENT_ID`/`SECRET` ใน `.env` และ Vercel Environment Variables
- ระหว่างทดสอบ E2E มีการสร้าง Label `Frontend`, การ์ด `E2E Full Modal Task` และตั้ง WIP Limit `1` บนคอลัมน์ `To Do` ในบอร์ด `Getting Started` (ไม่กระทบการทำงาน สามารถลบหรือปรับคืนได้ตามต้องการ)

## 5. Next Steps (ขั้นตอนถัดไป — Board Power Features v2 Roadmap)
สร้าง branch `feat/board-power-features` จาก `main` และพัฒนาตาม 3 Phase ดังนี้ *(ทุก Phase ใช้ Schema ปัจจุบันได้ทันที ไม่ต้อง Migrate DB เพิ่ม)*:

1. **Phase 1 — Quick Wins (Productivity & Fast Actions)**
   - **Quick Card Menu (`...` บนการ์ด):** เมนู hover บน `TaskCard` สำหรับเปลี่ยน Priority, **Assign to me**, **Duplicate Task** (เพิ่ม endpoint `POST /api/tasks/[taskId]/duplicate` คัดลอกการ์ดพร้อม Labels & Subtasks) หรือ Delete ได้ทันทีโดยไม่ต้องเปิด Detail Sheet
   - **ปุ่ม Quick Filter `My Tasks`:** ปุ่ม toggle กดทีเดียวบน Toolbar เพื่อกรองเฉพาะงานที่ Assign ให้ผู้ใช้ปัจจุบัน
   - **Keyboard Shortcuts:** กด `C` เปิด New Task Modal, `/` โฟกัสช่อง Search, `1`/`2`/`3` สลับมุมมอง, `Esc` ปิด Modal/Sheet (ปิดอัตโนมัติขณะพิมพ์ใน input/textarea)

2. **Phase 2 — Rich Views & Navigation (Power-User UX)**
   - **Markdown Description ใน Task Detail Sheet:** รองรับการเขียนและแสดงผล Markdown (ตัวหนา, bullet/numbered list, code block, ลิงก์คลิกได้) แบบปลอดภัย (sanitize/no raw HTML) พร้อมสลับ Edit / Preview
   - **Grouped List View:** เพิ่มตัวเลือก Group By ในมุมมอง List (`None` / `Status` / `Priority` / `Assignee`) พร้อมปุ่มพับ/กางแต่ละกลุ่มและตัวนับจำนวนงาน
   - **Command Palette (`⌘K` / `Ctrl+K`):** ค้นหา Task ข้ามคอลัมน์, สลับบอร์ดใน Workspace, สร้าง Task ใหม่, สลับมุมมอง และสลับ Light/Dark Theme จากคีย์บอร์ด

3. **Phase 3 — Calendar View & Board Insights**
   - **Calendar View (`Board | List | Calendar`):** เพิ่มมุมมองปฏิทินรายเดือนแสดงงานตาม Due Date (พร้อมสี Priority/Label) และคลิกที่วันที่เพื่อเปิด Create Task Modal พร้อม prefill Due Date นั้นทันที
   - **Board Analytics / Summary:** แผง/Modal สรุปภาพรวมบอร์ด (% งานเสร็จ, จำนวนงานแยกตาม Column และ Priority, งาน Overdue และภาระงานรายคนในทีม)

4. *(Optional)* ตั้งค่า Custom Domain, OAuth credentials (Google / GitHub) และ Monitoring / Log Drains บน Vercel Dashboard

## 6. Key Constraints / Decisions (ข้อตกลงสำคัญที่ห้ามลืม)
- **Stack:** Next.js 16 (App Router, `await params`/`searchParams`), React 19, TypeScript, Tailwind CSS v4, shadcn/ui (`@base-ui/react`), Prisma 7 (`prisma.config.ts` + `@prisma/adapter-pg` + output `src/generated/prisma`), Better Auth, Zod v4, Vitest
- **Base UI (`@base-ui/react`):** ใช้ prop `render={...}` แทน `asChild` และ **ต้องใส่ `nativeButton={false}`** เสมอเมื่อส่ง element ที่ไม่ใช่ `<button>` (เช่น `<Link>`) เข้าไปใน `<Button render={...} />`
- **Real-time Sync:** ใช้ Optimistic UI + Smart Polling (`@tanstack/react-query`, หยุด poll ระหว่างลากการ์ด และปิดการลากขณะเปิด Filter หรือเปลี่ยน Sort) เพื่อรองรับ Vercel Serverless + Neon 100%
- **Security & RBAC:** ตรวจ Session + Workspace RBAC และป้องกัน IDOR ในทุก API Route (`OWNER`/`ADMIN` จัดการ Boards, Columns, Labels; `ADMIN` เชิญได้เฉพาะ `MEMBER`; `OWNER` ต้อง Transfer Ownership ก่อนออกจาก Workspace)
- **UI & Language:** English UI สไตล์ Linear/Vercel Minimalist (Light/Dark Mode), Avatar เก็บเป็น Data URL ขนาดเล็ก (`160×160` WebP/JPEG, บล็อก SVG) เพื่อให้ทำงานบน Serverless ได้โดยไม่ต้องพึ่ง local disk
