import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/ThuVien/CoSoDuLieu';
import {
  isValidAmount,
  sanitizeString,
  getCashbookCategoryLabel,
} from '@/ThuVien/KiemTraHopLe';

const CASHBOOK_SELECT = `
  MaPhieu AS id,
  MaCodePhieu AS code,
  NgayGiaoDich AS date,
  LoaiPhieu AS type,
  HangMuc AS category,
  SoTien AS amount,
  PhuongThucThanhToan AS paymentMethod,
  MaThamChieu AS referenceCode,
  SoHoaDon AS invoiceCode,
  SoDonNhap AS supplierOrderCode,
  SoPhieuSuaChua AS repairTicketCode,
  MaNguoiTao AS creatorId,
  MoTa AS description,
  NguoiTao AS creator,
  NgayTao AS createdAt,
  NgayCapNhat AS updatedAt
`;

export async function GET(request: NextRequest) {
  try {
    const rawEntries = await db.query(`SELECT ${CASHBOOK_SELECT} FROM SoQuy ORDER BY NgayTao DESC`);

    const entries = rawEntries.map((e) => ({
      ...e,
      categoryLabel: getCashbookCategoryLabel(e.category, e.type),
    }));

    const totalReceipt = entries
      .filter((e) => e.type === 'receipt')
      .reduce((acc, curr) => acc + Number(curr.amount || 0), 0);

    const totalPayment = entries
      .filter((e) => e.type === 'payment')
      .reduce((acc, curr) => acc + Number(curr.amount || 0), 0);

    const balance = totalReceipt - totalPayment;

    return NextResponse.json({
      success: true,
      source: 'mysql_database',
      totalReceipt,
      totalPayment,
      balance,
      data: entries,
    });
  } catch (error: any) {
    console.error('Cashbook GET error:', error);
    return NextResponse.json(
      { error: 'Lỗi truy vấn sổ quỹ: ' + (error?.message || '') },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    const type = body.type === 'receipt' || body.type === 'payment' ? body.type : null;
    if (!type) {
      return NextResponse.json(
        { error: 'Loại phiếu không hợp lệ. Chỉ chấp nhận "receipt" (Thu) hoặc "payment" (Chi)' },
        { status: 400 }
      );
    }

    const amount = Number(body.amount);
    if (!isValidAmount(amount, false)) {
      return NextResponse.json(
        { error: 'Số tiền phiếu thu/chi phải là số dương lớn hơn 0' },
        { status: 400 }
      );
    }

    const category = sanitizeString(body.category, 50);
    const description = sanitizeString(body.description, 1000);

    if (!category || !description) {
      return NextResponse.json(
        { error: 'Vui lòng cung cấp đầy đủ hạng mục và mô tả nội dung thu/chi' },
        { status: 400 }
      );
    }

    const paymentMethod = body.paymentMethod === 'transfer' ? 'transfer' : 'cash';

    const countRow = await db.queryOne('SELECT COUNT(*) as cnt FROM SoQuy');
    const count = countRow?.cnt || 0;
    const prefix = type === 'receipt' ? 'PT' : 'PC';
    const now = new Date();
    const code = `${prefix}-2608-${String(count + 1).padStart(3, '0')}`;
    const dateStr = now.toISOString().split('T')[0];
    const id = body.id || 'cb-' + Date.now();
    const referenceCode = body.referenceCode ? sanitizeString(body.referenceCode, 50) : null;
    const creator = sanitizeString(body.creator || 'Lê Huy Hoàng (Chủ Shop)', 100);

    let linkedInvoiceCode: string | null = null;
    let linkedSupplierOrderCode: string | null = null;
    let linkedRepairTicketCode: string | null = null;
    if (referenceCode) {
      const inv = await db.queryOne('SELECT SoHoaDon FROM HoaDon WHERE SoHoaDon = ? LIMIT 1', [referenceCode]);
      if (inv) linkedInvoiceCode = inv.SoHoaDon;
      const ord = await db.queryOne('SELECT SoDonNhap FROM DonNhapHang WHERE SoDonNhap = ? LIMIT 1', [referenceCode]);
      if (ord) linkedSupplierOrderCode = ord.SoDonNhap;
      const rep = await db.queryOne('SELECT SoPhieuSuaChua FROM PhieuSuaChua WHERE SoPhieuSuaChua = ? LIMIT 1', [referenceCode]);
      if (rep) linkedRepairTicketCode = rep.SoPhieuSuaChua;
    }

    let creatorUserId: string | null = body.creatorId ? sanitizeString(body.creatorId, 191) : null;
    if (creatorUserId) {
      const foundUser = await db.queryOne('SELECT MaNguoiDung FROM NguoiDung WHERE MaNguoiDung = ? LIMIT 1', [creatorUserId]);
      if (!foundUser) creatorUserId = null;
    }
    if (!creatorUserId) {
      const byNameOrAdmin =
        (await db.queryOne('SELECT MaNguoiDung FROM NguoiDung WHERE HoTen = ? LIMIT 1', [creator])) ||
        (await db.queryOne("SELECT MaNguoiDung FROM NguoiDung WHERE VaiTro = 'admin' ORDER BY NgayTao ASC LIMIT 1"));
      creatorUserId = byNameOrAdmin?.MaNguoiDung || null;
    }

    await db.execute(
      `INSERT INTO SoQuy
       (MaPhieu, MaCodePhieu, NgayGiaoDich, LoaiPhieu, HangMuc, SoTien, PhuongThucThanhToan, MaThamChieu, SoHoaDon, SoDonNhap, SoPhieuSuaChua, MoTa, NguoiTao, MaNguoiTao, NgayTao, NgayCapNhat)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())`,
      [
        id,
        code,
        dateStr,
        type,
        category,
        amount,
        paymentMethod,
        referenceCode,
        linkedInvoiceCode,
        linkedSupplierOrderCode,
        linkedRepairTicketCode,
        description,
        creator,
        creatorUserId,
      ]
    );

    const newEntry = await db.queryOne(`SELECT ${CASHBOOK_SELECT} FROM SoQuy WHERE MaPhieu = ?`, [id]);

    return NextResponse.json(
      {
        success: true,
        source: 'mysql_database',
        message: `Tạo ${type === 'receipt' ? 'Phiếu Thu' : 'Phiếu Chi'} thành công`,
        data: newEntry
          ? { ...newEntry, categoryLabel: getCashbookCategoryLabel(newEntry.category, newEntry.type) }
          : null,
      },
      { status: 201 }
    );
  } catch (error: any) {
    console.error('Cashbook POST error:', error);
    return NextResponse.json(
      { error: 'Lỗi tạo phiếu thu/chi: ' + (error?.message || '') },
      { status: 500 }
    );
  }
}
