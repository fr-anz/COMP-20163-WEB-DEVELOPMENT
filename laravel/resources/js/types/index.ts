/** Props every page receives from HandleInertiaRequests::share(). */
export type SharedProps = {
    appName: string;
    locale: 'en' | 'fil';
    translations: Record<string, string>;
    cartCount: number;
    flash: { message?: string | null; error?: string | null };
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
    weaver: { slug: string; display_name: string } | null;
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
