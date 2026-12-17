/**
 * Suggested Premios (real-life coupons). Created inactive; the parent turns on the ones they want.
 * Prices and weekly limit from docs/GAME_DESIGN.md §11.
 */
import type { Catalogs } from './schema';

export const COUPON_WEEKLY_LIMIT = 2;

export const COUPONS: Catalogs['coupons'] = [
  { title: '30 minutos de videojuego', icon: 'play', price: 200, weeklyLimit: COUPON_WEEKLY_LIMIT },
  { title: 'Elegir la película', icon: 'tv', price: 150, weeklyLimit: COUPON_WEEKLY_LIMIT },
  { title: 'Postre especial', icon: 'gift', price: 120, weeklyLimit: COUPON_WEEKLY_LIMIT },
  { title: 'Dormir 30 minutos más tarde', icon: 'moon', price: 180, weeklyLimit: COUPON_WEEKLY_LIMIT },
  { title: 'Salida al parque', icon: 'tree', price: 250, weeklyLimit: COUPON_WEEKLY_LIMIT },
  { title: 'Elegir la cena', icon: 'plate', price: 200, weeklyLimit: COUPON_WEEKLY_LIMIT },
];
