# 📱 PP-Fix Tracking

ระบบติดตามสถานะใบรับซ่อมมือถือออนไลน์ สำหรับร้านซ่อมมือถือ
**Frontend:** HTML/CSS/Vanilla JS · **Backend:** PocketBase · **Deploy:** Coolify / Docker

---

## ✨ ฟีเจอร์

- 🔍 ลูกค้ากรอก **เลขที่ใบซ่อม + เบอร์โทร** เพื่อดูสถานะแบบเรียลไทม์
- 📊 Timeline 4 ขั้นตอน: รับเครื่อง → กำลังซ่อม → ซ่อมเสร็จ → ส่งมอบแล้ว
- 🔐 ลูกค้าเห็นเฉพาะใบซ่อมของตัวเอง (กรองด้วย ticket + phone)
- 📱 Responsive — ใช้ได้ทั้งมือถือและคอมพิวเตอร์
- 🪶 เบา เร็ว — frontend image แค่ ~40MB

---

## 📂 โครงสร้างโปรเจกต์

```
pp-fix-tracking/
├── frontend/                          ← หน้าเว็บลูกค้า
│   ├── index.html                     ← หน้าเช็กสถานะ
│   ├── css/style.css
│   └── js/app.js                      ← เรียก PocketBase SDK
├── pocketbase/
│   ├── Dockerfile                     ← image สำหรับ backend
│   └── pb_migrations/
│       └── 1700000000_init_repairs.js  ← สร้างตาราง repairs อัตโนมัติ
├── Dockerfile.frontend                ← image สำหรับ frontend (nginx)
├── docker-compose.yml                 ← รวม 2 services
├── nginx.conf
├── .env.example
└── README.md
```

---

## 🚀 วิธี Deploy บน Coolify (ขั้นตอนง่าย ๆ สำหรับมือใหม่)

### 1. Push โปรเจกต์ขึ้น GitHub

```bash
cd pp-fix-tracking
git init
git add .
git commit -m "init: pp-fix tracking"
git branch -M main
git remote add origin https://github.com/<your-username>/pp-fix-tracking.git
git push -u origin main
```

> ⚠️ **อย่า push ไฟล์ `.env`** — ใน `.gitignore` มี ignore ไว้แล้ว

### 2. สร้าง Resource ใน Coolify

1. Login เข้า **Coolify Dashboard**
2. ไปที่ **Projects** → **+ New Resource**
3. เลือก **Docker Compose** (แนะนำ)
4. กรอก **Git Repository URL** = `https://github.com/<your-username>/pp-fix-tracking.git`
5. กด **Deploy**

### 3. ตั้งค่า Environment Variables

ในหน้า Resource → **Environment Variables** ใส่:

| Key | Value (ตัวอย่าง) |
|---|---|
| `PB_ADMIN_EMAIL` | `admin@ppfix.local` |
| `PB_ADMIN_PASSWORD` | `StrongPass!2026` |

> 🔐 **แนะนำ:** รหัสผ่านอย่างน้อย 10 ตัวอักษร ผสมตัวเลข+ตัวใหญ่+อักษรพิเศษ

### 4. ตั้งค่า Domain + Port

ใน Coolify:

- **Frontend service** → map domain เช่น `track.your-shop.com` → port `80`
- **PocketBase service** → map domain เช่น `pb.your-shop.com` → port `8090`

หรือถ้า deploy แบบ simple: map port `80` → frontend, port `8090` → PocketBase

### 5. รอ Build เสร็จ + ตรวจสอบ

หลัง Deploy เสร็จ:

- เข้า `https://track.your-shop.com` → จะเห็นหน้าเช็กสถานะ
- เข้า `https://pb.your-shop.com/_/` → หน้า PocketBase Admin (login ด้วย email/password ที่ตั้งไว้)
- Migrations จะถูกรัน **อัตโนมัติ** ครั้งแรกที่ start → สร้าง collection `repairs` ให้เลย

---

## 🔧 แก้ค่า PocketBase URL ใน Frontend

เปิดไฟล์ `frontend/js/app.js` แก้บรรทัดนี้:

```js
const POCKETBASE_URL = "https://pb.your-shop.com";
```

เปลี่ยนเป็น domain ที่ Coolify ให้ PocketBase จริง ๆ แล้ว commit + push ใหม่ (Coolify จะ rebuild ให้อัตโนมัติ)

---

## 🗄️ โครงสร้างตาราง `repairs`

