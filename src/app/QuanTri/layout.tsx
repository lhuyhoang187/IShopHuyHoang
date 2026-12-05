'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Store,
  ShoppingCart,
  Wrench,
  Package,
  Truck,
  Users,
  Wallet,
  Settings,
  Globe,
  ShieldAlert,
  Clock,
  ChevronDown,
  UserCheck,
  User,
  Sparkles,
  Tag,
  Bell,
  CheckCircle2,
  AlertCircle,
  Lock,
  LogOut,
  KeyRound,
  Shield,
  ArrowRight,
  RefreshCw,
} from 'lucide-react';
import { IShopStore, RecentItem } from '@/ThuVien/KhoDuLieu';
import { Role, Invoice, RepairTicket, StaffUser } from '@/ThuVien/KieuDuLieu';
import { NoAutofillPasswordInput } from '@/ThanhPhan/DungChung/ONhapMatKhauKhongTuDien';

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [staffUser, setStaffUser] = useState<StaffUser | null>(null);
  const [currentRole, setCurrentRole] = useState<Role>('admin');
  const [recentItems, setRecentItems] = useState<RecentItem[]>([]);
  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const [pendingRepairs, setPendingRepairs] = useState<RepairTicket[]>([]);
  const [latestInvoices, setLatestInvoices] = useState<Invoice[]>([]);
  const [isMounted, setIsMounted] = useState(false);
  const [isCheckingSession, setIsCheckingSession] = useState(true);

  // Staff Login Form state
  const [authTab, setAuthTab] = useState<'login' | 'register'>('login');
  const [loginUsername, setLoginUsername] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [regName, setRegName] = useState('');
  const [regUsername, setRegUsername] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authSuccess, setAuthSuccess] = useState<string | null>(null);
  const [isAuthenticating, setIsAuthenticating] = useState(false);

  const loadAdminState = () => {
    const user = IShopStore.getStaffUser();
    if (user?.avatar && user.avatar.length === 65535) {
      user.avatar = undefined;
    }
    setStaffUser(user);
    if (user) {
      setCurrentRole(user.role);
    } else {
      setCurrentRole(IShopStore.getRole());
    }
    setRecentItems(IShopStore.getRecentItems());
    const reps = IShopStore.getRepairs().filter((r) => r.status === 'received' || r.status === 'inspecting');
    const invs = IShopStore.getInvoices();
    setPendingRepairs(reps);
    setLatestInvoices(invs.slice(0, 4));
  };

  useEffect(() => {
    setIsMounted(true);
    let active = true;
    IShopStore.verifySessionWithServer()
      .then(() => {
        if (!active) return;
        loadAdminState();
        setIsCheckingSession(false);
        IShopStore.hydrateFromDatabase();
      })
      .catch(() => {
        if (!active) return;
        loadAdminState();
        setIsCheckingSession(false);
      });

    const listener = () => loadAdminState();
    window.addEventListener('ishop_data_changed', listener);
    const interval = setInterval(() => {
      if (document.visibilityState === 'visible') {
        IShopStore.hydrateFromDatabase();
      }
    }, 10000);
    return () => {
      active = false;
      window.removeEventListener('ishop_data_changed', listener);
      clearInterval(interval);
    };
  }, []);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
    IShopStore.hydrateFromDatabase();
  }, [pathname]);

  const handleStaffLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthSuccess(null);
    setIsAuthenticating(true);

    try {
      const res = await fetch('/Api/XacThuc/NhanVien/DangNhap', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: loginUsername,
          password: loginPassword,
        }),
      });
      const json = await res.json();

      if (json.isPending) {
        const pendingUser: StaffUser = {
          id: json.data.id,
          username: json.data.username,
          name: json.data.name,
          role: 'pending',
        };
        setStaffUser(pendingUser);
        IShopStore.setStaffUser(pendingUser, json.bootId);
        return;
      }

      if (json.success && json.data) {
        const cachedAvatar = IShopStore.getStaffAvatar(json.data.username);
        const finalUser = {
          ...json.data,
          avatar: json.data.avatar || cachedAvatar,
        };
        IShopStore.setStaffUser(finalUser, json.bootId);
        setStaffUser(finalUser);
        setCurrentRole(finalUser.role);
      } else {
        setAuthError(json.error || 'Đăng nhập không thành công');
      }
    } catch (err: any) {
      setAuthError('Lỗi kết nối máy chủ xác thực CSDL MySQL: ' + (err?.message || ''));
    } finally {
      setIsAuthenticating(false);
    }
  };


  const handleStaffRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthSuccess(null);
    setIsAuthenticating(true);

    try {
      const res = await fetch('/Api/XacThuc/NhanVien/DangKy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: regName,
          username: regUsername,
          password: regPassword,
        }),
      });
      const json = await res.json();

      if (json.success) {
        setAuthSuccess(json.message);
        setAuthTab('login');
        setLoginUsername(regUsername);
        setLoginPassword(regPassword);
      } else {
        setAuthError(json.error || 'Lỗi đăng ký tài khoản');
      }
    } catch (err: any) {
      setAuthError('Lỗi kết nối máy chủ: ' + (err?.message || ''));
    } finally {
      setIsAuthenticating(false);
    }
  };

  const handleLogout = () => {
    IShopStore.logoutStaff();
    setStaffUser(null);
  };

  if (!isMounted || isCheckingSession) {
    return <div className="min-h-screen bg-slate-50 flex items-center justify-center text-slate-500 text-xs font-medium">Đang xác thực phiên làm việc cổng quản trị...</div>;
  }

  // 1. MANDATORY AUTH GATE: If not logged in, show Staff Login Gateway
  if (!staffUser) {
    return (
      <div className="min-h-screen w-full bg-slate-50 text-slate-800 flex flex-col justify-center items-center p-4 selection:bg-amber-400 selection:text-black">
        {/* Background glow */}
        <div className="fixed inset-0 overflow-hidden pointer-events-none z-0">
          <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-[700px] h-[350px] bg-amber-500/[0.08] rounded-full blur-[130px]" />
        </div>

        <div className="relative z-10 max-w-md w-full bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-xl space-y-6">
          {/* Logo & Header */}
          <div className="text-center space-y-2">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-amber-500 to-amber-600 p-0.5 mx-auto shadow-md">
              <div className="w-full h-full bg-slate-900 rounded-[14px] flex items-center justify-center">
                <Lock className="w-6 h-6 text-amber-400" />
              </div>
            </div>
            <h1 className="text-2xl font-black text-slate-900">Cổng Đăng Nhập Nội Bộ</h1>
            <p className="text-xs text-slate-500">
              Khu vực dành riêng cho Nhân Viên & Chủ Cửa Hàng iShop Huy Hoàng. Bắt buộc xác thực tài khoản.
            </p>
          </div>

          {/* Tabs */}
          <div className="grid grid-cols-2 p-1 rounded-xl bg-slate-100 border border-slate-200 text-xs font-bold">
            <button
              onClick={() => {
                setAuthTab('login');
                setAuthError(null);
              }}
              className={`py-2 rounded-lg transition-colors ${authTab === 'login' ? 'bg-slate-900 text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
            >
              Đăng Nhập Làm Việc
            </button>
            <button
              onClick={() => {
                setAuthTab('register');
                setAuthError(null);
              }}
              className={`py-2 rounded-lg transition-colors ${authTab === 'register' ? 'bg-slate-900 text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
            >
              Nhân Viên Mới
            </button>
          </div>

          {/* Alerts */}
          {authError && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
              <span>{authError}</span>
            </div>
          )}

          {authSuccess && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-medium flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
              <span>{authSuccess}</span>
            </div>
          )}

          {/* Form */}
          {authTab === 'login' ? (
            <form onSubmit={handleStaffLogin} autoComplete="off" className="space-y-4 text-xs">
              <div>
                <label className="text-slate-700 font-semibold mb-1 block">Tên đăng nhập (Username):</label>
                <input
                  type="text"
                  name="ishop_staff_login_username"
                  id="ishop_staff_login_username"
                  autoComplete="off"
                  required
                  value={loginUsername}
                  onChange={(e) => setLoginUsername(e.target.value)}
                  placeholder="Tên đăng nhập"
                  className="w-full p-3 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 font-mono focus:outline-none focus:border-amber-500 focus:bg-white"
                />
              </div>

              <div>
                <label className="text-slate-700 font-semibold mb-1 block">Mật khẩu:</label>
                <input
                  type="password"
                  name="ishop_staff_login_password"
                  id="ishop_staff_login_password"
                  autoComplete="new-password"
                  required
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="Nhập mật khẩu"
                  className="w-full p-3 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 font-mono focus:outline-none focus:border-amber-500 focus:bg-white"
                />
              </div>

              <button
                type="submit"
                disabled={isAuthenticating}
                className="w-full py-3.5 rounded-xl btn-gold text-sm font-black flex items-center justify-center gap-2 shadow-lg disabled:opacity-50"
              >
                {isAuthenticating ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin text-black" />
                    <span>Đang xác thực...</span>
                  </>
                ) : (
                  <>
                    <KeyRound className="w-4 h-4 text-black" />
                    <span>Đăng Nhập Cổng Quản Trị</span>
                  </>
                )}
              </button>
            </form>
          ) : (
            <form onSubmit={handleStaffRegister} autoComplete="off" className="space-y-4 text-xs">
              <div>
                <label className="text-slate-700 font-semibold mb-1 block">Họ và tên của bạn:</label>
                <input
                  type="text"
                  name="ishop_staff_reg_fullname"
                  autoComplete="off"
                  required
                  value={regName}
                  onChange={(e) => setRegName(e.target.value)}
                  placeholder="Họ tên người dùng"
                  className="w-full p-3 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 focus:outline-none focus:border-amber-500 focus:bg-white"
                />
              </div>

              <div>
                <label className="text-slate-700 font-semibold mb-1 block">Tên đăng nhập mong muốn:</label>
                <input
                  type="text"
                  name="ishop_staff_reg_handle"
                  autoComplete="one-time-code"
                  data-lpignore="true"
                  data-form-type="other"
                  required
                  value={regUsername}
                  onChange={(e) => setRegUsername(e.target.value)}
                  placeholder="Tên đăng nhập"
                  className="w-full p-3 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 font-mono focus:outline-none focus:border-amber-500 focus:bg-white"
                />
              </div>

              <div>
                <label className="text-slate-700 font-semibold mb-1 block">Mật khẩu khởi tạo:</label>
                <NoAutofillPasswordInput
                  name="ishop_staff_reg_sec"
                  required
                  value={regPassword}
                  onChange={(e) => setRegPassword(e.target.value)}
                  placeholder="Nhập mật khẩu"
                  className="w-full p-3 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 font-mono focus:outline-none focus:border-amber-500 focus:bg-white"
                />
              </div>

              <p className="text-[11px] text-slate-500">
                * Lưu ý: Tài khoản nhân viên mới đăng ký sẽ ở trạng thái chờ duyệt. Chủ Cửa Hàng sẽ phân quyền trực tiếp trước khi bạn có thể thao tác.
              </p>

              <button
                type="submit"
                disabled={isAuthenticating}
                className="w-full py-3.5 rounded-xl btn-gold text-sm font-black flex items-center justify-center gap-2 shadow-lg disabled:opacity-50"
              >
                <span>Gửi Yêu Cầu Cấp Tài Khoản</span>
                <ArrowRight className="w-4 h-4 text-black" />
              </button>
            </form>
          )}

          <div className="text-center pt-2">
            <Link
              href="/"
              className="text-xs text-slate-500 hover:text-slate-800 flex items-center justify-center gap-1.5 transition-colors"
            >
              <span>← Quay lại Cửa Hàng Khách Hàng</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // 2. PENDING APPROVAL GATE: If account created but not yet assigned role by owner
  if (staffUser.role === 'pending') {
    return (
      <div className="min-h-screen bg-slate-50 text-slate-800 flex flex-col justify-center items-center p-4">
        <div className="max-w-md w-full bg-white rounded-3xl p-8 border border-amber-300 text-center space-y-5 shadow-xl">
          <div className="w-16 h-16 rounded-full bg-amber-500/15 text-amber-600 border border-amber-500/30 flex items-center justify-center mx-auto animate-pulse">
            <Clock className="w-8 h-8" />
          </div>
          <div>
            <span className="px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-amber-500/15 text-amber-700 border border-amber-500/30">
              TÀI KHOẢN CHỜ PHÊ DUYỆT
            </span>
            <h2 className="text-xl font-bold text-slate-900 mt-2">Xin chào, {staffUser.name}!</h2>
            <p className="text-xs text-slate-500 mt-1 leading-relaxed">
              Tài khoản nhân viên <strong>{staffUser.username}</strong> của bạn đã được ghi nhận vào CSDL. Hiện tại tài khoản đang chờ Chủ Cửa Hàng (Admin) xét duyệt và cấp quyền trước khi có thể vào hệ thống.
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-700 text-left space-y-1.5 font-mono">
            <p>• Trạng thái: <strong className="text-amber-600">pending (chờ duyệt)</strong></p>
            <p>• Vui lòng báo Chủ Shop truy cập mục: <strong className="text-slate-900">Nhân Sự & Phân Quyền</strong></p>
          </div>

          <div className="pt-2 flex gap-3">
            <button
              onClick={handleLogout}
              className="w-full py-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs border border-slate-200"
            >
              Đăng Xuất
            </button>
            <Link
              href="/"
              className="w-full py-3 rounded-xl bg-slate-900 hover:bg-black text-white font-bold text-xs border border-slate-800 flex items-center justify-center"
            >
              Về Trang Khách
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const navItems: { name: string; href: string; icon: any; permissionKey?: string; adminOnly?: boolean }[] = [
    { name: 'Tổng Quan', href: '/QuanTri', icon: Store },
    { name: 'Bán Hàng', href: '/QuanTri/BanHang', icon: ShoppingCart, permissionKey: 'pos' },
    { name: 'Khuyến Mãi', href: '/QuanTri/KhuyenMai', icon: Tag, permissionKey: 'promotions' },
    { name: 'Sửa Chữa', href: '/QuanTri/SuaChua', icon: Wrench, permissionKey: 'repairs' },
    { name: 'Quản lý Hàng', href: '/QuanTri/KhoHang/DienThoai', icon: Package },
    { name: 'Đối Tác', href: '/QuanTri/DoiTac', icon: Users, permissionKey: 'partners' },
    { name: 'Nhân Sự', href: '/QuanTri/NhanSu', icon: UserCheck, permissionKey: 'staff_management', adminOnly: true },
    { name: 'Cấu Hình', href: '/QuanTri/CauHinh', icon: Settings, permissionKey: 'settings' },
    { name: 'Tài Khoản', href: '/QuanTri/HoSo', icon: User },
  ];

  const roleLabels: Record<Role, { label: string; color: string }> = {
    admin: { label: 'Chủ Shop', color: 'badge-glow-gold' },
    technician: { label: 'Kỹ Thuật Viên', color: 'badge-glow-violet' },
    cashier: { label: 'Thu Ngân', color: 'badge-glow-cyan' },
    pending: { label: 'Chờ Duyệt', color: 'bg-slate-200 text-slate-700' },
  };

  return (
    <div className="min-h-screen flex flex-col bg-transparent text-slate-800 font-sans selection:bg-amber-400 selection:text-black overflow-x-clip">
      {/* Top Admin Enterprise Cockpit Bar */}
      <header className="bg-white/95 backdrop-blur-2xl border-b border-slate-200 sticky top-0 z-40 shadow-sm text-slate-900">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 flex items-center justify-between h-16 gap-2 sm:gap-3">
          {/* Logo */}
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <Link href="/QuanTri" className="flex items-center gap-2 sm:gap-3 group min-w-0">
              <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl sm:rounded-2xl bg-gradient-to-tr from-emerald-500 via-teal-400 to-cyan-500 flex items-center justify-center text-white font-black shadow-sm group-hover:scale-105 transition-transform shrink-0">
                <Store className="w-4 h-4 sm:w-5 sm:h-5 text-white" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 sm:gap-2">
                  <span className="font-black text-sm sm:text-base tracking-tight text-slate-900 truncate">
                    iShop Huy Hoàng
                  </span>
                  <span className="hidden sm:inline-flex px-2 py-0.5 rounded-full text-[9px] font-black bg-emerald-50 text-emerald-700 border border-emerald-200 uppercase shrink-0">
                    ERP / POS 2026
                  </span>
                </div>
                <span className="hidden md:block text-[10px] text-slate-500 -mt-0.5 font-medium truncate">
                  Hệ Thống Quản Trị Chuỗi &amp; Bán Lẻ
                </span>
              </div>
            </Link>
          </div>

          {/* Quick Access: Recent Items */}
          <div className="hidden lg:flex items-center gap-2.5 text-xs text-slate-500">
            <span className="flex items-center gap-1.5 font-bold text-slate-700 shrink-0">
              <Clock className="w-3.5 h-3.5 text-amber-600" />
              <span>Xem gần đây:</span>
            </span>
            <div className="flex items-center gap-1.5 overflow-x-auto max-w-md py-1">
              {recentItems.slice(0, 3).map((item) => (
                <Link
                  key={item.id}
                  href={item.url}
                  className="px-2.5 py-1 rounded-xl bg-slate-100 hover:bg-amber-50 text-slate-700 hover:text-amber-800 border border-slate-200 text-[11px] font-mono shrink-0 transition-colors"
                  title={item.title}
                >
                  {item.code}
                </Link>
              ))}
            </div>
          </div>

          {/* Top Actions: Notifications, Staff Profile & Logout */}
          <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
            {/* Notification Bell */}
            <div className="relative">
              <button
                onClick={() => setIsNotifOpen(!isNotifOpen)}
                className="relative p-2 sm:p-2.5 rounded-xl sm:rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-700 hover:text-slate-900 border border-slate-200 transition-all cursor-pointer"
                title="Thông báo hệ thống thời gian thực"
              >
                <Bell className="w-4 h-4 text-amber-600" />
                {pendingRepairs.length > 0 && (
                  <span className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-rose-500 text-white font-bold text-[10px] flex items-center justify-center border-2 border-white shadow-md animate-pulse">
                    {pendingRepairs.length}
                  </span>
                )}
              </button>

              {isNotifOpen && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setIsNotifOpen(false)} />
                  <div className="fixed inset-x-3 top-16 sm:absolute sm:inset-x-auto sm:right-0 sm:top-auto sm:mt-2 w-auto sm:w-96 max-h-[75vh] overflow-y-auto bg-white/98 backdrop-blur-3xl border border-slate-200 rounded-3xl shadow-2xl p-4 z-50 animate-in fade-in space-y-3 text-slate-900">
                    <div className="flex items-center justify-between pb-2 border-b border-slate-200 text-xs">
                      <div className="flex items-center gap-1.5 font-black text-slate-900">
                        <Bell className="w-4 h-4 text-amber-600" />
                        <span>THÔNG BÁO VẬN HÀNH</span>
                      </div>
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-800 font-bold border border-amber-200">
                        {pendingRepairs.length} phiếu chờ xử lý
                      </span>
                    </div>

                    <div className="space-y-2">
                      <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
                        Phiếu Sửa Chữa Cần Tiếp Nhận:
                      </span>
                      {pendingRepairs.length === 0 ? (
                        <p className="text-xs text-slate-400 italic py-1">Không có phiếu sửa chữa tồn đọng.</p>
                      ) : (
                        pendingRepairs.slice(0, 3).map((r) => (
                          <Link
                            key={r.id}
                            href="/QuanTri/SuaChua"
                            onClick={() => setIsNotifOpen(false)}
                            className="p-2.5 rounded-2xl bg-slate-50 hover:bg-amber-50 border border-slate-200 hover:border-amber-300 flex items-start justify-between text-xs transition-colors block"
                          >
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="font-mono font-bold text-amber-700">{r.ticketCode}</span>
                                <span className="font-bold text-slate-900">{r.deviceModel}</span>
                              </div>
                              <p className="text-[11px] text-slate-500 truncate max-w-[200px] mt-0.5">{r.issueDescription}</p>
                            </div>
                            <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-800 font-semibold shrink-0 border border-amber-200">
                              Chờ xử lý
                            </span>
                          </Link>
                        ))
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* Customer Portal Link */}
            <Link
              href="/"
              target="_blank"
              className="flex items-center gap-1.5 p-2 sm:px-3 sm:py-2 rounded-xl sm:rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-700 hover:text-slate-900 text-xs font-bold border border-slate-200 transition-all"
              title="Mở cổng bán hàng cho khách trải nghiệm"
            >
              <Globe className="w-4 h-4 sm:w-3.5 sm:h-3.5 text-cyan-600" />
              <span className="hidden sm:inline">Cổng Khách Hàng</span>
            </Link>

            {/* Staff User Profile Badge & Quick Avatar */}
            <div className="flex items-center gap-1.5 sm:gap-2 pl-1.5 sm:pl-2 border-l border-slate-200">
              <Link
                href="/QuanTri/HoSo"
                className="flex items-center gap-2 p-1 sm:px-2.5 sm:py-1.5 rounded-xl sm:rounded-2xl bg-slate-100 hover:bg-slate-200 border border-slate-200 transition-all group"
                title="Xem hồ sơ, đổi mật khẩu và ảnh đại diện nhân viên"
              >
                <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-amber-500 via-amber-400 to-amber-600 p-0.5 shrink-0 shadow-sm">
                  <div className="w-full h-full bg-slate-900 rounded-[10px] flex items-center justify-center text-amber-300 font-black text-xs overflow-hidden">
                    {staffUser.avatar ? (
                      <img
                        src={staffUser.avatar}
                        alt={staffUser.name}
                        className="w-full h-full object-cover block"
                        onError={(e) => {
                          (e.currentTarget as HTMLElement).style.display = 'none';
                        }}
                      />
                    ) : (
                      staffUser.name.charAt(0).toUpperCase()
                    )}
                  </div>
                </div>
                <div className="hidden sm:flex flex-col text-left">
                  <span className="text-xs font-bold text-slate-900 group-hover:text-amber-700 transition-colors truncate max-w-[120px]">
                    {staffUser.name}
                  </span>
                  <span className="text-[10px] text-amber-700 font-semibold leading-none">
                    {roleLabels[currentRole]?.label || 'Nhân viên'}
                  </span>
                </div>
              </Link>
              <button
                onClick={handleLogout}
                className="p-2 sm:p-2.5 rounded-xl sm:rounded-2xl bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 transition-all cursor-pointer"
                title="Đăng xuất khỏi hệ thống quản trị"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Module Navigation Bar */}
        <nav className="bg-slate-50/90 border-t border-slate-200 px-3 sm:px-6 overflow-x-auto no-scrollbar">
          <div className="max-w-7xl mx-auto flex items-center gap-1 py-1.5 text-[11px] xl:text-xs font-bold">
            {navItems
              .filter((item) => {
                if (currentRole === 'admin') return true;
                if (item.permissionKey) {
                  return IShopStore.hasPermission(currentRole, item.permissionKey);
                }
                return !item.adminOnly;
              })
              .map((item) => {
                const Icon = item.icon;
                const isActive =
                  item.href === '/QuanTri'
                    ? pathname === '/QuanTri'
                    : item.href === '/QuanTri/KhoHang/DienThoai'
                      ? pathname.startsWith('/QuanTri/KhoHang') || pathname.startsWith('/QuanTri/NhapKho')
                      : pathname.startsWith(item.href.split('?')[0]);

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`flex items-center gap-1.5 px-2.5 xl:px-3 py-2 rounded-xl font-bold shrink-0 whitespace-nowrap transition-all ${isActive
                      ? 'bg-white text-emerald-800 border border-emerald-300 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-white/70'
                      }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span>{item.name}</span>
                  </Link>
                );
              })}
          </div>
        </nav>
      </header>

      {/* Main Admin Content Body */}
      <main className="flex-1 max-w-7xl w-full min-w-0 mx-auto p-3 sm:p-6 space-y-6">
        {children}
      </main>
    </div>
  );
}
