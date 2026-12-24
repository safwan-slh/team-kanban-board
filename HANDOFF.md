# Project Handoff

**Last Updated:** 2026-12-24 12:25
**Current Branch / Phase:** `main` (Production Live at `https://team-kanban-board-beta.vercel.app`) → เตรียมพัฒนา Board Enhancements (`feat/board-enhancements`)

## 1. Current Goal (เป้าหมายหลักตอนนี้)
ต่อยอดฟีเจอร์ของ Kanban Board ทั้ง 5 รายการ (**Full Create Task Modal**, **Board Views & Sorting**, **WIP Limit & Column Colors**, **Labels / Tags สี**, และ **Checklist / Subtasks**) บนแอป **Team Kanban Board (LinearBoard)** ที่ Deploy ขึ้น Vercel Production แล้วที่ `https://team-kanban-board-beta.vercel.app`

## 2. Completed in Last Session (สิ่งที่ทำเสร็จแล้ว)
- รันตรวจสอบคุณภาพโค้ด + Build (`typecheck`, `lint`, `test` 18/18, `build`) และทดสอบ E2E บน Chrome จริงครบทุกโฟลว์ (0 Console Errors / 0 Base UI `nativeButton` warnings)
- ปรับลำดับการเช็ก `emailMismatch` ก่อน `isAlreadyMember` ในหน้า `/invite/[token]` และ `JoinWorkspaceDialog` พร้อมปุ่มรอง `Open Workspace Anyway`
- เตรียมโปรเจกต์และ Deploy ขึ้น Vercel Production สำเร็จที่ `https://team-kanban-board-beta.vercel.app` (เชื่อม GitHub auto-deploy `safwan-slh/team-kanban-board`, ตั้งค่า env vars Neon + Better Auth ครบ)
- แก้บัค Race Condition ที่สร้าง Starter Workspace ซ้ำ 2 อันตอนสมัครสมาชิก โดยเพิ่ม `pg_advisory_xact_lock` ต่อ `userId` และเปลี่ยน `router.push` + `router.refresh` เป็น `router.replace`
- ปรับ UX หลังสมัคร/ล็อกอิน: เพิ่ม `isRedirecting` state พร้อมข้อความสถานะบนปุ่มใน `auth-form.tsx`, เพิ่ม `src/app/(dashboard)/workspaces/loading.tsx`, เปลี่ยน Toast เป็น shadcn/ui (`src/components/ui/sonner.tsx`), ยุบการสร้าง Starter Workspace เป็น nested Prisma `create` รอบเดียว และ pre-create ใน Better Auth `databaseHooks.user.create.after` เพื่อลดเวลารอและแก้ปัญหาจอกระพริบสีดำที่ `/workspaces`

## 3. Files Modified Recently (ไฟล์สำคัญที่เพิ่งแก้ไข)
- `src/lib/onboarding.ts` — เพิ่ม `pg_advisory_xact_lock` และยุบการสร้าง Starter Workspace/Board/Columns/Tasks เป็น nested `create` รอบเดียว
- `src/lib/auth.ts` — เพิ่ม `baseURL` fallback, `trustedOrigins` สำหรับ Vercel และ `databaseHooks.user.create.after` สำหรับ pre-create Starter Workspace
- `src/components/auth/auth-form.tsx` — เพิ่ม `isRedirecting` state, ข้อความสถานะบนปุ่ม (`Setting up your workspace...` / `Opening your workspace...`) และใช้ `router.replace`
- `src/app/(dashboard)/workspaces/loading.tsx` — หน้าโหลดมินิมอลระหว่างเตรียม Workspace
- `src/components/ui/sonner.tsx`, `src/components/providers.tsx` — เปลี่ยน Toast มาใช้ shadcn/ui `sonner` (`base-nova`)
- `package.json` — เพิ่ม `"postinstall": "prisma generate"` และปรับ `"build": "prisma generate && next build"`

## 4. Known Issues / Blockers (ปัญหาหรือ Bug ที่ยังค้างอยู่)
- OAuth (Google / GitHub) จะเปิดปุ่มอัตโนมัติเมื่อใส่ `GOOGLE_CLIENT_ID`/`SECRET` และ `GITHUB_CLIENT_ID`/`SECRET` ใน `.env` และ Vercel Environment Variables
- ระหว่างทดสอบ E2E มีการย้ายการ์ด 1 ใบและสร้าง pending invite (`e2e-test@example.com`) ในฐานข้อมูล Demo (ไม่กระทบการทำงาน สามารถลบหรือรีเซ็ตได้ตามต้องการ)

