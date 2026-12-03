import { defineConfig } from 'vite';
import laravel from 'laravel-vite-plugin';
import react from '@vitejs/plugin-react';

export default defineConfig({
    plugins: [
        laravel({
            input: ['resources/css/app.css', 'resources/css/habi-v3.css', 'resources/js/app.tsx'],
            refresh: true,
        }),
        react(),
    ],
    server: {
        // In dev the stylesheets come from this server, so their url(/assets/...)
        // fonts and images are requested here; hand them to Laravel's public/.
        proxy: {
            '/assets': 'http://127.0.0.1:8000',
        },
        watch: {
            ignored: ['**/storage/framework/views/**'],
        },
    },
});
