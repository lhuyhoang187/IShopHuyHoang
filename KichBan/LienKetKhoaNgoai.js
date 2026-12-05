const mysql = require('mysql2/promise');

/**
 * Kịch bản chuẩn hóa & bổ sung khóa ngoại (Foreign Keys) cho 5 bảng danh mục / cấu hình / sổ quỹ
 * Giúp toàn bộ 28/28 bảng trong CSDL ishop_huyhoang liên kết chặt chẽ trên ERD 3NF
 * đồng thời giữ 100% tương thích ngược (cột FK cho phép NULL + ON DELETE SET NULL ON UPDATE CASCADE).
 */

async function ensureColumn(conn, dbName, table, column, definitionSql) {
  const [rows] = await conn.query(
    `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = ? AND LOWER(TABLE_NAME) = LOWER(?) AND LOWER(COLUMN_NAME) = LOWER(?)`,
    [dbName, table, column]
  );
  if (rows.length === 0) {
    await conn.query(`ALTER TABLE \`${table}\` ADD COLUMN \`${column}\` ${definitionSql}`);
    console.log(`[+ Cột] Đã thêm ${table}.${column}`);
  }
}

async function ensureForeignKey(conn, dbName, table, constraintName, column, refTable, refColumn) {
  const [rows] = await conn.query(
    `SELECT CONSTRAINT_NAME FROM INFORMATION_SCHEMA.KEY_COLUMN_USAGE
     WHERE TABLE_SCHEMA = ? AND LOWER(TABLE_NAME) = LOWER(?)
       AND LOWER(COLUMN_NAME) = LOWER(?) AND REFERENCED_TABLE_NAME IS NOT NULL`,
    [dbName, table, column]
  );
  if (rows.length === 0) {
    // Ensure index on FK column first if needed
    const idxName = `IDX_${constraintName}`;
    const [idxRows] = await conn.query(
      `SELECT INDEX_NAME FROM INFORMATION_SCHEMA.STATISTICS
       WHERE TABLE_SCHEMA = ? AND LOWER(TABLE_NAME) = LOWER(?) AND LOWER(COLUMN_NAME) = LOWER(?)`,
      [dbName, table, column]
    );
    if (idxRows.length === 0) {
      await conn.query(`ALTER TABLE \`${table}\` ADD INDEX \`${idxName}\` (\`${column}\`)`);
    }

    await conn.query(
      `ALTER TABLE \`${table}\`
       ADD CONSTRAINT \`${constraintName}\`
       FOREIGN KEY (\`${column}\`) REFERENCES \`${refTable}\` (\`${refColumn}\`)
       ON DELETE SET NULL ON UPDATE CASCADE`
    );
    console.log(`[+ FK] Đã tạo ${constraintName}: ${table}.${column} -> ${refTable}.${refColumn}`);
  } else {
    console.log(`[= FK] Đã tồn tại ${table}.${column} -> ${refTable}.${refColumn}`);
  }
}