## 5. Next Steps (ขั้นตอนถัดไปที่ต้องทำทันที — Board Enhancements Roadmap)
สร้าง branch `feat/board-enhancements` และพัฒนาตาม 3 Phase ดังนี้:
1. **Phase 1 — Full Create Task Modal + Board Views & Sorting** *(ไม่ต้องแก้ DB Schema)*
   - **Full Create Task Modal:** เพิ่มปุ่ม `New Task` บนหัวบอร์ด (และปุ่มขยายจาก Quick Add) กรอก Title, Column, Description, Priority, Assignee, Due Date ตั้งแต่ตอนสร้าง
   - **Board Views & Sorting:** สลับมุมมอง **Board / List (Table) View** + เรียงลำดับการ์ด (`Manual` / `Priority` / `Due Date`) โดยคง Drag & Drop ในโหมด Manual ครบถ้วน
2. **Phase 2 — Prisma Schema Upgrade + WIP Limit & Column Colors + Labels / Tags สี** *(อัปเดต Schema ครั้งเดียวรองรับถึง Phase 3)*
   - อัปเดต `prisma/schema.prisma`: เพิ่ม `Column.color`, `Column.wipLimit`, โมเดล `Label` + `TaskLabel` (ต่อ Board), และโมเดล `Subtask` (ต่อ Task) แล้ว push ขึ้น Neon (`npm run db:push`)
   - **WIP Limit & Column Colors:** เลือกสีแถบหัวคอลัมน์ + ตั้งขีดจำกัดจำนวนงานต่อคอลัมน์ (แสดง `3/5` และเตือนเมื่อเกิน limit)
   - **Labels / Tags สี:** จัดการ Label บนบอร์ด, ติด/ถอด Label ตอนสร้างและแก้ไข Task, แสดงป้ายสีบนการ์ด + กรองการ์ดตาม Label ได้บนแถบ Filter
3. **Phase 3 — Checklist / Subtasks**
   - เพิ่ม/ติ๊กถูก/แก้ไข/ลบรายการย่อย (Subtasks) ใน Task Detail Sheet พร้อมแถบความคืบหน้า (`2/4` + progress bar) บนการ์ดบน Board และใน List View
4. *(Optional)* ตั้งค่า Custom Domain, OAuth credentials (Google / GitHub) และ Monitoring / Log Drains บน Vercel Dashboard

## 6. Key Constraints / Decisions (ข้อตกลงสำคัญที่ห้ามลืม)
- **Stack:** Next.js 16 (App Router, `await params`/`searchParams`), React 19, TypeScript, Tailwind CSS v4, shadcn/ui (`@base-ui/react`), Prisma 7 (`prisma.config.ts` + `@prisma/adapter-pg` + output `src/generated/prisma`), Better Auth, Zod v4, Vitest
- **Base UI (`@base-ui/react`):** ใช้ prop `render={...}` แทน `asChild` และ **ต้องใส่ `nativeButton={false}`** เสมอเมื่อส่ง element ที่ไม่ใช่ `<button>` (เช่น `<Link>`) เข้าไปใน `<Button render={...} />`
- **Real-time Sync:** ใช้ Optimistic UI + Smart Polling (`@tanstack/react-query`, หยุด poll ระหว่างลากการ์ด และปิดการลากขณะเปิด Filter) เพื่อรองรับ Vercel Serverless + Neon 100%
- **Security & RBAC:** ตรวจ Session + Workspace RBAC และป้องกัน IDOR ในทุก API Route (`ADMIN` เชิญได้เฉพาะ `MEMBER`, `OWNER` ต้อง Transfer Ownership ก่อนออกจาก Workspace)
- **UI & Language:** English UI สไตล์ Linear/Vercel Minimalist (Light/Dark Mode), Avatar เก็บเป็น Data URL ขนาดเล็ก (`160×160` WebP/JPEG, บล็อก SVG) เพื่อให้ทำงานบน Serverless ได้โดยไม่ต้องพึ่ง local disk
