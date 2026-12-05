'use client';

import React, { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { MotionConfig } from 'framer-motion';
import Header from '@/ThanhPhan/KhachHang/DauTrang';
import Footer from '@/ThanhPhan/KhachHang/ChanTrang';
import { ChuyenTrangMuot } from '@/ThanhPhan/DungChung/HieuUngChuyenDong';
import { IShopStore } from '@/ThuVien/KhoDuLieu';

export default function CustomerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();

  useEffect(() => {
    IShopStore.hydrateFromDatabase();
  }, [pathname]);

  useEffect(() => {
    const interval = setInterval(() => {
      if (document.visibilityState === 'visible') {
        IShopStore.hydrateFromDatabase();
      }
    }, 10000);
    return () => clearInterval(interval);
  }, []);

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen flex flex-col bg-transparent text-slate-800 selection:bg-amber-400 selection:text-black overflow-x-clip">
        <Header />
        <main className="flex-1 min-w-0 w-full">
          <ChuyenTrangMuot>{children}</ChuyenTrangMuot>
        </main>
        <Footer />
      </div>
    </MotionConfig>
  );
}
