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
