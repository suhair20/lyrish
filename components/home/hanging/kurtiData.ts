export type KurtiVariant =
  | "ivory"
  | "beige"
  | "rose"
  | "maroon"
  | "chocolate"
  | "sage"
  | "black"
  | "champagne";

export type NeckStyle =
  | "round"
  | "v"
  | "boat"
  | "keyhole"
  | "mandarin"
  | "square"
  | "high"
  | "scallop";

export type SleeveStyle = "threeQuarter" | "full" | "bell";
export type HemStyle = "aline" | "straight";
export type EmbroideryStyle =
  | "yokeGold"
  | "chikankari"
  | "floralHem"
  | "frontPanel"
  | "geometric"
  | "leaves"
  | "gota"
  | "pearls";

export type HangingPiece = {
  id: string;
  name: string;
  href: string;
  variant: KurtiVariant;
  drop: number;
  hideOnTablet?: boolean;
};

export type KurtiPalette = {
  base: string;
  mid: string;
  dark: string;
  deep: string;
  sheen: string;
  stitch: string;
  lining: string;
};

export const KURTI_PALETTES: Record<KurtiVariant, KurtiPalette> = {
  ivory: {
    base: "#F3EBDD",
    mid: "#E5D6C2",
    dark: "#CDB89C",
    deep: "#A89074",
    sheen: "#FFF8EE",
    stitch: "#C6A15B",
    lining: "#D8C8B2",
  },
  beige: {
    base: "#DDC4A4",
    mid: "#C9A882",
    dark: "#B08A62",
    deep: "#8C6A48",
    sheen: "#F0E0C8",
    stitch: "#E8D9C4",
    lining: "#C4A888",
  },
  rose: {
    base: "#C98B92",
    mid: "#B56F78",
    dark: "#9A5560",
    deep: "#7A3E48",
    sheen: "#E0B4B8",
    stitch: "#E8C9A0",
    lining: "#B07A82",
  },
  maroon: {
    base: "#6E2E3C",
    mid: "#542230",
    dark: "#3E1822",
    deep: "#2A1018",
    sheen: "#8A4452",
    stitch: "#D4AF6A",
    lining: "#4A1C28",
  },
  chocolate: {
    base: "#5E3C2C",
    mid: "#4A2E22",
    dark: "#362018",
    deep: "#241410",
    sheen: "#7A5644",
    stitch: "#C4A078",
    lining: "#4A3228",
  },
  sage: {
    base: "#6F877A",
    mid: "#5A7166",
    dark: "#465850",
    deep: "#34423C",
    sheen: "#8AA396",
    stitch: "#D8C4A0",
    lining: "#5C7468",
  },
  black: {
    base: "#1C1816",
    mid: "#141210",
    dark: "#0C0A0A",
    deep: "#050404",
    sheen: "#2E2A28",
    stitch: "#C6A15B",
    lining: "#181412",
  },
  champagne: {
    base: "#D6BA92",
    mid: "#C4A078",
    dark: "#A88258",
    deep: "#8A6640",
    sheen: "#E8D4B0",
    stitch: "#F2E6D0",
    lining: "#C8AA82",
  },
};

export const KURTI_CUT: Record<
  KurtiVariant,
  { neck: NeckStyle; sleeve: SleeveStyle; hem: HemStyle; embroidery: EmbroideryStyle }
> = {
  ivory: { neck: "round", sleeve: "threeQuarter", hem: "aline", embroidery: "yokeGold" },
  beige: { neck: "v", sleeve: "full", hem: "straight", embroidery: "chikankari" },
  rose: { neck: "boat", sleeve: "bell", hem: "aline", embroidery: "floralHem" },
  maroon: { neck: "keyhole", sleeve: "threeQuarter", hem: "straight", embroidery: "frontPanel" },
  chocolate: { neck: "mandarin", sleeve: "threeQuarter", hem: "aline", embroidery: "geometric" },
  sage: { neck: "square", sleeve: "threeQuarter", hem: "aline", embroidery: "leaves" },
  black: { neck: "high", sleeve: "full", hem: "straight", embroidery: "gota" },
  champagne: { neck: "scallop", sleeve: "bell", hem: "aline", embroidery: "pearls" },
};

export const DEFAULT_HANGING_PIECES: HangingPiece[] = [
  { id: "ivory", name: "Ivory Zari Kurti", href: "/shop", variant: "ivory", drop: 6 },
  { id: "beige", name: "Beige Chikankari Kurti", href: "/shop", variant: "beige", drop: 18 },
  { id: "rose", name: "Dusty Rose Flare Kurti", href: "/shop", variant: "rose", drop: 2 },
  { id: "maroon", name: "Maroon Panel Kurti", href: "/shop", variant: "maroon", drop: 14 },
  { id: "chocolate", name: "Cocoa Blockprint Kurti", href: "/shop", variant: "chocolate", drop: 8 },
  {
    id: "sage",
    name: "Sage Leaf Kurti",
    href: "/shop",
    variant: "sage",
    drop: 20,
    hideOnTablet: true,
  },
  {
    id: "black",
    name: "Noir Gota Kurti",
    href: "/shop",
    variant: "black",
    drop: 4,
    hideOnTablet: true,
  },
  {
    id: "champagne",
    name: "Champagne Scallop Kurti",
    href: "/shop",
    variant: "champagne",
    drop: 12,
    hideOnTablet: true,
  },
];
