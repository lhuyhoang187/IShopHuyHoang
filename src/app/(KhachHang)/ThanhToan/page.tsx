'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  CheckCircle2,
  ShieldCheck,
  CreditCard,
  Truck,
  ArrowRight,
  Zap,
  Copy,
  Check,
  Download,
  Smartphone,
  Sparkles,
  AlertCircle,
  ShoppingBag,
  FileText,
  ExternalLink,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { IShopStore } from '@/ThuVien/KhoDuLieu';
import { CartItem, Invoice, CustomerUser } from '@/ThuVien/KieuDuLieu';
import { formatVND, generateVietQRUrl, DEFAULT_STORE_BANK } from '@/ThuVien/ThanhToanVietQR';
import { Lock, UserCheck } from 'lucide-react';
import { VietnamAddressPicker } from '@/ThanhPhan/DungChung/BoChonDiaChiVietNam';
import { IncompleteProfileCard, IncompleteProfileModal } from '@/ThanhPhan/DungChung/ThongBaoHoSoChuaDayDu';
import { isStrictVietnamPhone, checkCustomerProfileCompleteness } from '@/ThuVien/KiemTraHopLe';

export default function CheckoutPage() {
  const router = useRouter();
  const [cart, setCart] = useState<CartItem[]>([]);
  const [paymentMethod, setPaymentMethod] = useState<'vietqr' | 'cash'>('vietqr');
  const [copied, setCopied] = useState(false);
  const [completedInvoice, setCompletedInvoice] = useState<Invoice | null>(null);

  // Customer Authentication state
  const [customerUser, setCustomerUser] = useState<CustomerUser | null>(null);
  const [showIncompleteProfileModal, setShowIncompleteProfileModal] = useState(false);

  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    email: '',
    address: '',
    city: '',
    notes: '',
  });
  const [phoneError, setPhoneError] = useState<string | null>(null);

  // Pre-Order & Đặt Cọc % giá trị
  const [isPreOrder, setIsPreOrder] = useState(false);
  const [depositPercent, setDepositPercent] = useState<number>(10); // 10%, 20%, 100%

  const syncCustomerFromStore = () => {
    const cust = IShopStore.getCustomerUser();
    setCustomerUser(cust);
    if (cust) {
      setFormData((prev) => ({
        ...prev,
        name: cust.name || prev.name,
        phone: cust.phone || prev.phone,
        email: cust.email || prev.email,
        city: cust.city || prev.city,
        address: cust.address || prev.address,
      }));
    }
  };

  useEffect(() => {
    const currentCart = IShopStore.getCart();
    setCart(currentCart);
    syncCustomerFromStore();
    IShopStore.verifySessionWithServer().then(() => syncCustomerFromStore()).catch(() => {});
    const listener = () => syncCustomerFromStore();
    window.addEventListener('ishop_data_changed', listener);
    return () => window.removeEventListener('ishop_data_changed', listener);
  }, []);

  const profileCheck = checkCustomerProfileCompleteness(customerUser);

  const totalAmount = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);

  const [stockError, setStockError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleCheckoutPhoneChange = (rawVal: string) => {
    const hasNonDigit = /\D/.test(rawVal);
    const digitsOnly = rawVal.replace(/\D/g, '');
    if (digitsOnly.length > 10) {
      setFormData((prev) => ({ ...prev, phone: digitsOnly.slice(0, 10) }));
      setPhoneError('Số điện thoại sai định dạng quá 10 số');
      return;
    }
    setFormData((prev) => ({ ...prev, phone: digitsOnly }));
    if (hasNonDigit) {
      setPhoneError('Số điện thoại chỉ được phép nhập chữ số (0-9)!');
      return;
    }
    if (digitsOnly.length === 10 && !isStrictVietnamPhone(digitsOnly)) {
      setPhoneError('Số điện thoại Việt Nam phải bắt đầu bằng 03, 05, 07, 08 hoặc 09!');
      return;
    }
    setPhoneError(null);
  };

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cart.length === 0 || isSubmitting) return;

    // Ràng buộc bắt buộc đăng nhập và cập nhật đầy đủ hồ sơ + địa chỉ trước khi đặt hàng
    if (!customerUser) {
      setStockError('Vui lòng đăng nhập tài khoản khách hàng trước khi đặt hàng!');
      router.push('/DangNhap');
      return;
    }
    const latestCheck = checkCustomerProfileCompleteness(customerUser);
    if (!latestCheck.isComplete) {
      setShowIncompleteProfileModal(true);
      setStockError('Bạn chưa cập nhật đầy đủ thông tin & địa chỉ trong Hồ Sơ Cá Nhân nên chưa thể đặt hàng!');
      return;
    }

    if (!isStrictVietnamPhone(formData.phone)) {
      setPhoneError('Số điện thoại phải gồm đúng 10 chữ số theo định dạng Việt Nam!');
      setStockError('Vui lòng nhập số điện thoại Việt Nam hợp lệ (đúng 10 chữ số)!');
      return;
    }
    if (!formData.address.trim()) {
      setStockError('Vui lòng chọn đầy đủ địa chỉ nhận hàng (Tỉnh/TP, Quận/Huyện, Phường/Xã và Số nhà, tên đường)!');
      return;
    }
    setStockError(null);

    // Kiểm tra ràng buộc tồn kho cho cả điện thoại và phụ kiện trước khi chốt đơn
    for (const item of cart) {
      const available = IShopStore.getProductAvailableStock({
        productId: item.productId,
        type: item.type,
        color: item.color,
        capacity: item.capacity,
      });

      if (!isPreOrder && available <= 0) {
        setStockError(`Sản phẩm "${item.name}" hiện đã hết hàng trong kho. Vui lòng quay lại giỏ hàng để cập nhật!`);
        return;
      }

      if (!isPreOrder && item.quantity > available) {
        setStockError(`Sản phẩm "${item.name}" hiện chỉ còn ${available} trong kho (bạn đang đặt ${item.quantity}). Vui lòng điều chỉnh lại số lượng!`);
        return;
      }
    }

    const invoiceItems = cart.map((c) => ({
      type: c.type,
      id: c.productId,
      name: c.name,
      variant: [c.color, c.capacity].filter(Boolean).join(' / '),
      color: c.color,
      capacity: c.capacity,
      quantity: c.quantity,
      unitPrice: c.price,
      costPrice: Math.round(c.price * 0.85),
      discount: 0,
      total: c.price * c.quantity,
    }));

    const isLarge =
      totalAmount >= 100000000 ||
      cart.filter((c) => c.type === 'phone').reduce((s, c) => s + c.quantity, 0) >= 5;

    const depositAmountVal = isPreOrder
      ? Math.round(totalAmount * (depositPercent / 100))
      : undefined;
    const remainingBalanceVal = isPreOrder
      ? Math.max(0, totalAmount - (depositAmountVal || 0))
      : undefined;
    const estimatedDelivery = isPreOrder
      ? new Date(Date.now() + 5 * 24 * 3600 * 1000).toLocaleDateString('vi-VN')
      : undefined;

    const totalEarnedPoints = Math.floor(totalAmount / 10000);
    const warrantyNoteText = isPreOrder
      ? `Đơn đặt cọc giữ máy đợt 1 (Cọc ${depositPercent}%). Dự kiến giao ngày ${estimatedDelivery}.`
      : 'Bảo hành chính hãng 12 tháng tại hệ thống iShop Huy Hoàng.';
    const orderStatus: Invoice['status'] = isLarge ? 'pending_admin_approval' : 'completed';

    setIsSubmitting(true);
    try {
      const res = await fetch('/Api/DonHang', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName: formData.name.trim(),
          customerPhone: formData.phone.trim(),
          customerEmail: formData.email.trim() || undefined,
          items: invoiceItems,
          subtotal: totalAmount,
          discount: 0,
          totalAmount: totalAmount,
          earnedPoints: totalEarnedPoints,
          paymentMethod: paymentMethod,
          cashierName: 'Online Web Store',
          warrantyNote: warrantyNoteText,
          isLargeOrder: isLarge,
          status: orderStatus,
          isPreOrder,
          depositPercent: isPreOrder ? depositPercent : undefined,
          depositAmount: depositAmountVal,
          remainingBalance: remainingBalanceVal,
          estimatedDeliveryDate: estimatedDelivery,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success || !json.data) {
        setStockError(json.error || 'Không thể lưu đơn hàng vào CSDL. Vui lòng thử lại!');
        return;
      }

      const dbOrder = json.data;
      const finalInvoice: Invoice = {
        id: dbOrder.id,
        invoiceCode: dbOrder.invoiceCode,
        customerName: dbOrder.customerName || formData.name.trim(),
        customerPhone: dbOrder.customerPhone || formData.phone.trim(),
        customerEmail: dbOrder.customerEmail || formData.email.trim() || undefined,
        items: Array.isArray(dbOrder.items) && dbOrder.items.length > 0 ? dbOrder.items : invoiceItems,
        subtotal: Number(dbOrder.subtotal ?? totalAmount),
        discount: Number(dbOrder.discount ?? 0),
        totalAmount: Number(dbOrder.totalAmount ?? totalAmount),
        pointsEarned: Number(dbOrder.pointsEarned ?? totalEarnedPoints),
        paymentMethod: dbOrder.paymentMethod || paymentMethod,
        cashierName: dbOrder.cashierName || 'Online Web Store',
        warrantyNote: dbOrder.warrantyNote || warrantyNoteText,
        isLargeOrder: Boolean(dbOrder.isLargeOrder ?? isLarge),
        status: dbOrder.status || orderStatus,
        isPreOrder: Boolean(dbOrder.isPreOrder ?? isPreOrder),
        depositPercent: dbOrder.depositPercent ?? (isPreOrder ? depositPercent : undefined),
        depositAmount: dbOrder.depositAmount ?? depositAmountVal,
        remainingBalance: dbOrder.remainingBalance ?? remainingBalanceVal,
        estimatedDeliveryDate: dbOrder.estimatedDeliveryDate ?? estimatedDelivery,
        createdAt: dbOrder.createdAt || new Date().toISOString().replace('T', ' ').substring(0, 19),
      };

      // Update local session points & register allocated IMEIs in Device Passport
      IShopStore.recordCustomerPurchase(
        finalInvoice.customerName,
        finalInvoice.customerPhone,
        finalInvoice.totalAmount,
        finalInvoice.pointsEarned
      );
      for (const it of finalInvoice.items) {
        if (it.type === 'phone' && it.imei) {
          const expiryDate = new Date();
          expiryDate.setMonth(expiryDate.getMonth() + 12);
          IShopStore.registerDevice({
            id: 'dev-' + Date.now() + '-' + it.imei.slice(-4),
            imei: it.imei,
            productName: it.name,
            phoneId: it.id,
            color: it.color || 'Tiêu chuẩn',
            capacity: it.capacity || '256GB',
            customerPhone: finalInvoice.customerPhone,
            customerName: finalInvoice.customerName,
            customerEmail: finalInvoice.customerEmail,
            purchaseInvoiceCode: finalInvoice.invoiceCode,
            purchaseDate: finalInvoice.createdAt,
            warrantyExpiryDate: expiryDate.toISOString().split('T')[0],
            purchasePrice: it.unitPrice,
            repairHistoryCodes: [],
          });
        }
      }

      IShopStore.clearCart();
      await IShopStore.hydrateFromDatabase(true);
      setCompletedInvoice(finalInvoice);

      try {
        confetti({
          particleCount: 120,
          spread: 80,
          origin: { y: 0.5 },
          colors: ['#e2b774', '#10b981', '#06b6d4', '#f59e0b', '#ffffff'],
        });
      } catch {}
    } catch {
      setStockError('Lỗi kết nối máy chủ khi gửi đơn hàng. Vui lòng thử lại!');
    } finally {
      setIsSubmitting(false);
    }
  };

  const copyAccount = () => {
    navigator.clipboard.writeText(DEFAULT_STORE_BANK.accountNo);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (completedInvoice) {
    const isApprovalPending = completedInvoice.status === 'pending_admin_approval';
    const qrAmount = completedInvoice.isPreOrder && completedInvoice.depositAmount
      ? completedInvoice.depositAmount
      : completedInvoice.totalAmount;
    const qrUrl = generateVietQRUrl(qrAmount, completedInvoice.invoiceCode);

    return (
      <div className="max-w-2xl mx-auto px-4 py-12 space-y-6 text-center animate-in fade-in duration-300">
        <div
          className={`w-16 h-16 rounded-full mx-auto flex items-center justify-center border shadow-md ${
            isApprovalPending
              ? 'bg-amber-100 text-amber-700 border-amber-300'
              : 'bg-emerald-100 text-emerald-700 border-emerald-300'
          }`}
        >
          {isApprovalPending ? (
            <AlertCircle className="w-10 h-10" />
          ) : (
            <CheckCircle2 className="w-10 h-10" />
          )}
        </div>

        <div>
          <span className="text-xs font-mono font-bold text-blue-700 bg-blue-50 px-3 py-1 rounded-full border border-blue-200">
            MÃ ĐƠN HÀNG: {completedInvoice.invoiceCode}
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-2">
            {isApprovalPending
              ? 'Đơn Hàng Đang Chờ Admin Phê Duyệt!'
              : completedInvoice.isPreOrder
              ? 'Đặt Cọc Giữ Máy Pre-Order Thành Công!'
              : 'Đặt Hàng Thành Công!'}
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 mt-1">
            Cảm ơn quý khách <strong className="text-slate-900">{completedInvoice.customerName}</strong>.
            {isApprovalPending
              ? ' Đơn hàng giá trị cao (>100 triệu) đã được chuyển đến Ban Giám Đốc phê duyệt hạn mức kho để tránh thất thoát.'
              : completedInvoice.isPreOrder
              ? ' Biên nhận cọc đã được tạo và gửi về email khách hàng. Máy sẽ được ưu tiên bàn giao đợt 1.'
              : ' Đơn hàng đã được lưu trữ trên hệ thống bán lẻ và chuẩn bị đóng gói.'}
          </p>
        </div>

        {/* Banner Cảnh Báo Phê Duyệt Đơn Hàng Lớn */}
        {isApprovalPending && (
          <div className="p-4 rounded-2xl bg-amber-50 border-2 border-amber-400 text-amber-900 text-xs text-left max-w-lg mx-auto shadow-sm space-y-1">
            <div className="flex items-center gap-2 font-black text-amber-950">
              <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
              <span>RÀNG BUỘC KIỂM SOÁT THẤT THOÁT (&gt;100.000.000đ):</span>
            </div>
            <p className="leading-relaxed">
              Theo quy định nội bộ, đơn hàng sỉ hoặc giá trị trên 100 triệu cần <strong>Admin / Giám Đốc duyệt hạn mức</strong>. Bộ phận CSKH sẽ gọi xác nhận trong 15 phút.
            </p>
          </div>
        )}

        {/* Chi Tiết Đặt Cọc Nếu Là Pre-Order */}
        {completedInvoice.isPreOrder && (
          <div className="p-4 rounded-2xl bg-indigo-50 border border-indigo-200 text-xs text-left max-w-lg mx-auto shadow-sm space-y-1.5">
            <div className="flex justify-between font-bold text-indigo-900">
              <span>Số tiền cọc cần thanh toán ({completedInvoice.depositPercent}%):</span>
              <span className="font-mono text-sm text-amber-700">{formatVND(completedInvoice.depositAmount || 0)}</span>
            </div>
            <div className="flex justify-between text-slate-600 text-[11px]">
              <span>Số tiền còn lại thanh toán khi nhận máy:</span>
              <span className="font-mono font-bold text-slate-900">{formatVND(completedInvoice.remainingBalance || 0)}</span>
            </div>
            <div className="flex justify-between text-emerald-700 font-bold text-[11px] pt-1 border-t border-indigo-100">
              <span>Dự kiến nhận máy:</span>
              <span>{completedInvoice.estimatedDeliveryDate || 'Sau 3-5 ngày'}</span>
            </div>
          </div>
        )}

        {/* Loyalty Points Earned Notification */}
        <div className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-amber-50 border border-amber-300 text-amber-900 font-bold text-xs sm:text-sm shadow-sm">
          <Sparkles className="w-4 h-4 text-amber-600 shrink-0" />
          <span>
            Bạn đã tích lũy thành công +{(completedInvoice.pointsEarned ?? Math.floor(completedInvoice.totalAmount / 10000)).toLocaleString('vi-VN')} điểm thưởng thành viên!
          </span>
        </div>

        {/* Real-time Zalo ZNS / SMS simulation banner */}
        <div className="flex items-center justify-center gap-2 p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs text-left max-w-lg mx-auto shadow-sm">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>
            Hệ thống đã tự động gửi tin nhắn <strong>Zalo ZNS / SMS Brandname</strong> kèm mã tra cứu và hóa đơn điện tử đến số <strong className="text-slate-900 font-mono">{completedInvoice.customerPhone}</strong>.
          </span>
        </div>

        {/* If VietQR was chosen, display the QR Box */}
        {completedInvoice.paymentMethod === 'vietqr' && (
          <div className="bg-white rounded-3xl p-6 border border-slate-200 text-center space-y-4 shadow-md">
            <div className="flex items-center justify-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
                VIETQR NAPAS 247
              </span>
              <span className="text-xs text-slate-600">Quét mã bằng app ngân hàng bất kỳ</span>
            </div>

            <div className="w-48 h-48 sm:w-60 sm:h-60 bg-white p-2.5 rounded-2xl mx-auto border-2 border-blue-500/40 shadow-md">
              <img src={qrUrl} alt="VietQR Napas 247" className="w-full h-full object-contain" />
            </div>

            <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 text-xs text-left space-y-1.5 max-w-sm mx-auto">
              <div className="flex justify-between">
                <span className="text-slate-500">
                  {completedInvoice.isPreOrder ? `Số tiền đặt cọc (${completedInvoice.depositPercent}%):` : 'Số tiền:'}
                </span>
                <span className="font-bold text-amber-700">{formatVND(qrAmount)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Số tài khoản MBBank:</span>
                <div className="flex items-center gap-1 font-mono font-bold text-slate-900">
                  <span>{DEFAULT_STORE_BANK.accountNo}</span>
                  <button onClick={copyAccount} className="p-0.5 text-slate-500 hover:text-slate-900">
                    {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>
              <div className="flex justify-between border-t border-slate-200 pt-1">
                <span className="text-slate-500">Nội dung chuyển khoản:</span>
                <span className="font-mono font-bold text-blue-700">IShop {completedInvoice.invoiceCode}</span>
              </div>
            </div>
          </div>
        )}

        {/* Chi tiết các sản phẩm vừa đặt */}
        <div className="bg-white rounded-3xl p-6 border border-slate-200 text-left space-y-4 shadow-md max-w-xl mx-auto">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <h3 className="font-black text-slate-900 text-sm flex items-center gap-2">
              <ShoppingBag className="w-4 h-4 text-amber-600" />
              <span>Sản Phẩm Trong Đơn Hàng</span>
            </h3>
            <span className="text-xs font-mono font-bold text-slate-500">
              {completedInvoice.items.length} món
            </span>
          </div>

          <div className="divide-y divide-slate-100 max-h-60 overflow-y-auto pr-1">
            {completedInvoice.items.map((item, idx) => (
              <div key={idx} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                <div>
                  <p className="font-bold text-slate-900">{item.name}</p>
                  <p className="text-[11px] text-slate-500">
                    {item.variant && <span>Phân loại: {item.variant} • </span>}
                    Số lượng: <strong className="text-slate-800">x{item.quantity}</strong>
                  </p>
                  {item.imei && (
                    <span className="inline-block mt-1 px-2 py-0.5 rounded font-mono font-bold text-[10px] bg-amber-50 text-amber-800 border border-amber-200">
                      IMEI: {item.imei}
                    </span>
                  )}
                </div>
                <div className="text-right shrink-0">
                  <span className="font-black text-amber-700 font-mono">
                    {formatVND(item.total)}
                  </span>
                </div>
              </div>
            ))}
          </div>

          <div className="pt-3 border-t border-slate-200 space-y-1.5 text-xs">
            <div className="flex justify-between text-slate-600">
              <span>Phương thức thanh toán:</span>
              <span className="font-bold text-slate-900">
                {completedInvoice.paymentMethod === 'vietqr' ? 'Chuyển khoản VietQR Napas 247' : 'Tiền mặt khi nhận hàng (COD)'}
              </span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Họ tên người nhận:</span>
              <span className="font-bold text-slate-900">{completedInvoice.customerName}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Số điện thoại:</span>
              <span className="font-mono font-bold text-slate-900">{completedInvoice.customerPhone}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Ghi chú bảo hành:</span>
              <span className="text-emerald-700 font-semibold">{completedInvoice.warrantyNote || 'Chính hãng 12 tháng'}</span>
            </div>
            <div className="flex justify-between items-center pt-2 border-t border-slate-100 text-sm">
              <span className="font-bold text-slate-900">Tổng thanh toán:</span>
              <span className="text-lg font-black text-amber-700 font-mono">
                {formatVND(completedInvoice.totalAmount)}
              </span>
            </div>
          </div>
        </div>

        <div className="pt-4 flex flex-col sm:flex-row items-center justify-center gap-3">
          <Link
            href="/TaiKhoan?tab=orders"
            className="w-full sm:w-auto px-6 py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-extrabold text-xs transition-all shadow-md flex items-center justify-center gap-2"
          >
            <FileText className="w-4 h-4 text-amber-400" />
            <span>Xem Đơn Hàng &amp; Hóa Đơn Chi Tiết</span>
          </Link>
          <Link
            href="/BaoHanh"
            className="w-full sm:w-auto px-6 py-3 rounded-xl btn-gold text-white font-black text-xs transition-all shadow-md flex items-center justify-center gap-2"
          >
            <ShieldCheck className="w-4 h-4 text-white" />
            <span className="text-white">Tra Cứu Bảo Hành Điện Tử IMEI</span>
          </Link>
          <Link
            href="/"
            className="w-full sm:w-auto px-6 py-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 font-bold text-xs transition-colors"
          >
            Về trang chủ
          </Link>
        </div>
      </div>
    );
  }

  if (cart.length === 0) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-20 text-center space-y-4">
        <h2 className="text-xl font-bold text-slate-900">Không có sản phẩm nào trong giỏ hàng</h2>
        <Link href="/DienThoai" className="text-xs text-blue-600 hover:underline font-bold">
          Quay lại chọn mua sản phẩm
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <div>
        <nav className="text-xs text-slate-500 mb-1">
          <Link href="/GioHang" className="hover:text-slate-900">Giỏ hàng</Link>
          <span className="mx-2">/</span>
          <span className="text-blue-600 font-semibold">Thanh toán</span>
        </nav>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
          Thông Tin Giao Hàng & Thanh Toán
        </h1>
      </div>

      <form autoComplete="off" onSubmit={handleSubmitOrder} className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Form Inputs */}
        <div className="lg:col-span-7 space-y-6">
          {!customerUser ? (
            <div className="bg-amber-50/80 rounded-3xl p-6 sm:p-8 border border-amber-200 text-center space-y-4 shadow-sm">
              <div className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-700 border border-amber-300 flex items-center justify-center mx-auto shadow-sm">
                <Lock className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <span className="px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-amber-100 text-amber-800 border border-amber-300">
                  BẮT BUỘC ĐĂNG NHẬP TÀI KHOẢN
                </span>
                <h3 className="text-lg font-black text-slate-900 mt-1">
                  Đăng Nhập Khách Hàng Để Đặt Hàng &amp; Nhận Bảo Hành
                </h3>
                <p className="text-xs text-slate-600 max-w-md mx-auto">
                  Quý khách vui lòng đăng nhập tài khoản thành viên và hoàn thiện đầy đủ địa chỉ trong Hồ Sơ Cá Nhân trước khi tiến hành đặt hàng.
                </p>
              </div>

              <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
                <Link
                  href="/DangNhap"
                  className="w-full sm:w-auto px-6 py-3 rounded-xl btn-gold text-xs font-black flex items-center justify-center gap-2 shadow-md text-white"
                >
                  <UserCheck className="w-4 h-4 text-white" />
                  <span>Đăng Nhập Ngay</span>
                </Link>
                <Link
                  href="/DangKy"
                  className="w-full sm:w-auto px-6 py-3 rounded-xl bg-white hover:bg-slate-100 border border-slate-300 text-slate-800 text-xs font-bold flex items-center justify-center gap-2 transition-colors"
                >
                  <span>Tạo Tài Khoản Mới</span>
                </Link>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 text-emerald-800 font-medium">
                  <UserCheck className="w-4 h-4 text-emerald-600" />
                  <span>
                    Đặt hàng với tài khoản: <strong className="text-slate-900 font-bold">{customerUser.name}</strong> ({customerUser.phone})
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    IShopStore.logoutCustomer();
                    setCustomerUser(null);
                    router.push('/');
                  }}
                  className="text-slate-500 hover:text-slate-900 text-[11px] underline font-semibold cursor-pointer"
                >
                  Đăng xuất
                </button>
              </div>

              {!profileCheck.isComplete && (
                <IncompleteProfileCard
                  missingFields={profileCheck.missingFields}
                  actionLabel="đặt hàng"
                />
              )}
            </div>
          )}

          <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-4">
            <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2">
              <Truck className="w-4 h-4 text-blue-600" />
              <span>1. Thông Tin Nhận Hàng</span>
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="text-slate-700 font-bold mb-1 block">Họ và tên người nhận *:</label>
                <input autoComplete="off"
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder=""
                  className="w-full p-3 rounded-xl bg-white border border-slate-300 text-slate-900 focus:outline-none focus:border-blue-500 shadow-sm placeholder:text-slate-400"
                />
              </div>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-slate-700 font-bold block">Số điện thoại liên hệ *:</label>
                  <span className={`text-[11px] font-mono font-bold ${formData.phone.length === 10 && !phoneError ? 'text-emerald-600' : 'text-slate-400'}`}>
                    {formData.phone.length}/10 số
                  </span>
                </div>
                <input autoComplete="off"
                  type="tel"
                  inputMode="numeric"
                  required
                  value={formData.phone}
                  onChange={(e) => handleCheckoutPhoneChange(e.target.value)}
                  placeholder="Số điện thoại (10 số)"
                  className={`w-full p-3 rounded-xl bg-white border text-slate-900 font-mono focus:outline-none shadow-sm placeholder:text-slate-400 ${
                    phoneError ? 'border-rose-400 focus:border-rose-500' : 'border-slate-300 focus:border-blue-500'
                  }`}
                />
                {phoneError && (
                  <p className="text-[11px] font-semibold text-rose-600 flex items-center gap-1 mt-1">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>{phoneError}</span>
                  </p>
                )}
              </div>
            </div>

            <div className="text-xs">
              <VietnamAddressPicker
                initialCity={formData.city}
                initialAddress={formData.address}
                onChange={(val) =>
                  setFormData((prev) => ({
                    ...prev,
                    city: val.city,
                    address: val.fullAddress,
                  }))
                }
              />
            </div>

            <div className="text-xs">
              <label className="text-slate-700 font-bold mb-1 block">
                Email nhận hóa đơn điện tử &amp; phiếu bảo hành *:
              </label>
              <input autoComplete="off"
                type="email"
                required
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                placeholder=""
                className="w-full p-3 rounded-xl bg-white border border-slate-300 text-slate-900 focus:outline-none focus:border-blue-500 shadow-sm placeholder:text-slate-400"
              />
              <p className="text-[11px] text-slate-500 mt-1">
                ⚡ Hóa đơn mua hàng, phiếu đặt cọc và thông báo bảo hành sẽ được gửi tự động về hòm thư này.
              </p>
            </div>

            <div className="text-xs">
              <label className="text-slate-700 font-bold mb-1 block">Ghi chú giao hàng (Tùy chọn):</label>
              <textarea
                rows={2}
                value={formData.notes}
                onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                placeholder=""
                className="w-full p-3 rounded-xl bg-white border border-slate-300 text-slate-900 focus:outline-none focus:border-blue-500 shadow-sm placeholder:text-slate-400"
              />
            </div>
          </div>

          {/* Pre-Order & Đặt Cọc % Giá Trị */}
          <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-amber-500" />
                <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
                  Đặt Trước (Pre-Order) &amp; Đặt Cọc Giữ Máy Mới
                </h3>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input autoComplete="off"
                  type="checkbox"
                  checked={isPreOrder}
                  onChange={(e) => setIsPreOrder(e.target.checked)}
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-amber-500"></div>
              </label>
            </div>

            {isPreOrder && (
              <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 space-y-3 animate-in fade-in duration-200 text-xs">
                <p className="text-amber-900 font-semibold leading-relaxed">
                  Quý khách đang chọn chế độ <strong>Đặt Trước Giữ Máy Đợt 1</strong>. Theo quy định thực tế các chuỗi bán lẻ Apple Flagship (TopZone, FPT Shop), quý khách có thể chọn tỷ lệ đặt cọc:
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                  {[
                    { pct: 10, label: 'Cọc 10% (Tiêu Chuẩn)' },
                    { pct: 20, label: 'Cọc 20% (Ưu Tiên Đợt 1)' },
                    { pct: 100, label: 'Cọc 100% (Toàn Bộ)' },
                  ].map((tier) => (
                    <button
                      key={tier.pct}
                      type="button"
                      onClick={() => setDepositPercent(tier.pct)}
                      className={`p-2.5 rounded-xl border font-bold text-center transition cursor-pointer ${
                        depositPercent === tier.pct
                          ? 'border-amber-500 bg-amber-500 text-white shadow-sm'
                          : 'border-amber-200 bg-white text-slate-800 hover:bg-amber-100/50'
                      }`}
                    >
                      <div className="text-sm font-black">{tier.pct}%</div>
                      <div className="text-[10px] opacity-90">{tier.label}</div>
                    </button>
                  ))}
                </div>

                <div className="p-3 bg-white rounded-xl border border-amber-200/80 space-y-1.5 text-slate-700">
                  <div className="flex justify-between">
                    <span>Số tiền đặt cọc thanh toán ngay:</span>
                    <strong className="text-amber-700 font-mono text-sm">
                      {formatVND(Math.round(totalAmount * (depositPercent / 100)))}
                    </strong>
                  </div>
                  <div className="flex justify-between text-slate-500">
                    <span>Số tiền còn lại thanh toán khi nhận máy:</span>
                    <strong className="text-slate-900 font-mono">
                      {formatVND(Math.max(0, totalAmount - Math.round(totalAmount * (depositPercent / 100))))}
                    </strong>
                  </div>
                  <div className="flex justify-between text-emerald-700 font-medium pt-1 border-t border-slate-100 text-[11px]">
                    <span>Dự kiến bàn giao máy:</span>
                    <strong>Sau 3 - 5 ngày làm việc</strong>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Payment Method Selector */}
          <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-4">
            <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-emerald-600" />
              <span>2. Phương Thức Thanh Toán</span>
            </h2>

            <div className="space-y-3">
              <div
                onClick={() => setPaymentMethod('vietqr')}
                className={`p-4 rounded-2xl border cursor-pointer transition-all flex items-center justify-between gap-4 ${
                  paymentMethod === 'vietqr'
                    ? 'border-blue-500 bg-blue-50/70 shadow-sm'
                    : 'border-slate-200 bg-white hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center gap-3">
                  <div
                    className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 ${
                      paymentMethod === 'vietqr'
                        ? 'border-blue-600 bg-blue-600 text-white'
                        : 'border-slate-300'
                    }`}
                  >
                    {paymentMethod === 'vietqr' && <span className="w-2 h-2 rounded-full bg-white" />}
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                      <span>Chuyển Khoản VietQR Napas 247</span>
                      <span className="px-2 py-0.5 text-[10px] bg-blue-100 text-blue-700 rounded font-bold">
                        Khuyên dùng
                      </span>
                    </h3>
                    <p className="text-xs text-slate-600">
                      Tự động tạo mã QR có số tiền và nội dung chuyển khoản, xử lý đơn ngay tức thì.
                    </p>
                  </div>
                </div>
                <Zap className="w-6 h-6 text-amber-500 shrink-0" />
              </div>

              <div
                onClick={() => setPaymentMethod('cash')}
                className={`p-4 rounded-2xl border cursor-pointer transition-all flex items-center justify-between gap-4 ${
                  paymentMethod === 'cash'
                    ? 'border-blue-500 bg-blue-50/70 shadow-sm'
                    : 'border-slate-200 bg-white hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center gap-3">
                  <div
                    className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 ${
                      paymentMethod === 'cash'
                        ? 'border-blue-600 bg-blue-600 text-white'
                        : 'border-slate-300'
                    }`}
                  >
                    {paymentMethod === 'cash' && <span className="w-2 h-2 rounded-full bg-white" />}
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">Thanh Toán Tiền Mặt Khi Nhận Hàng (COD)</h3>
                    <p className="text-xs text-slate-600">
                      Kiểm tra máy nguyên seal, mở hộp kiểm tra đúng model rồi thanh toán cho shipper.
                    </p>
                  </div>
                </div>
                <Truck className="w-6 h-6 text-slate-400 shrink-0" />
              </div>
            </div>
          </div>
        </div>

        {/* Right Summary */}
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-md space-y-5 sticky top-28">
            <h3 className="text-base font-bold text-slate-900 pb-3 border-b border-slate-100">
              Đơn Hàng ({cart.length} món)
            </h3>

            <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
              {cart.map((item) => (
                <div key={item.id} className="flex items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-3 truncate">
                    <div className="w-10 h-10 rounded-lg bg-gradient-to-b from-slate-100 to-slate-200 border border-slate-200 p-1 shrink-0 flex items-center justify-center overflow-hidden">
                      {item.imageUrl ? (
                        <img
                          src={item.imageUrl}
                          alt={item.name}
                          className="w-full h-full object-contain"
                        />
                      ) : (
                        <ShoppingBag className="w-5 h-5 text-slate-400" />
                      )}
                    </div>
                    <div className="truncate">
                      <h4 className="font-bold text-slate-900 truncate">{item.name}</h4>
                      <span className="text-slate-500 font-medium">SL: {item.quantity}</span>
                    </div>
                  </div>
                  <span className="font-black text-amber-700 shrink-0">
                    {formatVND(item.price * item.quantity)}
                  </span>
                </div>
              ))}
            </div>

            <div className="border-t border-slate-100 pt-3 space-y-2 text-xs text-slate-700">
              <div className="flex justify-between">
                <span className="text-slate-500">Phí giao hàng:</span>
                <span className="text-emerald-700 font-bold">Miễn phí 100%</span>
              </div>

              {/* Tích lũy điểm thưởng theo tỷ lệ 100k = 10 điểm */}
              <div className="flex items-center justify-between p-3 rounded-2xl bg-amber-500/10 border border-amber-300">
                <span className="font-bold text-amber-800 flex items-center gap-1.5 text-xs">
                  <Sparkles className="w-3.5 h-3.5 text-amber-600" /> Tích lũy đơn này:
                </span>
                <span className="font-black text-amber-900 bg-amber-100 px-2 py-0.5 rounded-lg border border-amber-300 text-xs">
                  +{Math.floor(totalAmount / 10000).toLocaleString('vi-VN')} điểm
                </span>
              </div>

              <div className="flex justify-between text-sm pt-2 border-t border-slate-100">
                <span className="font-bold text-slate-900">Tổng thanh toán:</span>
                <span className="text-2xl font-black text-amber-700">
                  {formatVND(totalAmount)}
                </span>
              </div>

              {/* Thông tin số tiền cọc nếu Pre-order */}
              {isPreOrder && (
                <div className="p-3 bg-indigo-50/80 rounded-xl border border-indigo-200 text-xs space-y-1">
                  <div className="flex justify-between font-bold text-indigo-900">
                    <span>Số tiền cọc cần thanh toán ({depositPercent}%):</span>
                    <span className="font-mono text-amber-700">
                      {formatVND(Math.round(totalAmount * (depositPercent / 100)))}
                    </span>
                  </div>
                  <div className="flex justify-between text-slate-600 text-[11px]">
                    <span>Còn lại thanh toán khi nhận máy:</span>
                    <span className="font-mono font-bold text-slate-900">
                      {formatVND(Math.max(0, totalAmount - Math.round(totalAmount * (depositPercent / 100))))}
                    </span>
                  </div>
                </div>
              )}

              {/* Ràng buộc đơn hàng giá trị lớn trên 100 triệu */}
              {(totalAmount >= 100000000 ||
                cart.filter((c) => c.type === 'phone').reduce((sum, c) => sum + c.quantity, 0) >= 5) && (
                <div className="p-3.5 bg-amber-50 border-2 border-amber-400 rounded-2xl space-y-1 text-xs text-amber-900 shadow-sm animate-in fade-in duration-200">
                  <div className="flex items-center gap-1.5 font-black text-amber-950">
                    <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                    <span>ĐƠN HÀNG GIÁ TRỊ LỚN (&gt;100.000.000đ)</span>
                  </div>
                  <p className="text-[11px] leading-relaxed text-amber-800">
                    Đơn hàng cần được <strong>Ban Giám Đốc / Admin iShop duyệt hạn mức kho</strong> trước khi xuất hàng để tránh thất thoát.
                  </p>
                </div>
              )}
            </div>

            {stockError && (
              <div className="p-3.5 bg-red-50 border border-red-300 rounded-2xl flex items-start gap-2.5 text-xs text-red-800 font-bold animate-in fade-in duration-200">
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                <span className="leading-relaxed">{stockError}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-4 rounded-2xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 disabled:opacity-60 text-white font-bold text-sm shadow-lg shadow-blue-600/25 flex items-center justify-center gap-2 transition-transform hover:scale-[1.02] cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{isSubmitting ? 'ĐANG XỬ LÝ ĐƠN HÀNG...' : 'XÁC NHẬN ĐẶT HÀNG NGAY'}</span>
            </button>
          </div>
        </div>
      </form>

      <IncompleteProfileModal
        isOpen={showIncompleteProfileModal}
        onClose={() => setShowIncompleteProfileModal(false)}
        missingFields={profileCheck.missingFields}
        actionLabel="đặt hàng"
      />
    </div>
  );
}
