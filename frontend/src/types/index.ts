export type UserRole = 'customer' | 'seller' | 'admin';

export interface UserProfile {
  id: number;
  user_id: number;
  avatar_url?: string | null;
  gender?: 'female' | 'male' | 'other' | null;
  birth_date?: string | null;
  bio?: string | null;
}

export interface SellerStore {
  id: number;
  user_id: number;
  name: string;
  slug: string;
  description?: string | null;
  logo_url?: string | null;
  banner_url?: string | null;
  city: string;
  province?: string | null;
  phone?: string | null;
  verification_status: 'pending' | 'verified' | 'rejected';
  is_active: boolean;
  rating_avg: number;
  total_sales: number;
  products_count?: number;
  user?: User;
}

export interface User {
  id: number;
  name: string;
  email: string;
  phone?: string | null;
  role: UserRole;
  is_active: boolean;
  email_verified_at?: string | null;
  last_login_at?: string | null;
  created_at?: string;
  profile?: UserProfile | null;
  seller_store?: SellerStore | null;
  sellerStore?: SellerStore | null;
  counts?: {
    cart: number;
    wishlist: number;
    unread_notifications: number;
  };
}

export interface Category {
  id: number;
  name: string;
  slug: string;
  description?: string | null;
  icon?: string | null;
  image_url?: string | null;
  sort_order: number;
  is_active: boolean;
  products_count?: number;
}

export interface ProductImage {
  id: number;
  product_id: number;
  image_url: string;
  alt_text?: string | null;
  is_primary: boolean;
  sort_order: number;
}

export interface ProductVariant {
  id: number;
  product_id: number;
  sku?: string | null;
  size?: string | null;
  color?: string | null;
  color_hex?: string | null;
  price_override?: number | null;
  stock: number;
  image_url?: string | null;
  is_active: boolean;
}

export interface Review {
  id: number;
  user_id: number;
  product_id: number;
  order_id: number;
  order_item_id: number;
  rating: number;
  comment?: string | null;
  images?: string[] | null;
  is_verified_purchase: boolean;
  created_at: string;
  user?: {
    id: number;
    name: string;
    profile?: UserProfile | null;
  };
  product?: Product;
}

export interface Product {
  id: number;
  seller_store_id: number;
  category_id: number;
  name: string;
  slug: string;
  sku?: string | null;
  description: string;
  price: number;
  discount_price?: number | null;
  effective_price: number;
  discount_percentage: number;
  primary_image?: string | null;
  stock: number;
  sold_count: number;
  rating_avg: number;
  review_count: number;
  weight_grams: number;
  is_flash_sale: boolean;
  flash_sale_end_at?: string | null;
  is_featured: boolean;
  is_active: boolean;
  created_at?: string;
  images?: ProductImage[];
  variants?: ProductVariant[];
  category?: Category;
  seller_store?: SellerStore;
  sellerStore?: SellerStore;
  reviews?: Review[];
}

export interface Voucher {
  id: number;
  code: string;
  name: string;
  description?: string | null;
  discount_type: 'percentage' | 'fixed';
  discount_value: number;
  min_purchase: number;
  max_discount?: number | null;
  usage_limit?: number | null;
  used_count: number;
  per_user_limit: number;
  starts_at?: string | null;
  expires_at?: string | null;
  is_active: boolean;
}

export interface CartItem {
  id: number;
  product_id: number;
  product_variant_id?: number | null;
  product_name: string;
  product_slug: string;
  product_image?: string | null;
  store: {
    id: number;
    name: string;
    slug: string;
    city: string;
  };
  variant_label?: string | null;
  unit_price: number;
  original_price: number;
  quantity: number;
  available_stock: number;
  is_selected: boolean;
  line_total: number;
}

export interface CartResponse {
  cart_id: number;
  items: CartItem[];
  summary: {
    total_items: number;
    selected_items: number;
    selected_subtotal: number;
    estimated_total: number;
  };
}

export interface Address {
  id: number;
  user_id: number;
  label: string;
  recipient_name: string;
  phone: string;
  province: string;
  city: string;
  district?: string | null;
  postal_code: string;
  full_address: string;
  is_default: boolean;
}

export interface CourierOption {
  code: string;
  name: string;
  base_cost: number;
  per_kg: number;
  eta: string;
}

export interface Shipment {
  id: number;
  order_id: number;
  courier_code: string;
  courier_service: string;
  tracking_number?: string | null;
  shipping_cost: number;
  status: 'pending' | 'packed' | 'shipped' | 'in_transit' | 'delivered';
  shipped_at?: string | null;
  delivered_at?: string | null;
  tracking_history?: Array<{
    status: string;
    title: string;
    description: string;
    timestamp: string;
  }>;
}

export type PaymentStatus = 'PENDING' | 'PAID' | 'FAILED' | 'EXPIRED' | 'REFUNDED';

export interface Payment {
  id: number;
  order_id?: number | null;
  checkout_group: string;
  user_id: number;
  transaction_id: string;
  gateway_provider: string;
  is_sandbox: boolean;
  payment_method: string;
  amount: number;
  status: PaymentStatus;
  qris_payload: string;
  qris_image_url?: string | null;
  gateway_reference?: string | null;
  expires_at: string;
  paid_at?: string | null;
  failed_at?: string | null;
  raw_response?: Record<string, unknown> | null;
  created_at: string;
  user?: User;
  order?: Order;
}

export interface OrderItem {
  id: number;
  order_id: number;
  product_id: number;
  product_variant_id?: number | null;
  product_name: string;
  product_image?: string | null;
  variant_name?: string | null;
  unit_price: number;
  discount_price?: number | null;
  final_unit_price: number;
  quantity: number;
  subtotal: number;
  review?: Review | null;
  product?: Product;
  order?: Order;
}

export interface Order {
  id: number;
  order_number: string;
  checkout_group: string;
  user_id: number;
  seller_store_id: number;
  voucher_id?: number | null;
  recipient_name: string;
  recipient_phone: string;
  shipping_address: string;
  shipping_city: string;
  shipping_postal_code: string;
  courier_code: string;
  courier_service: string;
  shipping_cost: number;
  subtotal: number;
  discount_amount: number;
  total_amount: number;
  status:
    | 'pending_payment'
    | 'paid'
    | 'processing'
    | 'shipped'
    | 'delivered'
    | 'completed'
    | 'cancelled'
    | 'expired'
    | 'refunded';
  notes?: string | null;
  paid_at?: string | null;
  completed_at?: string | null;
  cancelled_at?: string | null;
  created_at: string;
  items?: OrderItem[];
  seller_store?: SellerStore;
  sellerStore?: SellerStore;
  shipment?: Shipment;
  payment?: Payment;
  user?: User;
}

export interface WishlistItem {
  id: number;
  user_id: number;
  product_id: number;
  product: Product;
  created_at: string;
}

export interface AppNotification {
  id: number;
  user_id: number;
  type: string;
  title: string;
  message: string;
  data?: Record<string, unknown> | null;
  read_at?: string | null;
  created_at: string;
}

export interface PaginatedResponse<T> {
  current_page: number;
  data: T[];
  last_page: number;
  per_page: number;
  total: number;
}
