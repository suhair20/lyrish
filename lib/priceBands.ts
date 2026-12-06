/** Price ranges shoppers browse by. Shared by the home page and /shop (?price=<id>). */
export const PRICE_BANDS = [
  { id: "under-1k", label: "Under ₹1,000", short: "Under ₹1K", hint: "Easy everyday", min: 0, max: 999 },
  { id: "1k-2k", label: "₹1,000 – ₹1,999", short: "₹1K – ₹2K", hint: "Best value", min: 1000, max: 1999 },
  { id: "2k-5k", label: "₹2,000 – ₹4,999", short: "₹2K – ₹5K", hint: "Occasion ready", min: 2000, max: 4999 },
  { id: "5k-plus", label: "₹5,000 & above", short: "₹5K +", hint: "Statement pieces", min: 5000, max: Infinity },
] as const;

export type PriceBand = (typeof PRICE_BANDS)[number];
export type PriceBandKey = PriceBand["id"];

export const inBand = (price: number, band: { min: number; max: number }) =>
  price >= band.min && price <= band.max;
