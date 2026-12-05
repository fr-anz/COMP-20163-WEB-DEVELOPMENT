/** Props every page receives from HandleInertiaRequests::share(). */
export type SharedProps = {
    appName: string;
    locale: 'en' | 'fil';
    translations: Record<string, string>;
    cart: Cart | null;
    /** The shop chatbot is offered (R45). */
    chatEnabled?: boolean;
    toast: { id: string; text: string; error: boolean } | null;
    errors: Record<string, string>;
};

/** SEO for one page; app.blade.php prints it into the server HTML (R26). */
export type Meta = {
    title: string;
    description?: string;
    noindex?: boolean;
    ogType?: 'website' | 'article' | 'product' | 'profile';
    image?: string;
};

/** A catalog row from ProductService::list(). */
export type ProductSummary = {
    id: number;
    slug: string;
    name: string;
    category: string;
    category_label: string;
    description: string;
    materials: string;
    place_of_make: string;
    price_centavos: number;
    stock: number;
    low_stock_threshold: number;
    dimensions: { width: number; height: number; depth: number };
    fiber: string;
    fiber_label: string;
    community: string;
    region: string;
    technique: string;
    image_path: string;
};

/** ProductService::getBySlug(). */
export type ProductDetail = ProductSummary & {
    story: string;
    has_3d: boolean;
    weaver: { id: number; slug: string; display_name: string; photo_path: string | null } | null;
    images: { path: string }[];
};

export type Weaver = {
    id: number;
    slug: string;
    display_name: string;
    community: string;
    region: string;
    fibers: string;
    techniques: string;
    story: string;
    photo_path: string | null;
};

export type Article = {
    slug: string;
    title: string;
    excerpt: string;
    body?: string;
    sources?: string;
    cover_path: string | null;
    published_on: string | null;
    published_label: string | null;
};

export type CartLine = {
    product_id: number;
    slug: string;
    name: string;
    image_path: string;
    materials: string;
    price_centavos: number;
    stock: number;
    quantity: number;
    line_total_centavos: number;
};

/** CartService::cart(): the authoritative bag. */
export type Cart = {
    lines: CartLine[];
    count: number;
    subtotal_centavos: number;
    notices: string[];
};

export type OrderItem = { name_snapshot: string; qty: number };
export type OrderEvent = { field: 'status' | 'payment_status'; old_value: string | null; new_value: string; created_at: string; time_label?: string; time_iso?: string };

export type Order = {
    order_number: string;
    status: string;
    payment_method: string;
    payment_status: string;
    payment_brand: string | null;
    payment_last4: string | null;
    customer_name: string;
    shipping_address1: string;
    shipping_address2: string;
    shipping_city: string;
    shipping_postal_code: string;
    shipping_region: string;
    total_centavos: number;
    rejection_reason?: string | null;
    items: OrderItem[];
    events?: OrderEvent[];
};
