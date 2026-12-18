# Project Specification: Team Kanban Board (Real-time)

## 1. Overview & Tech Stack
ระบบจัดการงานแบบ Kanban Board สำหรับทำงานร่วมกันเป็นทีม รองรับหลาย Workspace, การกำหนดสิทธิ์ตามบทบาท (RBAC), การลากวาง (Drag & Drop) และการอัปเดตข้อมูลแบบ Real-time

* **Framework:** Next.js 16 (App Router, Server Actions / Route Handlers), React 19, TypeScript
* **Styling & UI:** Tailwind CSS v4, shadcn/ui (`@base-ui/react`), `lucide-react`, `next-themes`
* **Form & Validation:** `react-hook-form`, `@hookform/resolvers`, `zod` (v4)
* **Authentication:** `better-auth` (พร้อม Prisma Adapter, Email/Password + conditional Google/GitHub OAuth) + Role-Based Access Control (RBAC)
* **Database & ORM:** PostgreSQL (Neon), **Prisma ORM** (`prisma` + `@prisma/client` + `@prisma/adapter-pg`)
* **Real-time & Drag-and-Drop:** Optimistic UI + Smart Polling (`@tanstack/react-query` ~4s interval + focus refetch, paused during drag) และ Drag & Drop (`@dnd-kit/core` + `@dnd-kit/sortable`)
* **UI Language & Theme:** English UI, Linear/Vercel-inspired Minimalist (Light & Dark Mode)
* **Testing:** Vitest (RBAC Permission Matrix, Fractional Indexing, Invite Token Parsing, Zod validation)

---

## 2. ขอบเขตของระบบ (System Scope)

ระบบแบ่งออกเป็น **6 โมดูลหลัก**:

1. **ระบบสมาชิก (Authentication & Profile)**
   * สมัครสมาชิก (Register), เข้าสู่ระบบ (Login ด้วย Email/Password และ conditional Google/GitHub OAuth), ออกจากระบบ (Logout) ด้วย **Better Auth**
   * ดูและแก้ไขข้อมูลโปรไฟล์ส่วนตัว (Display Name, Avatar Upload จากเครื่องพร้อมย่อขนาดอัตโนมัติ 160×160, Change Password)
   * Auto-onboarding สร้าง Starter Workspace + Sample Board ให้อัตโนมัติสำหรับผู้ใช้ใหม่ (ยกเว้นเมื่อเข้าร่วมผ่าน Invite Link)
2. **ระบบพื้นที่ทำงานและทีม (Workspace & Member Management)**
   * สร้าง Workspace (User 1 คนสามารถสร้างหรือเป็นสมาชิกได้หลาย Workspace)
   * เชิญสมาชิกเข้าทีมด้วย Email หรือ Invite Link (Token มีวันหมดอายุ + เลือก Role + Revoke ได้ โดย `ADMIN` เชิญได้เฉพาะ `MEMBER`) พร้อมแสดงให้คัดลอกทั้ง **Invite Link** และ **Invite Code**
   * เข้าร่วม Workspace ได้หลายช่องทาง:
     * **Join Workspace Dialog** ในแอป (จาก Sidebar, Workspace Switcher และหน้า Workspaces) รองรับทั้งการวาง **Invite Link / Invite Code** เพื่อตรวจสอบรายละเอียดก่อนกดเข้าร่วม และแท็บ **Email Invitations**
     * **Email Invitations Inbox** พร้อมตัวเลขแจ้งเตือน (live badge) บน Sidebar และหน้า Workspaces รองรับทั้ง **Accept & Join** และ **Decline** (`DELETE /api/invitations/[token]`)
     * หน้า `/invite/[token]` สำหรับเปิดลิงก์เชิญโดยตรง รองรับ redirect หลังล็อกอิน/สมัครสมาชิก, แจ้งเตือนเมื่ออีเมลบัญชีไม่ตรง (`emailMismatch`) พร้อมปุ่ม **Switch Account**, และปุ่ม **Decline Invitation**
   * กำหนด/เปลี่ยนสิทธิ์สมาชิก (Role), โอนสิทธิ์ Ownership (Transfer Ownership), ออกจาก Workspace และลบสมาชิกออกจากทีม