| Field | Type | Required | คำอธิบาย |
|---|---|---|---|
| `ticket_number` | text | ✓ | เลขที่ใบรับซ่อม เช่น `REP-2026-0001` (unique) |
| `customer_name` | text | ✓ | ชื่อ-นามสกุลลูกค้า |
| `customer_phone` | text | ✓ | เบอร์โทร (ใช้ verify ตอนลูกค้าเช็ก) |
| `device_brand` | text | | ยี่ห้อ เช่น Apple / Samsung |
| `device_model` | text | | รุ่น เช่น iPhone 14 Pro |
| `device_imei` | text | | IMEI / Serial (ถ้ามี) |
| `issue_description` | editor | | อาการเสีย |
| `status` | select | ✓ | `received` / `repairing` / `completed` / `delivered` |
| `received_date` | date | ✓ | วันรับเครื่อง |
| `estimated_completion` | date | | กำหนดเสร็จ (โดยประมาณ) |
| `completed_date` | date | | วันซ่อมเสร็จจริง |
| `delivered_date` | date | | วันส่งมอบ |
| `price` | number | | ค่าซ่อม |
| `price_remark` | text | | หมายเหตุค่าใช้จ่าย |
| `notes` | editor | | หมายเหตุจากช่าง |
| `accessories` | text | | อุปกรณ์ที่รับพร้อมเครื่อง |

> **Mapping ข้อความภาษาไทย:**
> - `received` = รับเครื่อง (ฟ้า)
> - `repairing` = กำลังซ่อม (ส้ม)
> - `completed` = ซ่อมเสร็จ (เขียว)
> - `delivered` = ส่งมอบแล้ว (เทา)

---

## 🔒 ความปลอดภัย (ทำตามนี้ทันทีหลัง Deploy)

### A. PocketBase Admin Dashboard

1. **เปลี่ยนรหัสผ่าน admin** (ถ้าใช้ env vars ตอนแรก → login แล้วเปลี่ยนทันที)
   - เข้า `https://pb.your-shop.com/_/` → **Settings** → **Change password**
2. **ตั้ง 2FA (TOTP)** → **Settings** → **2FA** → Enable

### B. API Rules (ตั้งใน Migration ให้แล้ว แต่เช็คอีกที)

ใน Admin UI ไปที่ **Collections** → **repairs** → **API Rules** ตรวจว่า:

| Rule | ค่า | ความหมาย |
|---|---|---|
| `listRule` | `null` | ห้ามลูกค้า list ทั้งหมด (admin เท่านั้น) |
| `viewRule` | `ticket_number = @request.query.ticket && customer_phone = @request.query.phone` | ดูได้เฉพาะถ้ารู้ ticket + phone |
| `createRule` | `null` | ห้ามสร้างผ่าน API (admin เท่านั้น) |
| `updateRule` | `null` | ห้ามแก้ผ่าน API |
| `deleteRule` | `null` | ห้ามลบผ่าน API |

### C. ตั้งค่าเพิ่มเติม

- **Backup อัตโนมัติ**: Coolify → Database Backups (เก็บ `pb_data` volume ไว้ทุกวัน)
- **HTTPS เท่านั้น**: ใช้ Cloudflare หรือ Let's Encrypt (Coolify มีให้)
- **จำกัด Admin URL**: ตั้งให้ PocketBase อยู่ใต้ domain แยก เช่น `pb.your-shop.com` (ไม่ใช่ `your-shop.com/pb`)
- **Rate Limiting**: ใส่ Cloudflare หน้า frontend เพื่อกันยิง API

---

## 👷 วิธีใช้งานประจำวัน (สำหรับช่าง/เจ้าของร้าน)

1. **ลูกค้ามารับเครื่องซ่อม** → login PocketBase Admin → **+ New record** ใน `repairs`
   - กรอก ticket_number (เช่น `REP-2026-0001`), ชื่อ, เบอร์โทร, อาการ, สถานะ = `received`
2. **บอกเลขใบซ่อม + เบอร์โทรให้ลูกค้า** → ลูกค้าเช็กสถานะผ่านเว็บได้เลย
3. **อัปเดตสถานะ** → เปลี่ยน `status` เป็น `repairing` / `completed` / `delivered` ตามต้องการ

---

## 🛠️ Local Development (ถ้าอยากรันทดสอบบนเครื่อง)

```bash
# 1. ก๊อป env
cp .env.example .env
# แก้ค่า PB_ADMIN_EMAIL, PB_ADMIN_PASSWORD

# 2. รัน docker-compose
docker compose up -d --build

# 3. เปิด
# Frontend: http://localhost:8080 (frontend container ไม่ได้ expose ไว้ → แก้ docker-compose เพิ่ม ports)
# PocketBase: http://localhost:8090/_/
```

> ถ้าจะรัน frontend ตรง ๆ บนเครื่องโดยไม่ผ่าน Docker:
> ```bash
> cd frontend
> python3 -m http.server 8080
> ```
> แล้วเปิด http://localhost:8080

---

## 📜 License

ใช้งานได้อย่างอิสระ ภายในร้านของคุณ 🎉
