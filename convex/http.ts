import { httpRouter } from 'convex/server';
import { callback as googleCallback } from './googleOAuth';
import { callback } from './shopify/oauth';
import { receive } from './shopify/webhooks';

const http = httpRouter();

http.route({ path: '/shopify/webhooks', method: 'POST', handler: receive });
http.route({ path: '/shopify/callback', method: 'GET', handler: callback });
http.route({ path: '/google/callback', method: 'GET', handler: googleCallback });

export default http;