3. **ระบบบอร์ดและคอลัมน์ (Board & Column Management)**
   * สร้าง, แก้ไข, ลบ Board ภายใต้ Workspace (สร้างคอลัมน์เริ่มต้น `To Do`, `In Progress`, `Review`, `Done` ให้อัตโนมัติ)
   * สร้าง, เปลี่ยนชื่อ, ลบ และเรียงลำดับ Column
4. **ระบบจัดการงาน (Task / Card Management)**
   * สร้าง, แก้ไข, ลบ Task ภายใน Column
   * ลากวางเปลี่ยนตำแหน่งใน Column เดียวกัน หรือย้ายข้าม Column (**Drag & Drop**)
   * กำหนดผู้รับผิดชอบ (Assignee), ระดับความสำคัญ (`LOW`, `MEDIUM`, `HIGH`), และวันครบกำหนด (Due Date)
   * Search & Filter บนบอร์ด (Keyword, Assignee, Priority, Overdue)
   * Task Detail Slide-over Sheet รวมรายละเอียดงาน, Comments และ Activity Timeline
5. **ระบบสื่อสารและประวัติ (Comments & Activity Log)**
   * คอมเมนต์พูดคุยใต้ Task (สร้าง, แก้ไข, ลบ พร้อม `updatedAt`)
   * บันทึกประวัติการเปลี่ยนแปลงที่สำคัญใน `ActivityLog` (แสดงทั้ง Timeline ใต้ Task Detail และ Board Activity Feed)
6. **ระบบ Real-time Sync**
   * อัปเดตสถานะบนบอร์ดทันทีเมื่อมีการสร้าง แก้ไข ลบ หรือลากวาง Task/Column ด้วย Optimistic UI + Smart Polling (`@tanstack/react-query`) ที่รองรับ Next.js Serverless และ Neon PostgreSQL

---

## 3. กลุ่มผู้ใช้งานในระบบ (User Roles)

ระบบมีผู้ใช้งานทั้งหมด **3 ระดับสิทธิ์ (Roles)** โดยผูกสิทธิ์แยกตามแต่ละ Workspace (User 1 คนสามารถเป็น `OWNER` ใน Workspace A และเป็น `MEMBER` ใน Workspace B ได้):

1. **`OWNER` (เจ้าของ Workspace):** ผู้ที่สร้าง Workspace มีสิทธิ์ควบคุมสูงสุดทุกอย่าง รวมถึงการลบ Workspace และการแต่งตั้ง/ปลด `ADMIN`
2. **`ADMIN` (ผู้ดูแลทีม):** ช่วยจัดการบอร์ด, คอลัมน์ และดูแลสมาชิกทั่วไป (`MEMBER`) ได้ แต่ไม่สามารถลบ Workspace หรือเปลี่ยนสิทธิ์ของ `OWNER`/`ADMIN` ได้
3. **`MEMBER` (สมาชิกทั่วไป):** ผู้ปฏิบัติงานหลัก สามารถสร้าง/แก้ไข/ลากวาง Task และคอมเมนต์ได้ แต่ไม่สามารถตั้งค่าระดับ Workspace หรือจัดการโครงสร้างบอร์ด/คอลัมน์ได้

---

## 4. ตารางสิทธิ์การใช้งาน (Permission Matrix)

| ระบบ / ฟังก์ชัน | OWNER | ADMIN | MEMBER |
| :--- | :---: | :---: | :---: |
| **Workspace** | | | |
| แก้ไขชื่อ / ตั้งค่า Workspace | ✅ | ✅ | ❌ |
| ลบ Workspace | ✅ | ❌ | ❌ |
| **สมาชิก (Members)** | | | |
| ดูรายชื่อสมาชิกใน Workspace | ✅ | ✅ | ✅ |
| เชิญสมาชิกใหม่เข้า Workspace | ✅ | ✅ | ❌ |
| เปลี่ยน Role สมาชิก (`ADMIN` ↔ `MEMBER`) | ✅ | ❌ | ❌ |
| ลบสมาชิกออกจาก Workspace | ✅ | ✅ *(เฉพาะ MEMBER)* | ❌ |
| กดออกจาก Workspace เอง | ❌ *(ต้องโอนสิทธิ์ก่อน)* | ✅ | ✅ |
| **บอร์ด & คอลัมน์ (Boards & Columns)** | | | |
| ดูบอร์ดและคอลัมน์ | ✅ | ✅ | ✅ |
| สร้าง / แก้ไข / ลบ Board | ✅ | ✅ | ❌ |
| สร้าง / แก้ไข / ลบ / เรียงลำดับ Column | ✅ | ✅ | ❌ |
| **งาน (Tasks / Cards)** | | | |
| ดู / สร้าง / แก้ไข / ลากวาง (Drag & Drop) Task | ✅ | ✅ | ✅ |
| มอบหมายงาน (Assign) ให้สมาชิกใน Workspace | ✅ | ✅ | ✅ |
| ลบ Task | ✅ | ✅ | ✅ *(เฉพาะที่ตัวเองสร้าง)* |
| **คอมเมนต์ (Comments)** | | | |
| อ่านและเพิ่มคอมเมนต์ | ✅ | ✅ | ✅ |
| แก้ไข / ลบคอมเมนต์ | ✅ | ✅ | ✅ *(เฉพาะของตัวเอง)* |

