'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Smartphone,
  Headphones,
  Scale,
  Wrench,
  ShieldCheck,
  ShoppingCart,
  Search,
  Store,
  PhoneCall,
  Menu,
  X,
  Zap,
  Building2,
  User,
  LogOut,
  UserCheck,
  ChevronDown,
  ShoppingBag,
} from 'lucide-react';
import { IShopStore } from '@/ThuVien/KhoDuLieu';
import { CustomerUser } from '@/ThuVien/KieuDuLieu';
import { getTierByPoints } from '@/ThuVien/TichDiem';
import SmartSearchModal from './HopThoaiTimKiemThongMinh';

export default function Header() {
  const pathname = usePathname();
  const router = useRouter();
  const [cartCount, setCartCount] = useState(0);
  const [compareCount, setCompareCount] = useState(0);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [customerUser, setCustomerUser] = useState<CustomerUser | null>(null);
  const [isCustomerMenuOpen, setIsCustomerMenuOpen] = useState(false);

  const updateCounts = () => {
    const cart = IShopStore.getCart();
    const count = cart.reduce((sum, item) => sum + item.quantity, 0);
    setCartCount(count);
    setCompareCount(IShopStore.getComparisonList().length);
    setCustomerUser(IShopStore.getCustomerUser());
  };

  useEffect(() => {
    updateCounts();
    IShopStore.verifySessionWithServer().then(() => updateCounts()).catch(() => { });
    const listener = () => updateCounts();
    window.addEventListener('ishop_data_changed', listener);
    return () => window.removeEventListener('ishop_data_changed', listener);
  }, []);


  // Global Ctrl+K / Cmd+K shortcut to toggle Smart Search Modal
  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, []);

  // Close menus when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (!target.closest('.auth-menu-container')) {
        setIsCustomerMenuOpen(false);
      }
    };
    window.addEventListener('click', handleClickOutside);
    return () => window.removeEventListener('click', handleClickOutside);
  }, []);

  // 7 Danh mục cốt lõi của cửa hàng - Vừa vặn 100% trên một hàng, không bao giờ phải cuộn
  const navLinks = [
    {
      name: 'Điện Thoại',
      href: '/DienThoai',
      icon: Smartphone,
      badge: null,
    },
    {
      name: 'Phụ Kiện',
      href: '/PhuKien',
      icon: Headphones,
      badge: null,
    },
    {
      name: 'So Sánh',
      href: '/SoSanh',
      icon: Scale,
      badge: compareCount > 0 ? `${compareCount}` : null,
      badgeColor: 'bg-amber-400 text-black font-black',
    },
    {
      name: 'Đặt Lịch Sửa Chữa',
      href: '/SuaChua',
      icon: Wrench,
      //badge: '30 Phút',
      badgeColor: 'bg-emerald-100 text-emerald-800 border border-emerald-300',
    },
    {
      name: 'Tra Cứu Tiến Độ Sửa Chữa',
      href: '/SuaChua/TheoDoi',
      icon: Zap,
      badge: null,
    },
    {
      name: 'Tra Cứu Bảo Hành',
      href: '/BaoHanh',
      icon: ShieldCheck,
      badge: null,
    },
    {
      name: 'Giới Thiệu',
      href: '/GioiThieu',
      icon: Building2,
      badge: null,
    },
  ];

  return (
    <>
      <header className="sticky top-0 z-50 shadow-[0_4px_25px_rgba(15,23,42,0.06)] transition-all">
        {/* TẦNG 1: HEADER CHÍNH (TIỆN ÍCH & THƯƠNG HIỆU - Sáng sủa, sang trọng, tinh tế) */}
        <div className="relative z-30 bg-white/95 backdrop-blur-2xl border-b border-slate-200/80">
          <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
            <div className="flex items-center justify-between h-16 sm:h-20 gap-2 sm:gap-4">
              {/* 1. Logo Thương Hiệu Bên Trái */}
              <Link href="/" className="flex items-center gap-2 sm:gap-3 shrink-0 group min-w-0">
                <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl sm:rounded-2xl bg-gradient-to-tr from-amber-500 via-amber-400 to-amber-600 p-0.5 shadow-[0_0_20px_rgba(245,158,11,0.25)] group-hover:scale-105 group-hover:shadow-[0_0_30px_rgba(245,158,11,0.4)] transition-all shrink-0">
                  <div className="w-full h-full bg-slate-900 rounded-[10px] sm:rounded-[14px] flex items-center justify-center">
                    <Smartphone className="w-4 h-4 sm:w-5 sm:h-5 text-amber-300 group-hover:rotate-6 transition-transform" />
                  </div>
                </div>
                <div className="flex flex-col min-w-0">
                  <span className="text-base sm:text-xl font-black tracking-tight text-slate-900 flex items-center gap-1 sm:gap-1.5 leading-none truncate">
                    iShop <span className="text-gradient-gold">Huy Hoàng</span>
                  </span>
                  <span className="text-[9px] sm:text-[10px] tracking-wider uppercase text-slate-500 font-semibold flex items-center gap-1.5 mt-1 truncate">
                    Apple Flagship &amp; iCare
                  </span>
                </div>
              </Link>

              {/* 2. Ô Tìm Kiếm Ở Trung Tâm (Tự động co giãn theo khoảng trống) */}
              <div className="hidden lg:flex flex-1 max-w-sm xl:max-w-md mx-4">
                <button
                  onClick={() => setIsSearchOpen(true)}
                  className="w-full flex items-center justify-between px-4 py-2.5 rounded-2xl bg-slate-100/90 hover:bg-slate-200/80 border border-slate-200/90 hover:border-amber-500/60 text-slate-700 text-xs sm:text-sm transition-all shadow-inner group"
                >
                  <div className="flex items-center gap-2.5 truncate">
                    <Search className="w-4 h-4 text-amber-500 group-hover:scale-110 transition-transform shrink-0" />
                    <span className="group-hover:text-slate-900 transition-colors truncate">
                      Tìm kiếm
                    </span>
                  </div>
                  <kbd className="hidden sm:inline-flex items-center px-2 py-0.5 text-[10px] font-mono text-amber-800 bg-amber-100 border border-amber-300/80 rounded-lg font-bold shrink-0">
                    Ctrl K
                  </kbd>
                </button>
              </div>

              {/* 3. Cụm Tiện Ích Bên Phải (Gọn gàng, sáng sủa, thoáng đãng) */}
              <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
                {/* Nút Tìm kiếm trên mobile */}
                <button
                  onClick={() => setIsSearchOpen(true)}
                  className="lg:hidden p-2.5 text-slate-600 hover:text-slate-900 rounded-xl bg-slate-100 border border-slate-200"
                  title="Tìm kiếm"
                >
                  <Search className="w-5 h-5 text-amber-500" />
                </button>

                {/* Giỏ Hàng (Có badge số lượng) */}
                <Link
                  href="/GioHang"
                  className="relative flex items-center gap-2 px-3.5 py-2.5 rounded-2xl bg-slate-100/90 hover:bg-slate-200/80 border border-slate-200/90 hover:border-amber-500/50 transition-all text-slate-800 font-bold text-xs sm:text-sm shrink-0"
                  title="Giỏ hàng của bạn"
                >
                  <ShoppingCart className="w-4 h-4 text-amber-600 shrink-0" />
                  <span className="hidden xl:inline">Giỏ Hàng</span>
                  {cartCount > 0 && (
                    <span className="bg-gradient-to-r from-amber-500 to-amber-600 text-white font-black text-[11px] px-1.5 py-0.2 rounded-full shadow-md animate-pulse">
                      {cartCount}
                    </span>
                  )}
                </Link>

                {/* Trạng Thái Khách Hàng / Đăng Nhập */}
                {customerUser ? (
                  <div className="relative auth-menu-container hidden sm:block shrink-0">
                    <button
                      onClick={() => setIsCustomerMenuOpen(!isCustomerMenuOpen)}
                      className="flex items-center gap-2 px-3 py-1.5 rounded-2xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-900 font-bold text-xs sm:text-sm transition-all"
                      title="Thông tin thành viên"
                    >
                      <div className="w-7 h-7 rounded-full bg-gradient-to-tr from-amber-400 to-amber-600 text-white flex items-center justify-center font-black text-xs shadow-sm overflow-hidden shrink-0">
                        {customerUser.avatar ? (
                          <img src={customerUser.avatar} alt={customerUser.name} className="w-full h-full object-cover" />
                        ) : (
                          customerUser.name.charAt(0).toUpperCase()
                        )}
                      </div>
                      <span className="max-w-[110px] truncate">{customerUser.name}</span>
                      <ChevronDown className="w-3.5 h-3.5 opacity-70" />
                    </button>

                    {/* Popover thông tin khách hàng */}
                    {isCustomerMenuOpen && (
                      <div className="absolute right-0 mt-2 w-64 rounded-2xl bg-white/98 border border-slate-200 p-3 shadow-2xl backdrop-blur-2xl z-[100] space-y-2 text-xs animate-in fade-in zoom-in-95">
                        <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center gap-3">
                          <div className="w-10 h-10 rounded-xl bg-slate-100 border border-amber-400/40 overflow-hidden flex items-center justify-center shrink-0">
                            {customerUser.avatar ? (
                              <img src={customerUser.avatar} alt={customerUser.name} className="w-full h-full object-cover" />
                            ) : (
                              <span className="text-amber-700 font-bold text-sm">{customerUser.name.charAt(0)}</span>
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-1">
                              <span className="font-bold text-slate-900 text-xs truncate">{customerUser.name}</span>
                              {(() => {
                                const pts = Number(customerUser.points) || 0;
                                const tierInfo = getTierByPoints(pts);
                                return (
                                  <span
                                    className={`px-1.5 py-0.5 rounded text-[9px] font-bold border shrink-0 ${pts >= 1000
                                        ? 'bg-amber-100 text-amber-800 border-amber-300'
                                        : 'bg-slate-100 text-slate-600 border-slate-300'
                                      }`}
                                  >
                                    {tierInfo.tier}
                                  </span>
                                );
                              })()}
                            </div>
                            <p className="text-slate-500 text-[10px] truncate">{customerUser.phone || customerUser.email}</p>
                            <p className="text-amber-700 text-[10px] font-semibold">
                              Điểm: {(Number(customerUser.points) || 0).toLocaleString('vi-VN')} pts
                            </p>
                          </div>
                        </div>

                        <div className="space-y-1">
                          <Link
                            href="/TaiKhoan?tab=orders"
                            onClick={() => setIsCustomerMenuOpen(false)}
                            className="flex items-center gap-2 px-2.5 py-2 rounded-xl text-amber-900 font-bold bg-amber-50/80 hover:bg-amber-100/80 transition-colors"
                          >
                            <ShoppingBag className="w-4 h-4 text-amber-600" />
                            <span>Đơn Hàng &amp; Hóa Đơn Mua</span>
                          </Link>
                          <Link
                            href="/TaiKhoan"
                            onClick={() => setIsCustomerMenuOpen(false)}
                            className="flex items-center gap-2 px-2.5 py-2 rounded-xl text-slate-800 font-bold hover:bg-amber-50 transition-colors"
                          >
                            <User className="w-4 h-4 text-amber-600" />
                            <span>Hồ Sơ &amp; Đổi Mật Khẩu</span>
                          </Link>
                          <Link
                            href="/SuaChua/TheoDoi"
                            onClick={() => setIsCustomerMenuOpen(false)}
                            className="flex items-center gap-2 px-2.5 py-2 rounded-xl text-slate-700 hover:text-slate-900 hover:bg-slate-100 transition-colors"
                          >
                            <Wrench className="w-4 h-4 text-amber-600" />
                            <span>Theo dõi sửa máy iCare</span>
                          </Link>
                          <Link
                            href="/GioHang"
                            onClick={() => setIsCustomerMenuOpen(false)}
                            className="flex items-center gap-2 px-2.5 py-2 rounded-xl text-slate-700 hover:text-slate-900 hover:bg-slate-100 transition-colors"
                          >
                            <ShoppingCart className="w-4 h-4 text-amber-600" />
                            <span>Giỏ hàng hiện tại ({cartCount})</span>
                          </Link>
                        </div>

                        <div className="pt-1 border-t border-slate-200">
                          <button
                            onClick={() => {
                              IShopStore.logoutCustomer();
                              setCustomerUser(null);
                              setIsCustomerMenuOpen(false);
                              router.push('/');
                            }}
                            className="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl text-rose-600 hover:text-rose-700 hover:bg-rose-50 font-bold transition-colors text-left"
                          >
                            <LogOut className="w-4 h-4" />
                            <span>Đăng xuất tài khoản</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <Link
                    href="/DangNhap"
                    className="hidden sm:flex items-center gap-1.5 px-3.5 py-2.5 rounded-2xl bg-slate-100/90 hover:bg-slate-200/80 border border-slate-200/90 hover:border-amber-500/50 text-slate-800 font-bold text-xs sm:text-sm transition-all shadow-sm shrink-0"
                    title="Đăng nhập khách hàng"
                  >
                    <User className="w-4 h-4 text-blue-600 shrink-0" />
                    <span>Đăng Nhập</span>
                  </Link>
                )}

                {/* Nút Mở Menu Trên Mobile */}
                <button
                  onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
                  className="lg:hidden p-2.5 text-slate-600 hover:text-slate-900 rounded-xl bg-slate-100 border border-slate-200"
                  aria-label="Mở Menu"
                >
                  {isMobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* TẦNG 2: THANH MENU ĐIỀU HƯỚNG DỊCH VỤ - Sáng sủa, thanh lịch */}
        <div className="hidden lg:block relative z-10 bg-slate-50/95 backdrop-blur-2xl border-b border-slate-200/80 shadow-sm">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <nav className="flex items-center justify-start xl:justify-center py-2.5 gap-1.5 xl:gap-3.5 overflow-x-auto no-scrollbar">
              {navLinks.map((link) => {
                const Icon = link.icon;
                const isActive = pathname === link.href;
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    className={`flex items-center gap-2 px-3 py-1.5 xl:px-3.5 xl:py-2 rounded-xl transition-all shrink-0 text-xs xl:text-sm font-bold ${isActive
                        ? 'bg-amber-500/15 text-amber-900 border border-amber-300 shadow-sm font-black'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/70'
                      }`}
                  >
                    <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-amber-600' : 'text-amber-700/80'}`} />
                    <span className="whitespace-nowrap">{link.name}</span>
                    {link.badge && (
                      <span className={`px-2 py-0.5 text-[10px] rounded-full font-black ${link.badgeColor}`}>
                        {link.badge}
                      </span>
                    )}
                  </Link>
                );
              })}
            </nav>
          </div>
        </div>

        {/* MENU DI ĐỘNG KHI CLICK TOGGLE */}
        {isMobileMenuOpen && (
          <div className="lg:hidden bg-white/98 backdrop-blur-2xl border-b border-slate-200 px-5 py-6 space-y-4 animate-in slide-in-from-top duration-200 shadow-2xl max-h-[85vh] overflow-y-auto">
            {/* Nhóm 1: Mua Sắm Thiết Bị */}
            <div>
              <div className="text-[11px] font-black text-amber-700 uppercase tracking-wider mb-2.5">
                Mua Sắm &amp; So Sánh Sản Phẩm
              </div>
              <div className="space-y-1.5">
                {navLinks.slice(0, 3).map((link) => {
                  const Icon = link.icon;
                  const isActive = pathname === link.href;
                  return (
                    <Link
                      key={link.href}
                      href={link.href}
                      onClick={() => setIsMobileMenuOpen(false)}
                      className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-bold ${isActive
                          ? 'bg-amber-50 text-amber-900 border border-amber-300'
                          : 'text-slate-700 hover:bg-slate-100'
                        }`}
                    >
                      <div className="flex items-center gap-3">
                        <Icon className="w-4 h-4 text-amber-600" />
                        <span>{link.name}</span>
                      </div>
                      {link.badge && (
                        <span className={`px-2 py-0.5 text-[10px] rounded-full font-black ${link.badgeColor}`}>
                          {link.badge}
                        </span>
                      )}
                    </Link>
                  );
                })}
              </div>
            </div>

            {/* Nhóm 2: Dịch Vụ Sửa Chữa & Bảo Hành */}
            <div className="pt-2 border-t border-slate-200">
              <div className="text-[11px] font-black text-blue-700 uppercase tracking-wider mb-2.5">
                Dịch Vụ iCare &amp; Hỗ Trợ Kỹ Thuật
              </div>
              <div className="space-y-1.5">
                {navLinks.slice(3).map((link) => {
                  const Icon = link.icon;
                  const isActive = pathname === link.href;
                  return (
                    <Link
                      key={link.href}
                      href={link.href}
                      onClick={() => setIsMobileMenuOpen(false)}
                      className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-bold ${isActive
                          ? 'bg-amber-50 text-amber-900 border border-amber-300'
                          : 'text-slate-700 hover:bg-slate-100'
                        }`}
                    >
                      <div className="flex items-center gap-3">
                        <Icon className="w-4 h-4 text-blue-600" />
                        <span>{link.name}</span>
                      </div>
                      {link.badge && (
                        <span className={`px-2 py-0.5 text-[10px] rounded-full font-black ${link.badgeColor}`}>
                          {link.badge}
                        </span>
                      )}
                    </Link>
                  );
                })}
              </div>
            </div>

            {/* Hotline & Tài khoản di động */}
            <div className="pt-3 border-t border-slate-200 space-y-2.5">
              <a
                href="tel:0988888999"
                className="flex items-center justify-center gap-2.5 p-3 rounded-2xl bg-amber-50 border border-amber-300 text-amber-900 text-sm font-bold shadow-sm"
              >
                <PhoneCall className="w-4 h-4 text-amber-600" />
                <span>Hotline: 0988.888.999 (Tư Vấn Miễn Phí 24/7)</span>
              </a>

              {customerUser ? (
                <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="w-9 h-9 rounded-full bg-amber-500 text-white font-bold flex items-center justify-center text-xs overflow-hidden shrink-0">
                        {customerUser.avatar ? (
                          <img src={customerUser.avatar} alt={customerUser.name} className="w-full h-full object-cover" />
                        ) : (
                          customerUser.name.charAt(0).toUpperCase()
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-900 leading-none truncate">{customerUser.name}</p>
                        <p className="text-[10px] text-slate-500 mt-0.5 truncate">{customerUser.phone || customerUser.email}</p>
                      </div>
                    </div>
                    {(() => {
                      const pts = Number(customerUser.points) || 0;
                      const tierInfo = getTierByPoints(pts);
                      return (
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold border ${pts >= 1000
                              ? 'bg-amber-100 text-amber-800 border-amber-300'
                              : 'bg-slate-100 text-slate-600 border-slate-300'
                            }`}
                        >
                          {tierInfo.tier}
                        </span>
                      );
                    })()}
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <Link
                      href="/TaiKhoan?tab=orders"
                      onClick={() => setIsMobileMenuOpen(false)}
                      className="col-span-2 flex items-center justify-center gap-1.5 p-2 rounded-xl bg-amber-100/80 border border-amber-300 text-amber-900 text-xs font-bold hover:bg-amber-200 transition-colors"
                    >
                      <ShoppingBag className="w-3.5 h-3.5 text-amber-700" />
                      <span>Xem Lịch Sử Đơn Hàng &amp; Hóa Đơn</span>
                    </Link>

                    <Link
                      href="/TaiKhoan"
                      onClick={() => setIsMobileMenuOpen(false)}
                      className="col-span-2 flex items-center justify-center gap-1.5 p-2 rounded-xl bg-slate-100 border border-slate-200 text-slate-800 text-xs font-bold hover:bg-slate-200 transition-colors"
                    >
                      <User className="w-3.5 h-3.5 text-amber-600" />
                      <span>Hồ Sơ Cá Nhân &amp; Đổi Mật Khẩu</span>
                    </Link>

                    <Link
                      href="/SuaChua/TheoDoi"
                      onClick={() => setIsMobileMenuOpen(false)}
                      className="flex items-center justify-center gap-1.5 p-2 rounded-xl bg-slate-100 border border-slate-200 text-slate-700 text-xs font-bold"
                    >
                      <Wrench className="w-3.5 h-3.5 text-amber-600" />
                      <span>Đơn Sửa iCare</span>
                    </Link>

                    <button
                      onClick={() => {
                        IShopStore.logoutCustomer();
                        setCustomerUser(null);
                        setIsMobileMenuOpen(false);
                        router.push('/');
                      }}
                      className="flex items-center justify-center gap-1.5 p-2 rounded-xl bg-rose-50 border border-rose-200 text-rose-600 text-xs font-bold"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Đăng Xuất</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-2">
                  <Link
                    href="/DangNhap"
                    onClick={() => setIsMobileMenuOpen(false)}
                    className="w-full flex items-center justify-center gap-2 p-3 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 text-white text-xs font-black shadow-md"
                  >
                    <User className="w-4 h-4 text-white" />
                    <span>Đăng Nhập</span>
                  </Link>
                </div>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Smart Search Modal */}
      <SmartSearchModal isOpen={isSearchOpen} onClose={() => setIsSearchOpen(false)} />
    </>
  );
}
