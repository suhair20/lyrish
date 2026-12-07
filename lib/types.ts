export type ProductImage = {
  url: string;
  public_id?: string;
  /** Which side of the piece the photo shows, set in the admin (the main photo is the front). */
  view?: "back" | "left" | "right" | null;
};

export type Category = {
  _id: string;
  name: string;
  description?: string;
  is_list?: boolean;
};

export type Product = {
  _id: string;
  name: string;
  price: number;
  /** Original price; a discount is shown only when this is above `price`. */
  mrp?: number;
  /** Only present once a review system supplies real ratings. */
  rating?: number;
  numReviews?: number;
  stock: number;
  description?: string;
  sku?: string;
  images?: ProductImage[];
  category?: Category | string;
  /** Optional size options, e.g. ["S", "M", "L"]. */
  sizes?: string[];
  /** Optional colour options; `hex` drives the swatch. */
  colors?: ProductColor[];
};

/** One pinned piece in a lookbook look; x and y are % of the photo's width and height. */
export type LookPiece = {
  product: Product;
  x: number;
  y: number;
};

export type Look = {
  _id: string;
  title: string;
  image: { url: string; width: number; height: number };
  /** True when the photo is a cut-out on a transparent background. */
  cutout?: boolean;
  pieces: LookPiece[];
};

export type ProductColor = {
  name: string;
  hex: string;
};

export type User = {
  _id: string;
  email: string;
  firstName?: string;
  lastName?: string;
  phone?: string;
  isVerified?: boolean;
};

export type Address = {
  _id: string;
  fullName: string;
  phone: string;
  addressLine: string;
  city: string;
  state?: string;
  district?: string;
  pincode: string;
  landmark?: string;
  type?: string;
};

export type CartProduct = {
  _id: string;
  productId: Product;
  quantity: number;
  price: number;
  totalPrice?: number;
};

export type Cart = {
  _id?: string;
  products: CartProduct[];
};

export type Order = {
  _id: string;
  products: CartProduct[];
  subtotal: number;
  orderStatus: string;
  payment?: string;
  createdAt: string;
  updatedAt: string;
  delivery_address: Address;
};
