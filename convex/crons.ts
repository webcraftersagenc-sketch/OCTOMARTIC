import { cronJobs } from 'convex/server';
import { internal } from './_generated/api';

const crons = cronJobs();

crons.interval('poll carrier tracking', { minutes: 15 }, internal.tracking.pollDue, {});
crons.interval('retry failed Shopify webhooks', { minutes: 10 }, internal.shopify.webhooks.retryFailed, {});
crons.interval('flag stalled shipments', { hours: 1 }, internal.tracking.flagStalled, {});

export default crons;
