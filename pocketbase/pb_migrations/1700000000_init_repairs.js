/// <reference path="../pb_data/types.d.ts" />

// Migration: สร้าง collection 'repairs' สำหรับระบบใบรับซ่อม PP-Fix Tracking
//
// ใช้ได้กับ PocketBase v0.22+ (JS Hooks/Migrations)
// ไฟล์นี้จะถูกรันอัตโนมัติเมื่อ container เริ่มต้นครั้งแรก

migrate(
  (db) => {
    const dao = new Dao(db);

    // ----- helpers -----
    const text = (name, required = false, max = 255) => ({
      name,
      type: "text",
      required,
      options: { min: required ? 1 : 0, max, pattern: "" },
    });
    const number = (name, required = false) => ({
      name,
      type: "number",
      required,
      options: { min: null, max: null, noDecimal: false },
    });
    const date = (name, required = false) => ({
      name,
      type: "date",
      required,
      options: { min: "", max: "" },
    });
    const editor = (name, required = false) => ({
      name,
      type: "editor",
      required,
      options: {},
    });

    // ----- collection -----
    const repairs = new Collection({
      name: "repairs",
      type: "base",
      listRule: null, // ปิด: ห้ามลูกค้า list ทั้งหมด
      viewRule:
        // ลูกค้าดูได้ก็ต่อเมื่อส่ง ticket + phone ตรงกับ record
        'ticket_number = @request.query.ticket && customer_phone = @request.query.phone',
      createRule: null, // ปิด: ห้ามสร้างผ่าน API (ทำผ่าน Admin เท่านั้น)
      updateRule: null, // ปิด: ห้ามแก้ผ่าน API
      deleteRule: null, // ปิด: ห้ามลบผ่าน API
      schema: [
        text("ticket_number", true, 50), // เลขที่ใบรับซ่อม เช่น REP-2026-0001
        text("customer_name", true, 100), // ชื่อลูกค้า
        text("customer_phone", true, 20), // เบอร์โทรศัพท์
        text("device_brand", false, 50), // ยี่ห้อ เช่น Apple, Samsung
        text("device_model", false, 100), // รุ่น เช่น iPhone 14 Pro
        text("device_imei", false, 30), // IMEI/Serial (ตัวเลือก)
        editor("issue_description", false), // อาการเสีย
        {
          name: "status",
          type: "select",
          required: true,
          options: {
            maxSelect: 1,
            values: ["received", "repairing", "completed", "delivered"],
          },
        },
        date("received_date", true), // วันที่รับเครื่อง
        date("estimated_completion", false), // กำหนดซ่อมเสร็จ (โดยประมาณ)
        date("completed_date", false), // วันที่ซ่อมเสร็จจริง
        date("delivered_date", false), // วันที่ส่งมอบ
        number("price", false), // ค่าซ่อม
        text("price_remark", false, 100), // หมายเหตุค่าใช้จ่าย
        editor("notes", false), // หมายเหตุจากช่าง
        text("accessories", false, 255), // อุปกรณ์ที่รับพร้อมเครื่อง เช่น "ซิม, เคส"
      ],
      indexes: [
        "CREATE UNIQUE INDEX idx_ticket ON repairs (ticket_number)",
        "CREATE INDEX idx_phone ON repairs (customer_phone)",
        "CREATE INDEX idx_status ON repairs (status)",
      ],
    });

    dao.saveCollection(repairs);
  },
  (db) => {
    // Rollback: ลบ collection เมื่อ revert migration
    const dao = new Dao(db);
    try {
      dao.deleteCollection(dao.findCollectionByNameOrId("repairs"));
    } catch (_) {
      // ignore
    }
  }
);
