# Project Handoff

**Last Updated:** 2026-12-24 06:35
**Current Branch / Phase:** MVP Complete & UI Polish (Team Kanban Board — Next.js 16 + Prisma 7 + Better Auth)

## 1. Current Goal (เป้าหมายหลักตอนนี้)
สร้างและขัดเกลาแอป **Team Kanban Board (LinearBoard)** ครบทั้ง 6 โมดูล (Auth, Multi-Workspace RBAC, Invite Link/Email, Boards/Columns/Tasks + Drag & Drop, Comments/Activity Log, Smart Polling Real-time Sync) ให้พร้อมทดสอบใช้งานจริงกับ Neon PostgreSQL และ Deploy

## 2. Completed in Last Session (สิ่งที่ทำเสร็จแล้ว)
- อัปเดต [PROJECT_SPEC.md](PROJECT_SPEC.md) และวางโครงสร้างโปรเจกต์ Next.js 16 + Tailwind v4 + shadcn/ui (`@base-ui/react`) + Prisma 7 (`@prisma/adapter-pg`) + Better Auth + TanStack Query + `@dnd-kit` + Vitest ครบทั้ง 6 โมดูล (22 API routes + หน้าจอครบทุกฟีเจอร์ + 18 Vitest unit tests)
- เพิ่มระบบเข้าร่วม Workspace ผ่าน **Invite Link / Invite Code** และ **Email Invitations** (`JoinWorkspaceDialog` พร้อมแท็บตรวจสอบลิงก์/โค้ด, live badge, กด Accept/Decline และตรวจ `emailMismatch` พร้อมปุ่ม Switch Account) และแก้บั๊ก React Query cache ที่ซ่อน `pendingInvitations`
- ปรับขนาด `JoinWorkspaceDialog` ให้กะทัดรัด (`max-w-[440px]`, จัด `<DialogFooter>` นอก `<TabsContent>`) และเพิ่มความเข้ม backdrop ของ `DialogOverlay`
- เปลี่ยนระบบรูปโปรไฟล์จาก Avatar URL เป็น **อัปโหลดไฟล์จากเครื่องพร้อมครอปตรงกลางและย่อขนาดอัตโนมัติ (160×160 WebP/JPEG)** เก็บใน `user.image` พร้อม validate ฝั่ง server
- เพิ่ม **Top Navbar** พร้อม **Dynamic Breadcrumbs**, กลุ่ม Avatar สมาชิกทางขวาของ Navbar (`AvatarGroup`) และปรับ layout เป็น **Inset Sidebar**
- แก้คำเตือน Base UI `nativeButton` โดยเพิ่ม `nativeButton={false}` ในทุกจุดที่ใช้ `<Button render={<Link ... />} />` (14 จุดใน 5 ไฟล์)

## 3. Files Modified Recently (ไฟล์สำคัญที่เพิ่งแก้ไข)
- `src/app/(dashboard)/workspaces/[workspaceId]/page.tsx` — เพิ่ม `nativeButton={false}` ให้ปุ่ม Members และ Open
- `src/app/page.tsx` — เพิ่ม `nativeButton={false}` ให้ปุ่ม `<Link>` ทั้งหมดบนหน้า Landing
- `src/app/invite/[token]/page.tsx` — รองรับ `emailMismatch` + Switch Account, ปุ่ม Decline และเพิ่ม `nativeButton={false}`
- `src/components/workspaces/workspaces-client.tsx` — เพิ่มปุ่ม Join Workspace, Decline invite และ `nativeButton={false}`
- `src/components/kanban/kanban-board-client.tsx` — เพิ่ม `nativeButton={false}` ให้ปุ่ม Back to Workspace
- `src/components/layout/dashboard-shell.tsx` — เพิ่ม Inset Sidebar, Top Navbar + Breadcrumbs, กลุ่ม Avatar สมาชิก และปุ่ม Join/Invitations
- `src/components/workspaces/join-workspace-dialog.tsx` — Dialog เข้าร่วม Workspace (Invite Link/Code + Email Invitations) ขนาดกะทัดรัด `max-w-[440px]`
- `src/components/ui/dialog.tsx` — เพิ่มความเข้ม backdrop และ `shadow-lg`
- `src/app/(dashboard)/profile/page.tsx`, `src/lib/avatar-upload.ts`, `src/lib/validations/profile.ts` — อัปโหลด Avatar จากเครื่องพร้อมย่อขนาดอัตโนมัติ 160×160
- `src/app/globals.css` — ปรับโทน `--sidebar` และ `--sidebar-accent` สำหรับ Inset Sidebar (Light/Dark)

