# ============================================
# PocketBase Dockerfile - PP-Fix Tracking
# ใช้ image หลักจากทางการ + รัน migrations อัตโนมัติ
# ============================================
FROM alpine:3.20

ARG PB_VERSION=0.22.1
ARG TARGETARCH=amd64

# เครื่องมือที่จำเป็น
RUN apk add --no-cache ca-certificates curl unzip

# ดาวน์โหลด PocketBase binary
RUN curl -fsSL \
    "https://github.com/pocketbase/pocketbase/releases/download/v${PB_VERSION}/pocketbase_${PB_VERSION}_linux_${TARGETARCH}.zip" \
    -o /tmp/pb.zip \
 && unzip /tmp/pb.zip -o /tmp/pb \
 && mv /tmp/pb/pocketbase /usr/local/bin/pocketbase \
 && chmod +x /usr/local/bin/pocketbase \
 && rm -rf /tmp/pb /tmp/pb.zip

# โฟลเดอร์ทำงาน
WORKDIR /pb

# นำเข้า migrations + hooks
COPY pb_migrations/ /pb/pb_migrations/

# ไฟล์เก็บข้อมูล (mount เป็น volume ใน docker-compose)
RUN mkdir -p /pb/pb_data && chmod 755 /pb/pb_data

EXPOSE 8090

# Healthcheck
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \
  CMD wget -q -O- http://localhost:8090/api/health >/dev/null 2>&1 || exit 1

# serve: PocketBase จะรัน migrations ใน /pb/pb_migrations อัตโนมัติ
ENTRYPOINT ["/usr/local/bin/pocketbase"]
CMD ["serve", "--http=0.0.0.0:8090", "--dir=/pb/pb_data", "--migrationsDir=/pb/pb_migrations"]
