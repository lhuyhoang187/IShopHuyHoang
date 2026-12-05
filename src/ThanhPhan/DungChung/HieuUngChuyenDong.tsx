'use client';

import React, { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import {
  AnimatePresence,
  MotionConfig,
  motion,
  useReducedMotion,
} from 'framer-motion';
import { ShoppingBag } from 'lucide-react';

/**
 * Đường cong chuyển động cao cấp chuẩn Apple / Material Emphasized
 * Mượt, có độ êm tự nhiên ở cuối và không gây giật mắt.
 */
export const MOTION_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

export const SPRING_SNAPPY = {
  type: 'spring' as const,
  stiffness: 430,
  damping: 32,
  mass: 0.8,
};

export const SPRING_BOUNCY = {
  type: 'spring' as const,
  stiffness: 500,
  damping: 22,
};

/**
 * 1. Chuyển trang mượt mà (Page Transitions):
 * Fade-in kết hợp trượt nhẹ lên trên (chỉ dùng transform + opacity)
 * đồng thời bọc MotionConfig để tự động tôn trọng prefers-reduced-motion.
 */
export function ChuyenTrangMuot({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const pathname = usePathname();

  return (
    <MotionConfig reducedMotion="user">
      <motion.div
        key={pathname}
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.34, ease: MOTION_EASE }}
        className={className}
      >
        {children}
      </motion.div>
    </MotionConfig>
  );
}

/**
 * 2. Hiệu ứng xuất hiện khi cuộn trang (Scroll Reveal):
 * Dùng amount: 'some' để các section cao trên màn hình mobile luôn hiện ổn định.
 */
interface HienKhiCuonProps {
  children: React.ReactNode;
  className?: string;
  delay?: number;
  duration?: number;
  direction?: 'up' | 'down' | 'left' | 'right' | 'scale' | 'none';
  distance?: number;
}