## 4. Known Issues / Blockers (ปัญหาหรือ Bug ที่ยังค้างอยู่)
- ยังไม่ได้รัน `npm run typecheck`, `npm run lint`, `npm run test`, `npm run build` ซ้ำหลังจากแก้ `nativeButton={false}` ในโฟลเดอร์ `/Users/macbook/Developer/WEB/team-kanban-board` (ต้องรันยืนยันใน session ถัดไป)
- OAuth (Google / GitHub) จะเปิดปุ่มอัตโนมัติเมื่อใส่ `GOOGLE_CLIENT_ID`/`SECRET` และ `GITHUB_CLIENT_ID`/`SECRET` ใน `.env`

## 5. Next Steps (ขั้นตอนถัดไปที่ต้องทำทันที)
1. รันตรวจสอบใน `/Users/macbook/Developer/WEB/team-kanban-board`: `npm run typecheck && npm run lint && npm run test && npm run build`
2. ทดสอบ End-to-End บนเบราว์เซอร์จริง (`npm run dev`): ล็อกอินด้วยบัญชี Demo (`owner@demo.com` / `admin@demo.com` / `member@demo.com` รหัส `Password123!`), ทดสอบ Drag & Drop, RBAC, Join via Invite Link/Email, อัปโหลด Avatar และเช็ก Console ว่าไม่มี Base UI warning เหลือ
3. เตรียม Deploy ขึ้น Vercel (ตั้งค่า env vars ของ Neon และ Better Auth `BETTER_AUTH_URL` / `NEXT_PUBLIC_APP_URL` สำหรับ production)

## 6. Key Constraints / Decisions (ข้อตกลงสำคัญที่ห้ามลืม)
- **Stack:** Next.js 16 (App Router, `await params`/`searchParams`), React 19, TypeScript, Tailwind CSS v4, shadcn/ui (`@base-ui/react`), Prisma 7 (`prisma.config.ts` + `@prisma/adapter-pg` + output `src/generated/prisma`), Better Auth, Zod v4, Vitest
- **Base UI (`@base-ui/react`):** ใช้ prop `render={...}` แทน `asChild` และ **ต้องใส่ `nativeButton={false}`** เสมอเมื่อส่ง element ที่ไม่ใช่ `<button>` (เช่น `<Link>`) เข้าไปใน `<Button render={...} />`
- **Real-time Sync:** ใช้ Optimistic UI + Smart Polling (`@tanstack/react-query`, หยุด poll ระหว่างลากการ์ด และปิดการลากขณะเปิด Filter) เพื่อรองรับ Vercel Serverless + Neon 100%
- **Security & RBAC:** ตรวจ Session + Workspace RBAC และป้องกัน IDOR ในทุก API Route (`ADMIN` เชิญได้เฉพาะ `MEMBER`, `OWNER` ต้อง Transfer Ownership ก่อนออกจาก Workspace)
- **UI & Language:** English UI สไตล์ Linear/Vercel Minimalist (Light/Dark Mode), Avatar เก็บเป็น Data URL ขนาดเล็ก (`160×160` WebP/JPEG, บล็อก SVG) เพื่อให้ทำงานบน Serverless ได้โดยไม่ต้องพึ่ง local disk
