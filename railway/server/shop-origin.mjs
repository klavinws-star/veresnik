// Netlify sets this at build time. Keep Telegram's original host for existing links.
import {storefront} from './shop-domain.mjs';

export function isShopOrigin(req, site) {
  const origin = req.headers.get('origin');
  if (origin === site) return true;
  return !!storefront && origin === storefront && new URL(req.url).origin === storefront;
}
