# Project Handoff

**Last Updated:** 2026-12-24 09:18
**Current Branch / Phase:** Deployed to Vercel Production (Team Kanban Board — Next.js 16 + Prisma 7 + Better Auth)

## 1. Current Goal (เป้าหมายหลักตอนนี้)
ดูแลและต่อยอดแอป **Team Kanban Board (LinearBoard)** ที่ Deploy ขึ้น Vercel Production แล้วที่ `https://team-kanban-board-beta.vercel.app` (ครบทั้ง 6 โมดูล: Auth, Multi-Workspace RBAC, Invite Link/Email, Boards/Columns/Tasks + Drag & Drop, Comments/Activity Log, Smart Polling Real-time Sync)

## 2. Completed in Last Session (สิ่งที่ทำเสร็จแล้ว)
- รันตรวจสอบคุณภาพโค้ดและ Build ครบชุด (`npm run typecheck`, `npm run lint`, `npm run test` 4 ไฟล์ / 18 tests, `npm run build`) ผ่านสมบูรณ์
- ทดสอบ End-to-End บน Chrome จริง (`http://localhost:3000`) ครบทุกโฟลว์: Landing, Login บัญชี Demo (`owner@demo.com` / `admin@demo.com` / `member@demo.com`), Inset Sidebar + Breadcrumbs + Member Avatar Group, Kanban Drag & Drop (persist หลัง reload + บันทึก Activity Log), Comments, อัปโหลด Avatar 160×160 WebP, Invite Link/Email และ RBAC ครบทั้ง 3 roles — ยืนยัน **0 Console Errors / 0 Warnings / 0 Base UI `nativeButton` warnings**
- ปรับลำดับการเช็ก `emailMismatch` ก่อน `isAlreadyMember` ในหน้า `/invite/[token]` และ `JoinWorkspaceDialog` พร้อมเพิ่มปุ่มรอง `Open Workspace Anyway` และยืนยันผลบนเบราว์เซอร์แล้ว
- เตรียมความพร้อมสำหรับ Vercel Production: เพิ่ม `"postinstall": "prisma generate"` และ `"build": "prisma generate && next build"` ใน `package.json` และเพิ่ม `baseURL` fallback + `trustedOrigins` (รองรับ Production & Preview URLs) ใน `src/lib/auth.ts`
- ลิงก์โปรเจกต์ `safwansalaeh464-gmailcoms-projects/team-kanban-board` (เชื่อม GitHub `safwan-slh/team-kanban-board`), ตั้งค่า Environment Variables บน Vercel ครบ (`DATABASE_URL`, `DATABASE_URL_UNPOOLED`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `NEXT_PUBLIC_APP_URL`) และ Deploy ขึ้น Production สำเร็จที่ `https://team-kanban-board-beta.vercel.app` (HTTP `200 OK`, 0 runtime error logs)

## 3. Files Modified Recently (ไฟล์สำคัญที่เพิ่งแก้ไข)
- `package.json` — เพิ่ม `"postinstall": "prisma generate"` และปรับ `"build": "prisma generate && next build"`
- `src/lib/auth.ts` — เพิ่ม `baseURL` fallback จาก `VERCEL_PROJECT_PRODUCTION_URL` / `VERCEL_URL` และตั้งค่า `trustedOrigins` สำหรับ Vercel Production/Preview
- `src/app/invite/[token]/page.tsx` — เช็ก `emailMismatch` ก่อน `isAlreadyMember` และเพิ่มปุ่มรอง `Open Workspace Anyway`
- `src/components/workspaces/join-workspace-dialog.tsx` — เช็ก `emailMismatch` ก่อน `isAlreadyMember` ให้สอดคล้องกับหน้า `/invite/[token]`
- `HANDOFF.md` — อัปเดตสถานะหลังทดสอบ E2E และ Deploy ขึ้น Vercel Production

## 4. Known Issues / Blockers (ปัญหาหรือ Bug ที่ยังค้างอยู่)
- OAuth (Google / GitHub) จะเปิดปุ่มอัตโนมัติเมื่อใส่ `GOOGLE_CLIENT_ID`/`SECRET` และ `GITHUB_CLIENT_ID`/`SECRET` ใน `.env` และ Vercel Environment Variables
- ระหว่างทดสอบ E2E มีการย้ายการ์ด 1 ใบและสร้าง pending invite (`e2e-test@example.com`) ในฐานข้อมูล Demo (ไม่กระทบการทำงาน สามารถลบหรือรีเซ็ตได้ตามต้องการ)

## 5. Next Steps (ขั้นตอนถัดไปที่ต้องทำทันที)
1. ทดสอบ Smoke Test บน Production URL (`https://team-kanban-board-beta.vercel.app`) ด้วยบัญชี Demo (`owner@demo.com` / `Password123!`)
2. *(Optional)* ตั้งค่า Custom Domain และเพิ่ม OAuth credentials (Google / GitHub) บน Vercel Dashboard หากต้องการเปิด Social Login
3. *(Optional)* ตั้งค่า Monitoring / Log Drains หรือเพิ่มฟีเจอร์ใหม่ตาม roadmap

## 6. Key Constraints / Decisions (ข้อตกลงสำคัญที่ห้ามลืม)
- **Stack:** Next.js 16 (App Router, `await params`/`searchParams`), React 19, TypeScript, Tailwind CSS v4, shadcn/ui (`@base-ui/react`), Prisma 7 (`prisma.config.ts` + `@prisma/adapter-pg` + output `src/generated/prisma`), Better Auth, Zod v4, Vitest
- **Base UI (`@base-ui/react`):** ใช้ prop `render={...}` แทน `asChild` และ **ต้องใส่ `nativeButton={false}`** เสมอเมื่อส่ง element ที่ไม่ใช่ `<button>` (เช่น `<Link>`) เข้าไปใน `<Button render={...} />`
- **Real-time Sync:** ใช้ Optimistic UI + Smart Polling (`@tanstack/react-query`, หยุด poll ระหว่างลากการ์ด และปิดการลากขณะเปิด Filter) เพื่อรองรับ Vercel Serverless + Neon 100%
- **Security & RBAC:** ตรวจ Session + Workspace RBAC และป้องกัน IDOR ในทุก API Route (`ADMIN` เชิญได้เฉพาะ `MEMBER`, `OWNER` ต้อง Transfer Ownership ก่อนออกจาก Workspace)
- **UI & Language:** English UI สไตล์ Linear/Vercel Minimalist (Light/Dark Mode), Avatar เก็บเป็น Data URL ขนาดเล็ก (`160×160` WebP/JPEG, บล็อก SVG) เพื่อให้ทำงานบน Serverless ได้โดยไม่ต้องพึ่ง local disk
