'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Search, X, Smartphone, Wrench, Headphones, ArrowRight } from 'lucide-react';
import Link from 'next/link';
import { IShopStore } from '@/ThuVien/KhoDuLieu';
import { formatVND } from '@/ThuVien/ThanhToanVietQR';
import { MOTION_EASE } from '@/ThanhPhan/DungChung/HieuUngChuyenDong';

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

export default function SmartSearchModal({ isOpen, onClose }: Props) {
  const [query, setQuery] = useState('');
  const [phones, setPhones] = useState(IShopStore.getPhones());
  const [accessories, setAccessories] = useState(IShopStore.getAccessories());
  const [repairCatalog, setRepairCatalog] = useState(IShopStore.getRepairServiceCatalog());

  useEffect(() => {
    setPhones(IShopStore.getPhones());
    setAccessories(IShopStore.getAccessories());
    setRepairCatalog(IShopStore.getRepairServiceCatalog());
  }, [isOpen]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const searchResults = useMemo(() => {
    if (!query.trim()) return { phones: [], accessories: [], repairs: [] };
    const q = query.toLowerCase().trim();

    const matchedPhones = phones.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q) ||
        (p.specs?.chip || '').toLowerCase().includes(q)
    );

    const matchedAccessories = accessories.filter(
      (a) =>
        a.name.toLowerCase().includes(q) ||
        a.brand.toLowerCase().includes(q) ||
        a.categoryName.toLowerCase().includes(q)
    );

    // Real repair services from MySQL catalog
    const matchedRepairs = repairCatalog
      .filter(
        (r) =>
          r.isActive !== false &&
          (r.name.toLowerCase().includes(q) ||
            (r.deviceModels || '').toLowerCase().includes(q) ||
            (r.deviceBrand || '').toLowerCase().includes(q))
      )
      .map((r) => ({
        name: r.name,
        model: r.deviceModels || r.deviceBrand || 'Tất cả dòng máy',
        price: r.price > 0 ? formatVND(r.price) : 'Miễn phí',
        url: '/SuaChua',
      }));

    return {
      phones: matchedPhones,
      accessories: matchedAccessories,
      repairs: matchedRepairs,
    };
  }, [query, phones, accessories, repairCatalog]);

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2, ease: MOTION_EASE }}
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
          className="fixed inset-0 z-50 flex items-start justify-center pt-16 sm:pt-24 px-4 bg-slate-900/55 backdrop-blur-md"
        >
          <motion.div
            initial={{ opacity: 0, y: -16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -12, scale: 0.96 }}
            transition={{ duration: 0.24, ease: MOTION_EASE }}
            className="relative w-full max-w-2xl bg-white/95 backdrop-blur-2xl border border-slate-200 rounded-3xl shadow-2xl overflow-hidden text-slate-800"
          >
        {/* Search input header */}
        <div className="flex items-center px-4 py-3.5 border-b border-slate-200 gap-3">
          <Search className="w-5 h-5 text-amber-600 shrink-0" />
          <input
            type="text"
            autoComplete="off"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder=""
            className="w-full bg-transparent text-slate-900 placeholder-slate-400 focus:outline-none text-base sm:text-lg font-medium"
            autoFocus
          />
          {query && (
            <button
              onClick={() => setQuery('')}
              className="text-slate-500 hover:text-slate-800 text-xs px-2.5 py-1 bg-slate-100 hover:bg-slate-200 rounded-lg font-medium transition-colors"
            >
              Xóa
            </button>
          )}
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-xl hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Results Body */}
        <div className="max-h-[70vh] overflow-y-auto p-4 space-y-4">
          {!query.trim() ? (
            <div className="py-4 text-center text-xs text-slate-400">
              Nhập từ khóa để tìm kiếm
            </div>
          ) : (
            <>
              {/* Phones results */}
              {searchResults.phones.length > 0 && (
                <div>
                  <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-amber-700 font-bold mb-2">
                    <Smartphone className="w-4 h-4" />
                    <span>Điện Thoại Mới 100% ({searchResults.phones.length})</span>
                  </div>
                  <div className="space-y-2">
                    {searchResults.phones.map((phone) => (
                      <Link
                        key={phone.id}
                        href={`/DienThoai/${phone.slug}`}
                        onClick={onClose}
                        className="flex items-center justify-between p-2.5 rounded-2xl bg-slate-50 hover:bg-slate-100 transition-all border border-slate-200 hover:border-slate-300 group shadow-sm"
                      >
                        <div className="flex items-center gap-3">
                          <div className="w-12 h-12 rounded-xl bg-white p-1 border border-slate-200 flex items-center justify-center overflow-hidden shrink-0">
                            {phone.colors?.[0]?.imageUrl ? (
                              <img
                                src={phone.colors[0].imageUrl}
                                alt={phone.name}
                                className="w-full h-full object-cover rounded-lg"
                              />
                            ) : (
                              <Smartphone className="w-6 h-6 text-slate-400" />
                            )}
                          </div>
                          <div>
                            <h4 className="text-sm font-bold text-slate-900 group-hover:text-amber-600 transition-colors">
                              {phone.name}
                            </h4>
                            <p className="text-xs text-slate-500">{phone.specs?.chip || 'Flagship Chip'} • {(phone.specs?.screen || 'OLED 120Hz').split(',')[0]}</p>
                          </div>
                        </div>
                        <div className="text-right">
                          <span className="text-sm font-black text-amber-600 block">
                            {formatVND(phone.capacities?.[0]?.price || 0)}
                          </span>
                          <span className="text-[10px] text-amber-700 font-bold block">
                            +{Math.floor((phone.capacities?.[0]?.price || 0) / 10000).toLocaleString('vi-VN')} pts
                          </span>
                          <span className="flex items-center text-xs text-slate-500 group-hover:text-amber-600 justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity font-medium">
                            Xem máy <ArrowRight className="w-3 h-3" />
                          </span>
                        </div>
                      </Link>
                    ))}
                  </div>
                </div>
              )}

              {/* Accessories results */}
              {searchResults.accessories.length > 0 && (
                <div>
                  <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-emerald-700 font-bold mb-2">
                    <Headphones className="w-4 h-4" />
                    <span>Phụ Kiện Chính Hãng ({searchResults.accessories.length})</span>
                  </div>
                  <div className="space-y-2">
                    {searchResults.accessories.map((acc) => (
                      <Link
                        key={acc.id}
                        href={`/PhuKien/${acc.slug}`}
                        onClick={onClose}
                        className="flex items-center justify-between p-2.5 rounded-2xl bg-slate-50 hover:bg-slate-100 transition-all border border-slate-200 hover:border-slate-300 group shadow-sm"
                      >
                        <div className="flex items-center gap-3">
                          <div className="w-12 h-12 rounded-xl bg-white p-1 border border-slate-200 flex items-center justify-center overflow-hidden shrink-0">
                            {acc.imageUrl ? (
                              <img
                                src={acc.imageUrl}
                                alt={acc.name}
                                className="w-full h-full object-cover rounded-lg"
                              />
                            ) : (
                              <Headphones className="w-6 h-6 text-slate-400" />
                            )}
                          </div>
                          <div>
                            <h4 className="text-sm font-bold text-slate-900 group-hover:text-emerald-700 transition-colors">
                              {acc.name}
                            </h4>
                            <p className="text-xs text-slate-500">{acc.brand} • {acc.categoryName}</p>
                          </div>
                        </div>
                        <div className="text-right">
                          <span className="text-sm font-black text-emerald-600 block">
                            {formatVND(acc.sellingPrice)}
                          </span>
                          <span className="text-[10px] text-emerald-700 font-bold block">
                            +{Math.floor(acc.sellingPrice / 10000).toLocaleString('vi-VN')} pts
                          </span>
                        </div>
                      </Link>
                    ))}
                  </div>
                </div>
              )}

              {/* Repairs results */}
              {searchResults.repairs.length > 0 && (
                <div>
                  <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-amber-700 font-bold mb-2">
                    <Wrench className="w-4 h-4" />
                    <span>Dịch Vụ Sửa Chữa Chuyên Nghiệp</span>
                  </div>
                  <div className="space-y-2">
                    {searchResults.repairs.map((rep, idx) => (
                      <Link
                        key={idx}
                        href={rep.url}
                        onClick={onClose}
                        className="flex items-center justify-between p-2.5 rounded-2xl bg-slate-50 hover:bg-slate-100 transition-all border border-slate-200 hover:border-slate-300 group shadow-sm"
                      >
                        <div>
                          <h4 className="text-sm font-bold text-slate-900 group-hover:text-amber-600 transition-colors">
                            {rep.name}
                          </h4>
                          <p className="text-xs text-slate-500">Áp dụng: {rep.model}</p>
                        </div>
                        <div className="text-right">
                          <span className="text-xs px-2.5 py-1 rounded-full bg-amber-50 text-amber-700 font-bold border border-amber-200">
                            {rep.price}
                          </span>
                        </div>
                      </Link>
                    ))}
                  </div>
                </div>
              )}

              {searchResults.phones.length === 0 &&
                searchResults.accessories.length === 0 &&
                searchResults.repairs.length === 0 && (
                  <div className="text-center py-10 text-slate-400">
                    <Search className="w-10 h-10 mx-auto text-slate-300 mb-2" />
                    <p className="font-semibold text-slate-600">Không tìm thấy kết quả nào phù hợp với &quot;{query}&quot;</p>
                    <p className="text-xs text-slate-400 mt-1">
                      Hãy thử tìm theo tên máy, hãng (Apple, Samsung), hoặc dịch vụ (thay pin, ép kính).
                    </p>
                  </div>
                )}
            </>
          )}
        </div>

        {/* Footer shortcuts */}
        <div className="p-3 bg-slate-50 border-t border-slate-200 flex items-center justify-end text-xs text-slate-500">
          <span className="hidden sm:inline">Nhấn ESC để đóng</span>
        </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