async function main() {
  const dbName = process.env.DB_NAME || 'ishop_huyhoang';
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: dbName,
  });

  try {
    // 1. Bổ sung các cột khóa ngoại tùy chọn (NULL-safe, khớp chính xác kiểu dữ liệu & collation)
    await ensureColumn(
      conn,
      dbName,
      'mausacdienthoai',
      'MaMauDanhMuc',
      'VARCHAR(64) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL AFTER `MaDienThoai`'
    );
    await ensureColumn(
      conn,
      dbName,
      'hoadon',
      'MaKhuyenMai',
      'VARCHAR(191) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL AFTER `MaKhachHang`'
    );
    await ensureColumn(
      conn,
      dbName,
      'khuyenmai',
      'MaNguoiTao',
      'VARCHAR(191) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL AFTER `DuLieuQR`'
    );
    await ensureColumn(
      conn,
      dbName,
      'soquy',
      'SoHoaDon',
      'VARCHAR(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL AFTER `MaThamChieu`'
    );
    await ensureColumn(
      conn,
      dbName,
      'soquy',
      'SoDonNhap',
      'VARCHAR(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL AFTER `SoHoaDon`'
    );
    await ensureColumn(
      conn,
      dbName,
      'soquy',
      'SoPhieuSuaChua',
      'VARCHAR(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL AFTER `SoDonNhap`'
    );
    await ensureColumn(
      conn,
      dbName,
      'soquy',
      'MaNguoiTao',
      'VARCHAR(191) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL AFTER `NguoiTao`'
    );
    await ensureColumn(
      conn,
      dbName,
      'phanquyenvaitro',
      'MaNguoiCapNhat',
      'VARCHAR(191) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL AFTER `QuyenThuNgan`'
    );
    await ensureColumn(
      conn,
      dbName,
      'cauhinhcuahang',
      'MaNguoiCapNhat',
      'VARCHAR(191) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL AFTER `ChinhSachDoiTra`'
    );

    // 2. Đồng bộ (Backfill) dữ liệu hiện có trước khi gắn ràng buộc FK
    const [adminRows] = await conn.query(
      `SELECT MaNguoiDung FROM nguoidung WHERE VaiTro = 'admin' ORDER BY NgayTao ASC LIMIT 1`
    );
    const [anyUserRows] = await conn.query(`SELECT MaNguoiDung FROM nguoidung ORDER BY NgayTao ASC LIMIT 1`);
    const adminId = adminRows[0]?.MaNguoiDung || anyUserRows[0]?.MaNguoiDung || null;

    // 2a. Đồng bộ màu từ MauSacDienThoai vào DanhMucMauSac rồi gán MaMauDanhMuc
    const [phoneColors] = await conn.query(
      `SELECT DISTINCT TenMau, MaMauHex FROM mausacdienthoai WHERE TenMau IS NOT NULL AND TenMau != ''`
    );
    for (const pc of phoneColors) {
      const [found] = await conn.query(
        `SELECT MaMauDanhMuc FROM danhmucmausac WHERE LOWER(TenMau) = LOWER(?) LIMIT 1`,
        [pc.TenMau]
      );
      let catId = found[0]?.MaMauDanhMuc;
      if (!catId) {
        catId = 'col-' + Date.now().toString(36) + '-' + Math.random().toString(36).substring(2, 6);
        const [[ordRow]] = await conn.query(`SELECT COALESCE(MAX(ThuTuHienThi), 0) AS mx FROM danhmucmausac`);
        await conn.query(
          `INSERT INTO danhmucmausac (MaMauDanhMuc, TenMau, MaMauHex, ThuTuHienThi, NgayTao, NgayCapNhat)
           VALUES (?, ?, ?, ?, NOW(), NOW())`,
          [catId, pc.TenMau, pc.MaMauHex || '#222222', Number(ordRow?.mx || 0) + 1]
        );
      }
      await conn.query(
        `UPDATE mausacdienthoai SET MaMauDanhMuc = ? WHERE LOWER(TenMau) = LOWER(?) AND MaMauDanhMuc IS NULL`,
        [catId, pc.TenMau]
      );
    }

    // 2b. Đồng bộ tham chiếu chứng từ cho SoQuy từ MaThamChieu
    await conn.query(`
      UPDATE soquy sq
      INNER JOIN hoadon hd ON sq.MaThamChieu = hd.SoHoaDon
      SET sq.SoHoaDon = hd.SoHoaDon
      WHERE sq.SoHoaDon IS NULL
    `);
    await conn.query(`
      UPDATE soquy sq
      INNER JOIN donnhaphang nh ON sq.MaThamChieu = nh.SoDonNhap
      SET sq.SoDonNhap = nh.SoDonNhap
      WHERE sq.SoDonNhap IS NULL
    `);
    await conn.query(`
      UPDATE soquy sq
      INNER JOIN phieusuachua sc ON sq.MaThamChieu = sc.SoPhieuSuaChua
      SET sq.SoPhieuSuaChua = sc.SoPhieuSuaChua
      WHERE sq.SoPhieuSuaChua IS NULL
    `);

    // 2c. Đồng bộ MaNguoiTao / MaNguoiCapNhat về tài khoản Quản trị viên (nếu có)
    if (adminId) {
      await conn.query(`UPDATE soquy SET MaNguoiTao = ? WHERE MaNguoiTao IS NULL`, [adminId]);
      await conn.query(`UPDATE khuyenmai SET MaNguoiTao = ? WHERE MaNguoiTao IS NULL`, [adminId]);
      await conn.query(`UPDATE phanquyenvaitro SET MaNguoiCapNhat = ? WHERE MaNguoiCapNhat IS NULL`, [adminId]);
      await conn.query(`UPDATE cauhinhcuahang SET MaNguoiCapNhat = ? WHERE MaNguoiCapNhat IS NULL`, [adminId]);
    }

    // 3. Tạo 9 ràng buộc Khóa Ngoại (Foreign Keys) chính thức trong InnoDB
    await ensureForeignKey(
      conn,
      dbName,
      'mausacdienthoai',
      'FK_MauSacDienThoai_DanhMucMauSac',
      'MaMauDanhMuc',
      'danhmucmausac',
      'MaMauDanhMuc'
    );
    await ensureForeignKey(
      conn,
      dbName,
      'hoadon',
      'FK_HoaDon_KhuyenMai',
      'MaKhuyenMai',
      'khuyenmai',
      'MaKhuyenMai'
    );
    await ensureForeignKey(
      conn,
      dbName,
      'khuyenmai',
      'FK_KhuyenMai_NguoiDung',
      'MaNguoiTao',
      'nguoidung',
      'MaNguoiDung'
    );
    await ensureForeignKey(
      conn,
      dbName,
      'soquy',
      'FK_SoQuy_HoaDon',
      'SoHoaDon',
      'hoadon',
      'SoHoaDon'
    );
    await ensureForeignKey(
      conn,
      dbName,
      'soquy',
      'FK_SoQuy_DonNhapHang',
      'SoDonNhap',
      'donnhaphang',
      'SoDonNhap'
    );
    await ensureForeignKey(
      conn,
      dbName,
      'soquy',
      'FK_SoQuy_PhieuSuaChua',
      'SoPhieuSuaChua',
      'phieusuachua',
      'SoPhieuSuaChua'
    );
    await ensureForeignKey(
      conn,
      dbName,
      'soquy',
      'FK_SoQuy_NguoiDung',
      'MaNguoiTao',
      'nguoidung',
      'MaNguoiDung'
    );
    await ensureForeignKey(
      conn,
      dbName,
      'phanquyenvaitro',
      'FK_PhanQuyenVaiTro_NguoiDung',
      'MaNguoiCapNhat',
      'nguoidung',
      'MaNguoiDung'
    );
    await ensureForeignKey(
      conn,
      dbName,
      'cauhinhcuahang',
      'FK_CauHinhCuaHang_NguoiDung',
      'MaNguoiCapNhat',
      'nguoidung',
      'MaNguoiDung'
    );

    // 4. Kiểm tra lại số bảng chưa liên kết
    const [allTables] = await conn.query(
      `SELECT TABLE_NAME FROM INFORMATION_SCHEMA.TABLES WHERE TABLE_SCHEMA = ? ORDER BY TABLE_NAME`,
      [dbName]
    );
    const [allFks] = await conn.query(
      `SELECT TABLE_NAME, REFERENCED_TABLE_NAME FROM INFORMATION_SCHEMA.KEY_COLUMN_USAGE
       WHERE TABLE_SCHEMA = ? AND REFERENCED_TABLE_NAME IS NOT NULL`,
      [dbName]
    );
    const linked = new Set();
    allFks.forEach((f) => {
      linked.add(f.TABLE_NAME.toLowerCase());
      linked.add(f.REFERENCED_TABLE_NAME.toLowerCase());
    });
    const unlinked = allTables
      .map((t) => t.TABLE_NAME)
      .filter((t) => !linked.has(t.toLowerCase()));

    console.log(
      `\n=== HOÀN TẤT: ${allTables.length} bảng | ${allFks.length} khóa ngoại | Bảng rời rạc còn lại: ${unlinked.length} ===`
    );
    if (unlinked.length > 0) {
      console.error('Còn bảng chưa liên kết:', unlinked);
      process.exitCode = 1;
    }
  } finally {
    await conn.end();
  }
}

main().catch((err) => {
  console.error('Lỗi thực thi liên kết khóa ngoại:', err);
  process.exit(1);
});
