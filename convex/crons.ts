import { cronJobs } from 'convex/server';
import { internal } from './_generated/api';

const crons = cronJobs();

crons.interval('poll carrier tracking', { minutes: 15 }, internal.tracking.pollDue, {});
crons.interval('retry failed Shopify webhooks', { minutes: 10 }, internal.shopify.webhooks.retryFailed, {});
crons.interval('flag stalled shipments', { hours: 1 }, internal.tracking.flagStalled, {});
crons.interval('import parcels from carrier accounts', { hours: 2 }, internal.carrierImport.importAll, {});
crons.interval('refresh carrier price lists', { hours: 24 }, internal.carrierFees.refreshAll, {});
crons.interval('sync Google Sheets orders', { minutes: 10 }, internal.sheets.syncAll, {});

export default crons;