export function HienKhiCuon({
  children,
  className = '',
  delay = 0,
  duration = 0.55,
  direction = 'up',
  distance = 22,
}: HienKhiCuonProps) {
  const getInitial = () => {
    switch (direction) {
      case 'up':
        return { opacity: 0, y: distance };
      case 'down':
        return { opacity: 0, y: -distance };
      case 'left':
        return { opacity: 0, x: -Math.min(distance, 26) };
      case 'right':
        return { opacity: 0, x: Math.min(distance, 26) };
      case 'scale':
        return { opacity: 0, scale: 0.96, y: 14 };
      case 'none':
        return { opacity: 0 };
    }
  };

  return (
    <motion.div
      initial={getInitial()}
      whileInView={{ opacity: 1, x: 0, y: 0, scale: 1 }}
      viewport={{ once: true, amount: 'some' }}
      transition={{ duration, delay, ease: MOTION_EASE }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/**
 * 3. Thanh chỉ báo trượt (Sliding Active Indicator):
 * Dùng layoutId của Framer Motion cho tab hãng, dung lượng, màu sắc và thanh điều hướng.
 */
export function ThanhChiBaoTruot({
  layoutId,
  className = '',
}: {
  layoutId: string;
  className?: string;
}) {
  return (
    <motion.span
      layoutId={layoutId}
      transition={SPRING_SNAPPY}
      className={`pointer-events-none absolute inset-0 ${className}`}
      aria-hidden="true"
    />
  );
}

/**
 * 4. Thẻ mục xuất hiện tuần tự (Staggered Card / Filter Item):
 * Dùng cho lưới điện thoại, phụ kiện và banner khuyến mãi.
 */
interface MucHienTuanTuProps {
  children: React.ReactNode;
  index?: number;
  className?: string;
  layout?: boolean | 'position';
}

export function MucHienTuanTu({
  children,
  index = 0,
  className = '',
  layout = 'position',
}: MucHienTuanTuProps) {
  const cappedDelay = Math.min(index * 0.045, 0.28);

  return (
    <motion.div
      layout={layout}
      initial={{ opacity: 0, y: 18, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, scale: 0.96, transition: { duration: 0.18 } }}
      transition={{
        duration: 0.38,
        delay: cappedDelay,
        ease: MOTION_EASE,
        layout: { duration: 0.3, ease: MOTION_EASE },
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/**
 * 5. Hệ thống sự kiện hiệu ứng bay vào giỏ hàng & nảy biểu tượng Giỏ Hàng
 */
export interface CartFlyEventDetail {
  x: number;
  y: number;
  imageUrl?: string;
}

export function kichHoatHieuUngThemGio(
  source?: React.MouseEvent | { clientX: number; clientY: number } | null,
  imageUrl?: string
) {
  if (typeof window === 'undefined') return;

  let x = window.innerWidth * 0.5;
  let y = window.innerHeight * 0.5;

  if (source && typeof source.clientX === 'number' && typeof source.clientY === 'number') {
    if (source.clientX > 0 || source.clientY > 0) {
      x = source.clientX;
      y = source.clientY;
    } else if ('currentTarget' in source && source.currentTarget instanceof HTMLElement) {
      const rect = source.currentTarget.getBoundingClientRect();
      x = rect.left + rect.width / 2;
      y = rect.top + rect.height / 2;
    }
  }

  window.dispatchEvent(
    new CustomEvent<CartFlyEventDetail>('ishop_cart_added', {
      detail: { x, y, imageUrl },
    })
  );
}

interface FlyingParcel {
  id: number;
  startX: number;
  startY: number;
  targetX: number;
  targetY: number;
  imageUrl?: string;
}

export function LopHieuUngBayVaoGio() {
  const [parcels, setParcels] = useState<FlyingParcel[]>([]);
  const shouldReduceMotion = useReducedMotion();

  useEffect(() => {
    const handleCartAdded = (event: Event) => {
      if (shouldReduceMotion) return;

      const customEvent = event as CustomEvent<CartFlyEventDetail>;
      const detail = customEvent.detail;
      if (!detail) return;

      const targetEl = document.querySelector<HTMLElement>('[data-cart-target="true"]');
      if (!targetEl) return;

      const targetRect = targetEl.getBoundingClientRect();
      if (targetRect.width === 0 && targetRect.height === 0) return;

      const id = Date.now() + Math.floor(Math.random() * 1000);
      const parcel: FlyingParcel = {
        id,
        startX: detail.x - 22,
        startY: detail.y - 22,
        targetX: targetRect.left + targetRect.width / 2 - 22,
        targetY: targetRect.top + targetRect.height / 2 - 22,
        imageUrl: detail.imageUrl,
      };

      setParcels((prev) => [...prev.slice(-3), parcel]);

      window.setTimeout(() => {
        setParcels((prev) => prev.filter((item) => item.id !== id));
      }, 750);
    };

    window.addEventListener('ishop_cart_added', handleCartAdded);
    return () => window.removeEventListener('ishop_cart_added', handleCartAdded);
  }, [shouldReduceMotion]);

  return (
    <div
      className="fixed inset-0 pointer-events-none z-[140] overflow-hidden"
      aria-hidden="true"
    >
      <AnimatePresence>
        {parcels.map((parcel) => {
          const midX = (parcel.startX + parcel.targetX) / 2;
          const arcPeakY = Math.min(parcel.startY, parcel.targetY) - 68;

          return (
            <motion.div
              key={parcel.id}
              initial={{
                x: parcel.startX,
                y: parcel.startY,
                scale: 1,
                opacity: 0.96,
              }}
              animate={{
                x: [parcel.startX, midX, parcel.targetX],
                y: [parcel.startY, arcPeakY, parcel.targetY],
                scale: [1, 0.82, 0.28],
                opacity: [0.96, 1, 0.15],
              }}
              exit={{ opacity: 0, scale: 0.15 }}
              transition={{
                duration: 0.56,
                ease: MOTION_EASE,
              }}
              className="fixed top-0 left-0 w-11 h-11 rounded-full bg-white border-2 border-amber-400 shadow-[0_8px_24px_rgba(245,158,11,0.45)] flex items-center justify-center overflow-hidden p-1"
            >
              {parcel.imageUrl ? (
                <img
                  src={parcel.imageUrl}
                  alt=""
                  className="w-full h-full object-contain"
                />
              ) : (
                <ShoppingBag className="w-5 h-5 text-amber-600" />
              )}
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
