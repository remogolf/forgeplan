import { loadInvenTreeConnectionConfig } from './src/lib/server/inventree-config';

try {
    const config = loadInvenTreeConnectionConfig();
    console.log('Config loaded successfully for:', config.baseUrl);
} catch (e) {
    console.error('Config failed to load:', e.message);
}
