/* ============================================================
 *  PP-Fix Tracking - หน้าเช็กสถานะใบรับซ่อม
 *  เชื่อมต่อ PocketBase ผ่าน SDK (UMD จาก CDN)
 * ============================================================ */

(function () {
  "use strict";

  // -----------------------------------------------------------------
  // CONFIG — เปลี่ยน URL นี้ให้ตรงกับ PocketBase ของคุณ
  // -----------------------------------------------------------------
  const POCKETBASE_URL = "https://pb.your-shop.com"; // <-- แก้ตรงนี้

  // -----------------------------------------------------------------
  // Status mapping (key ภายใน ↔ ข้อความภาษาไทย + ลำดับ timeline)
  // -----------------------------------------------------------------
  const STATUSES = [
    { key: "received", label: "รับเครื่อง" },
    { key: "repairing", label: "กำลังซ่อม" },
    { key: "completed", label: "ซ่อมเสร็จ" },
    { key: "delivered", label: "ส่งมอบแล้ว" },
  ];

  const STATUS_LABEL = STATUSES.reduce((acc, s, i) => {
    acc[s.key] = s.label;
    return acc;
  }, {});

  // -----------------------------------------------------------------
  // Init PocketBase
  // -----------------------------------------------------------------
  let pb;
  try {
    pb = new PocketBase(POCKETBASE_URL);
    // ปิด auto-cancellation เพื่อให้ request เก่าไม่ตัด request ใหม่
    pb.autoCancellation(false);
  } catch (err) {
    console.error("PocketBase init error:", err);
  }

  // -----------------------------------------------------------------
  // DOM refs
  // -----------------------------------------------------------------
  const form = document.getElementById("trackForm");
  const ticketInput = document.getElementById("ticket");
  const phoneInput = document.getElementById("phone");
  const submitBtn = document.getElementById("submitBtn");
  const btnLabel = submitBtn.querySelector(".btn-label");
  const spinner = submitBtn.querySelector(".spinner");
  const errorBox = document.getElementById("errorBox");
  const formCard = document.getElementById("formCard");
  const resultCard = document.getElementById("resultCard");
  const resetBtn = document.getElementById("resetBtn");
  const yearEl = document.getElementById("year");

  yearEl.textContent = new Date().getFullYear();

  // -----------------------------------------------------------------
  // Helpers
  // -----------------------------------------------------------------
  function setLoading(loading) {
    submitBtn.disabled = loading;
    btnLabel.textContent = loading ? "กำลังค้นหา..." : "ค้นหา";
    spinner.hidden = !loading;
  }

  function showError(msg) {
    errorBox.textContent = msg;
    errorBox.hidden = false;
  }

  function clearError() {
    errorBox.hidden = true;
    errorBox.textContent = "";
  }

  function formatDate(iso) {
    if (!iso) return "-";
    const d = new Date(iso);
    if (isNaN(d.getTime())) return iso;
    const day = String(d.getDate()).padStart(2, "0");
    const month = d.toLocaleDateString("th-TH", { month: "long" });
    const year = d.getFullYear() + 543; // พ.ศ.
    return `${day} ${month} ${year}`;
  }

  function escapeHtml(str) {
    if (str == null) return "";
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  function escapeForFilter(str) {
    // PocketBase filter ใช้ " เป็น string delimiter และ \ เป็น escape
    return String(str).replace(/\\/g, "\\\\").replace(/"/g, '\\"');
  }

  // -----------------------------------------------------------------
  // Render: Timeline
  // -----------------------------------------------------------------
  function renderTimeline(currentStatus) {
    const currentIndex = STATUSES.findIndex((s) => s.key === currentStatus);
    const html = STATUSES.map((s, idx) => {
      let cls = "timeline-step";
      if (idx < currentIndex) cls += " timeline-step--done";
      else if (idx === currentIndex) cls += " timeline-step--active";
      return `
        <div class="${cls}">
          <div class="timeline-dot">${idx + 1}</div>
          <div class="timeline-label">${s.label}</div>
        </div>`;
    }).join("");
    document.getElementById("rTimeline").innerHTML = html;
  }

  // -----------------------------------------------------------------
  // Render: Result
  // -----------------------------------------------------------------
  function renderResult(record) {
    document.getElementById("rTicket").textContent = record.ticket_number || "-";
    const badge = document.getElementById("rStatusBadge");
    badge.textContent = STATUS_LABEL[record.status] || record.status || "-";
    badge.setAttribute("data-status", record.status || "");

    renderTimeline(record.status);

    document.getElementById("rCustomer").textContent = record.customer_name || "-";
    document.getElementById("rPhone").textContent = record.customer_phone || "-";
    document.getElementById("rDevice").textContent =
      [record.device_brand, record.device_model].filter(Boolean).join(" / ") || "-";
    document.getElementById("rReceived").textContent = formatDate(record.received_date);
    document.getElementById("rEstimated").textContent = formatDate(record.estimated_completion);
    document.getElementById("rIssue").textContent = record.issue_description || "-";

    const completedWrap = document.getElementById("rCompletedWrap");
    if (record.completed_date) {
      completedWrap.hidden = false;
      document.getElementById("rCompleted").textContent = formatDate(record.completed_date);
    } else {
      completedWrap.hidden = true;
    }

    const notesWrap = document.getElementById("rNotesWrap");
    if (record.notes) {
      notesWrap.hidden = false;
      document.getElementById("rNotes").textContent = record.notes;
    } else {
      notesWrap.hidden = true;
    }

    formCard.hidden = true;
    resultCard.hidden = false;
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  // -----------------------------------------------------------------
  // Reset to form
  // -----------------------------------------------------------------
  function resetForm() {
    resultCard.hidden = true;
    formCard.hidden = false;
    clearError();
    ticketInput.value = "";
    phoneInput.value = "";
    ticketInput.focus();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  // -----------------------------------------------------------------
  // Submit handler
  // -----------------------------------------------------------------
  async function handleSubmit(e) {
    e.preventDefault();
    clearError();

    const ticket = ticketInput.value.trim();
    const phone = phoneInput.value.trim();

    if (!ticket || !phone) {
      showError("กรุณากรอกเลขที่ใบรับซ่อมและเบอร์โทรศัพท์ให้ครบถ้วน");
      return;
    }

    if (!pb) {
      showError("ระบบยังไม่พร้อมใช้งาน กรุณาลองใหม่ภายหลัง");
      return;
    }

    setLoading(true);
    try {
      // ใช้ send() เพื่อใส่ query string ticket & phone
      // เพื่อให้ตรงกับ viewRule: 'ticket_number = @request.query.ticket && customer_phone = @request.query.phone'
      const filter = `ticket_number="${escapeForFilter(ticket)}" && customer_phone="${escapeForFilter(phone)}"`;
      const qs = new URLSearchParams({
        page: "1",
        perPage: "1",
        filter,
        ticket,
        phone,
      }).toString();

      const result = await pb.send(`/api/collections/repairs/records?${qs}`, {
        method: "GET",
      });

      if (!result.items || result.items.length === 0) {
        showError("ไม่พบข้อมูลใบรับซ่อม กรุณาตรวจสอบเลขที่ใบซ่อมและเบอร์โทรศัพท์อีกครั้ง");
        return;
      }

      renderResult(result.items[0]);
    } catch (err) {
      console.error(err);
      const status = err && err.status;
      if (status === 404 || status === 400) {
        showError("ไม่พบข้อมูลใบรับซ่อม กรุณาตรวจสอบเลขที่ใบซ่อมและเบอร์โทรศัพท์อีกครั้ง");
      } else if (status === 0) {
        showError("ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้ กรุณาลองใหม่ภายหลัง");
      } else {
        showError("เกิดข้อผิดพลาด กรุณาลองใหม่อีกครั้ง");
      }
    } finally {
      setLoading(false);
    }
  }

  // -----------------------------------------------------------------
  // Bind events
  // -----------------------------------------------------------------
  form.addEventListener("submit", handleSubmit);
  resetBtn.addEventListener("click", resetForm);

  // รองรับ paste auto-fill
  [ticketInput, phoneInput].forEach((el) => {
    el.addEventListener("input", clearError);
  });
})();