---

## 5. โครงสร้าง Database (Prisma ORM + Neon PostgreSQL)

### ตารางหลัก (`prisma/schema.prisma`)
1. **Auth Models (จัดการโดย `better-auth`):** `User`, `Session`, `Account`, `Verification` *(ใช้ Prisma Adapter ของ Better Auth ไม่ต้องเก็บ `passwordHash` เอง)*
2. **`Workspace`**: `id (String @id @default(uuid()))`, `name`, `createdAt`
3. **`WorkspaceMember`**: `id`, `workspaceId`, `userId (relation -> User.id)`, `role (enum WorkspaceRole: OWNER | ADMIN | MEMBER)`, `joinedAt`
   * *Constraint:* `@@unique([workspaceId, userId])` ป้องกันการเข้าซ้ำ
4. **`Board`**: `id`, `workspaceId`, `title`, `createdAt`
5. **`Column`**: `id`, `boardId`, `title`, `position (Int)`, `createdAt`
6. **`Task`**: `id`, `columnId`, `title`, `description?`, `priority (enum TaskPriority: LOW | MEDIUM | HIGH)`, `position (Float)`, `dueDate?`, `assigneeId? (relation -> User.id)`, `creatorId (relation -> User.id)`, `createdAt`, `updatedAt`
   * *Index:* `@@index([columnId, position])`
   * *Ordering:* ใช้ Fractional Indexing (`Float`) เพื่อให้การ Drag & Drop อัปเดตตำแหน่งแค่แถวเดียว
7. **`Comment`**: `id`, `taskId`, `authorId (relation -> User.id)`, `content`, `createdAt`, `updatedAt`
8. **`WorkspaceInvitation`**: `id`, `workspaceId`, `email?`, `token @unique`, `role (WorkspaceRole)`, `status (InvitationStatus)`, `invitedById`, `expiresAt`, `createdAt`
9. **`ActivityLog`**: `id`, `boardId`, `taskId?`, `actorId`, `action (ActivityAction)`, `metadata? (Json)`, `createdAt`

### กฎการลบข้อมูล (Referential Integrity)
* ลบ Workspace → ลบ Members, Boards, Columns, Tasks, Comments ตามอัตโนมัติ (`onDelete: Cascade`)
* ลบ User ที่เป็น `assignee` ของ Task → Task ไม่หาย แต่เปลี่ยน `assigneeId` เป็น `null` (`onDelete: SetNull`)

---

## 6. กฎความปลอดภัยที่ต้องบังคับใช้ (Security Rules)
* ทุก Server Action และ Route Handler ภายใต้ Workspace/Board/Task ต้องตรวจ Session ผ่าน `better-auth` (`auth.api.getSession`) และตรวจ **Workspace RBAC** (เช็กว่า `userId` เป็นสมาชิกของ Workspace นั้นจริงและมี Role ตรงตามตารางสิทธิ์)
* ใช้ `server-only` ในไฟล์ Database และ Auth Helper เพื่อป้องกันไม่ให้โค้ดฝั่ง Server หลุดไปฝั่ง Client
* Validate input ทุกตัวด้วย `zod` ก่อนบันทึกลง Database
* ป้องกัน IDOR: ห้ามให้ User เข้าถึงหรือแก้ไขข้อมูลของ Workspace ที่ตัวเองไม่ได้เป็นสมาชิก
* เก็บ Secret Keys (`DATABASE_URL`, `BETTER_AUTH_SECRET`) ไว้ใน `.env` เท่านั้น
