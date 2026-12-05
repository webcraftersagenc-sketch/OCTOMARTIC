import { useEffect, useState } from 'react';
import { MessageCircle, Phone, Printer, RefreshCw, Send } from 'lucide-react';
import { useAction, useMutation, useQuery } from 'convex/react';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router';
import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';
import { CALL_OUTCOMES, type CallOutcome, type DeliveryType } from '@shared/statuses';
import { ErrorText } from '@/components/data/ErrorText';
import { PageLoader } from '@/components/data/PageLoader';
import { ConfirmationBadge, ShippingBadge } from '@/components/data/StatusBadge';
import { WilayaSelect } from '@/components/data/WilayaSelect';
import { Button } from '@/components/ui/button';
import { buttonVariants } from '@/components/ui/button-variants';
import { Field, Input, Select } from '@/components/ui/input';
import { Sheet } from '@/components/ui/sheet';
import { useMe } from '@/hooks/useMe';
import { useNow } from '@/hooks/useNow';
import { errorCode } from '@/lib/errors';
import { CARRIER_CATALOG, carrierInfo } from '@shared/carriers/catalog';
import { canUpload } from '@shared/carriers/upload';
import { carrierName, errorLabel, formatDateTime, formatDzd, toLocalInput, wilayaLabel } from '@/lib/format';
import { cn } from '@/lib/utils';

const OUTCOME_STYLE: Record<CallOutcome, string> = {
  confirmed: 'bg-emerald-600 text-white',
  cancelled: 'bg-rose-600 text-white',
  no_answer: 'bg-orange-500 text-white',
  busy: 'bg-amber-500 text-white',
  postponed: 'bg-violet-600 text-white',
  wrong_number: 'bg-slate-600 text-white',
};

export function OrderPanel({ orderId, onClose }: { orderId: Id<'orders'> | null; onClose: () => void }) {
  const { t } = useTranslation();
  const data = useQuery(api.orders.queries.get, orderId ? { orderId } : 'skip');
  return (
    <Sheet open={orderId !== null} onClose={onClose} wide title={data ? t('call.title', { name: data.order.externalName }) : '…'}>
      {data === undefined ? <PageLoader /> : <PanelBody data={data} />}
    </Sheet>
  );
}

type OrderDetail = NonNullable<ReturnType<typeof useQuery<typeof api.orders.queries.get>>>;

function PanelBody({ data }: { data: OrderDetail }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const me = useMe();
  const { order, calls, events, shipment, customer, lock, duplicateOf } = data;
  const [, setParams] = useSearchParams();
  const setBlocked = useMutation(api.orders.mutations.setCustomerBlocked);
  const isManager = me?.role === 'owner' || me?.role === 'manager';
  const now = useNow(15_000);
  const lockedByName = lock && lock.until > now && lock.userId !== me?.user._id ? lock.name : null;
  const claim = useMutation(api.orders.mutations.claim);
  const release = useMutation(api.orders.mutations.release);
  const closed = order.confirmationStatus === 'confirmed' || order.confirmationStatus === 'cancelled';

  // Claim the order while the panel is open so no other agent calls the same customer.
  useEffect(() => {
    if (closed) return;
    claim({ orderId: order._id }).catch(() => undefined);
    return () => {
      release({ orderId: order._id }).catch(() => undefined);
    };
  }, [order._id, closed, claim, release]);

  const max = me?.merchant?.settings.maxCallAttempts ?? 3;
  const returnRate = customer && customer.deliveredCount + customer.returnedCount > 0 ? customer.returnedCount / (customer.deliveredCount + customer.returnedCount) : 0;
  const phone = order.customer.phone;

  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-center gap-2">
        <ConfirmationBadge status={order.confirmationStatus} />
        <ShippingBadge status={order.shippingStatus} />
        <span className="text-xs text-muted-foreground">
          {t(`statuses.source.${order.source}`)} · {formatDateTime(order._creationTime, lang)}
        </span>
        <span className="ms-auto text-sm font-medium">{t('call.attempts', { count: order.callAttempts, max })}</span>
      </div>
      {duplicateOf ? (
        <p className="flex items-center justify-between gap-3 rounded-md bg-orange-100 px-3 py-2 text-sm text-orange-900">
          {t('call.duplicateOf', { name: duplicateOf.externalName })}
          <button type="button" className="font-semibold underline" onClick={() => setParams((p) => { p.set('order', duplicateOf._id); return p; }, { replace: true })}>
            {t('call.openOther')}
          </button>
        </p>
      ) : null}
      {customer?.blocked ? <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm font-medium text-destructive">{t('call.blockedNumber')}</p> : null}
      {lockedByName ? <p className="rounded-md bg-amber-100 px-3 py-2 text-sm text-amber-900">{t('call.lockedBy', { name: lockedByName })}</p> : null}

      <section className="rounded-xl border p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-lg font-semibold">{order.customer.name}</p>
            <p dir="ltr" className={cn('text-start font-mono', !order.customer.phoneValid && 'text-destructive')}>
              {order.customer.phoneRaw}
              {!order.customer.phoneValid ? ` · ${t('call.phoneInvalid')}` : ''}
            </p>
          </div>
          {phone ? (
            <div className="flex gap-2">
              <a href={`tel:${phone}`} className="inline-flex items-center gap-1.5 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground">
                <Phone className="size-4" /> {t('call.callCustomer')}
              </a>
              <a href={`https://wa.me/${phone.replace('+', '')}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-md bg-success px-4 py-2 text-sm font-medium text-white">
                <MessageCircle className="size-4" /> {t('call.whatsapp')}
              </a>
            </div>
          ) : null}
        </div>
        {customer ? (
          <p className={cn('mt-3 text-sm', returnRate >= 0.3 ? 'text-destructive' : 'text-muted-foreground')}>
            {t('call.customerHistory', { orders: customer.ordersCount, delivered: customer.deliveredCount, returned: customer.returnedCount })}
            {returnRate >= 0.3 ? ` · ${t('call.riskHigh')}` : ''}
          </p>
        ) : null}
        {customer && isManager ? (
          <Button size="sm" variant="outline" className={cn('mt-3', !customer.blocked && 'text-destructive')} onClick={() => void setBlocked({ orderId: order._id, blocked: !customer.blocked })}>
            {customer.blocked ? t('call.unblock') : t('call.block')}
          </Button>
        ) : null}
      </section>

      {!closed ? <CallForm orderId={order._id} /> : null}
      <EditForm data={data} />
      {order.confirmationStatus === 'confirmed' ? <ShipmentBox orderId={order._id} shipment={shipment} /> : null}

      <section>
        <h3 className="mb-2 font-semibold">{t('call.history')}</h3>
        {calls.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t('call.noCalls')}</p>
        ) : (
          <ol className="space-y-2">
            {calls.map((c) => (
              <li key={c._id} className="rounded-lg border px-3 py-2 text-sm">
                <span className={cn('me-2 rounded px-2 py-0.5 text-xs font-semibold', OUTCOME_STYLE[c.outcome])}>{t(`statuses.outcome.${c.outcome}`)}</span>
                {c.agentName} · {formatDateTime(c._creationTime, lang)}
                {c.postponedUntil ? ` → ${formatDateTime(c.postponedUntil, lang)}` : ''}
                {c.note ? <p className="mt-1 text-muted-foreground">{c.note}</p> : null}
              </li>
            ))}
          </ol>
        )}
      </section>

      <section>
        <h3 className="mb-2 font-semibold">{t('call.events')}</h3>
        <ol className="space-y-1 text-xs text-muted-foreground">
          {events.map((e) => (
            <li key={e._id}>
              <span className="font-medium text-foreground">{t(`call.event.${e.type as 'created'}`, { defaultValue: e.type })}</span> · {e.actorName ?? '—'} · {formatDateTime(e._creationTime, lang)}
              {e.type === 'edited' ? <span className="block truncate" dir="ltr">{Object.keys(JSON.parse(e.data) as object).join(', ')}</span> : null}
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}

function CallForm({ orderId }: { orderId: Id<'orders'> }) {
  const { t } = useTranslation();
  const logCall = useMutation(api.orders.mutations.logCall);
  const [outcome, setOutcome] = useState<CallOutcome | null>(null);
  const [note, setNote] = useState('');
  const [postponeAt, setPostponeAt] = useState(() => toLocalInput(Date.now() + 3 * 3_600_000));
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  return (
    <section className="rounded-xl border-2 border-primary/30 p-4">
      <h3 className="mb-3 font-semibold">{t('call.outcomeTitle')}</h3>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {CALL_OUTCOMES.map((o) => (
          <button
            key={o}
            type="button"
            aria-pressed={outcome === o}
            disabled={busy}
            onClick={() => setOutcome(o)}
            className={cn('rounded-lg border-2 px-3 py-2.5 text-sm font-semibold transition disabled:opacity-50', outcome === o ? OUTCOME_STYLE[o] : 'border-border hover:bg-accent')}
          >
            {t(`statuses.outcome.${o}`)}
          </button>
        ))}
      </div>
      {outcome === 'postponed' ? (
        <Field label={t('call.postponeUntil')} className="mt-3">
          {(id) => <Input id={id} type="datetime-local" value={postponeAt} onChange={(e) => setPostponeAt(e.target.value)} />}
        </Field>
      ) : null}
      <Field label={t('call.note')} className="mt-3">
        {(id) => <Input id={id} value={note} onChange={(e) => setNote(e.target.value)} maxLength={1000} />}
      </Field>
      <div className="mt-3">
        <ErrorText code={error} />
      </div>
      <Button
        className="mt-3 w-full"
        size="lg"
        disabled={!outcome || busy}
        onClick={async () => {
          if (!outcome) return;
          setBusy(true);
          setError(null);
          try {
            await logCall({
              orderId,
              outcome,
              note: note || undefined,
              postponedUntil: outcome === 'postponed' ? new Date(postponeAt).getTime() : undefined,
            });
            setOutcome(null);
            setNote('');
          } catch (e) {
            setError(errorCode(e));
          } finally {
            setBusy(false);
          }
        }}
      >
        {t('call.saveCall')}
      </Button>
    </section>
  );
}

function EditForm({ data }: { data: OrderDetail }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const { order } = data;
  const edit = useMutation(api.orders.mutations.edit);
  const editable = order.shippingStatus === 'not_shipped';
  const [form, setForm] = useState({
    customerName: order.customer.name,
    phone: order.customer.phoneRaw,
    wilayaCode: order.wilayaCode,
    communeName: order.communeName ?? '',
    addressLine: order.addressLine,
    deliveryType: order.deliveryType as DeliveryType,
    shippingFee: order.shippingFee,
    quantities: Object.fromEntries(order.items.map((it) => [it.externalLineId, it.quantity])) as Record<string, number>,
  });
  const [status, setStatus] = useState<'idle' | 'saved'>('idle');
  const [error, setError] = useState<string | null>(null);
  const subtotal = order.items.reduce((s, it) => s + it.unitPrice * (form.quantities[it.externalLineId] ?? it.quantity), 0);

  return (
    <section className="rounded-xl border p-4">
      <h3 className="mb-3 font-semibold">{t('call.edit')}</h3>
      <fieldset disabled={!editable} className="grid gap-3 sm:grid-cols-2">
        <Field label={t('ordersX.customerName')}>{(id) => <Input id={id} value={form.customerName} onChange={(e) => setForm({ ...form, customerName: e.target.value })} />}</Field>
        <Field label={t('orders.phone')}>{(id) => <Input id={id} dir="ltr" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />}</Field>
        <Field label={t('orders.wilaya')}>{(id) => <WilayaSelect id={id} value={form.wilayaCode} onChange={(c) => setForm({ ...form, wilayaCode: c ?? form.wilayaCode })} />}</Field>
        <Field label={t('orders.commune')}>{(id) => <Input id={id} value={form.communeName} onChange={(e) => setForm({ ...form, communeName: e.target.value })} />}</Field>
        <Field label={t('orders.address')} className="sm:col-span-2">{(id) => <Input id={id} value={form.addressLine} onChange={(e) => setForm({ ...form, addressLine: e.target.value })} />}</Field>
        <Field label={t('orders.deliveryType')}>
          {(id) => (
            <Select id={id} value={form.deliveryType} onChange={(e) => setForm({ ...form, deliveryType: e.target.value === 'stopdesk' ? 'stopdesk' : 'home' })}>
              <option value="home">{t('statuses.delivery.home')}</option>
              <option value="stopdesk">{t('statuses.delivery.stopdesk')}</option>
            </Select>
          )}
        </Field>
        <Field label={t('call.shippingFee')}>{(id) => <Input id={id} type="number" min={0} value={form.shippingFee} onChange={(e) => setForm({ ...form, shippingFee: Number(e.target.value) || 0 })} />}</Field>
        <div className="sm:col-span-2">
          <p className="mb-1.5 text-sm font-medium">{t('call.items')}</p>
          <table className="w-full text-sm">
            <tbody>
              {order.items.map((it) => (
                <tr key={it.externalLineId} className="border-b last:border-0">
                  <td className="py-1.5">
                    {it.title}
                    {it.variant ? <span className="text-muted-foreground"> · {it.variant}</span> : null}
                  </td>
                  <td className="w-24 py-1.5">
                    <Input
                      type="number"
                      min={0}
                      max={999}
                      aria-label={t('call.qty')}
                      value={form.quantities[it.externalLineId] ?? it.quantity}
                      onChange={(e) => setForm({ ...form, quantities: { ...form.quantities, [it.externalLineId]: Number(e.target.value) || 0 } })}
                      className="h-8"
                    />
                  </td>
                  <td className="w-28 py-1.5 text-end tabular-nums">{formatDzd(it.unitPrice, lang)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-2 text-end text-sm">
            {t('call.subtotal')}: <b>{formatDzd(subtotal, lang)}</b> · {t('orders.total')}: <b>{formatDzd(subtotal + form.shippingFee, lang)}</b>
          </p>
          <p className="text-end text-xs text-muted-foreground">{wilayaLabel(form.wilayaCode, lang)}</p>
        </div>
      </fieldset>
      <div className="mt-3">
        <ErrorText code={error} />
      </div>
      {editable ? (
        <Button
          variant="outline"
          className="mt-3"
          onClick={async () => {
            setError(null);
            try {
              await edit({
                orderId: order._id,
                customerName: form.customerName,
                phone: form.phone,
                wilayaCode: form.wilayaCode,
                communeName: form.communeName,
                addressLine: form.addressLine,
                deliveryType: form.deliveryType,
                shippingFee: form.shippingFee,
                quantities: Object.entries(form.quantities).map(([externalLineId, quantity]) => ({ externalLineId, quantity })),
              });
              setStatus('saved');
              setTimeout(() => setStatus('idle'), 2000);
            } catch (e) {
              setError(errorCode(e));
            }
          }}
        >
          {status === 'saved' ? t('call.saved') : t('call.saveEdits')}
        </Button>
      ) : null}
    </section>
  );
}

function ShipmentBox({ orderId, shipment }: { orderId: Id<'orders'>; shipment: OrderDetail['shipment'] }) {
  const { t, i18n } = useTranslation();
  const addTracking = useMutation(api.tracking.addTracking);
  const refresh = useMutation(api.tracking.refresh);
  const [trackingId, setTrackingId] = useState('');
  const [error, setError] = useState<string | null>(null);
  const accounts = useQuery(api.carrierAccounts.list);
  const connected = (accounts ?? []).filter((a) => a.status === 'active').map((a) => a.carrier);
  const [picked, setPicked] = useState<string | null>(null);
  // Default to the first connected company; the merchant can pick any company in the catalog.
  const carrier = picked ?? connected[0] ?? 'yalidine';

  return (
    <section className="rounded-xl border p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h3 className="font-semibold">{t('call.shipment')}</h3>
        <Link to={`/app/labels?ids=${orderId}`} className={buttonVariants({ variant: 'outline', size: 'sm' })}>
          <Printer /> {t('labels.printLabel')}
        </Link>
      </div>
      {shipment ? (
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <span className="text-muted-foreground" dir="ltr">{carrierName(shipment.carrier)}</span>
          <span className="font-mono" dir="ltr">{shipment.trackingId}</span>
          <ShippingBadge status={shipment.status} />
          {shipment.rawStatus ? <span className="text-muted-foreground">({shipment.rawStatus})</span> : null}
          {shipment.lastCheckedAt ? <span className="text-xs text-muted-foreground">{t('call.lastCheck')}: {formatDateTime(shipment.lastCheckedAt, i18n.language)}</span> : null}
          <Button size="sm" variant="outline" onClick={() => void refresh({ shipmentId: shipment._id })}>
            <RefreshCw /> {t('call.refresh')}
          </Button>
          {shipment.lastError ? <p className="w-full text-xs text-destructive">{errorLabel(shipment.lastError)}</p> : null}
        </div>
      ) : (
        <>
          {(accounts ?? []).some((a) => a.carrier === carrier) && canUpload(carrierInfo(carrier)?.platform ?? 'procolis') ? <UploadBox orderId={orderId} carrier={carrier} /> : null}
          <form
            className="flex flex-wrap gap-2"
            onSubmit={async (e) => {
              e.preventDefault();
              setError(null);
              try {
                await addTracking({ orderId, carrier, trackingId });
                setTrackingId('');
              } catch (err) {
                setError(errorCode(err));
              }
            }}
          >
            <Input dir="ltr" placeholder={t('call.trackingNumber')} value={trackingId} onChange={(e) => setTrackingId(e.target.value)} className="w-56" />
            <Select value={carrier} onChange={(e) => setPicked(e.target.value)} className="w-48" aria-label={t('orders.carrier')} dir="ltr">
              {connected.length > 0 ? (
                <optgroup label={t('deliveryX.connected')}>
                  {connected.map((id) => (
                    <option key={id} value={id}>
                      {carrierName(id)}
                    </option>
                  ))}
                </optgroup>
              ) : null}
              <optgroup label={t('deliveryX.all')}>
                {CARRIER_CATALOG.filter((c) => !connected.includes(c.id)).map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </optgroup>
            </Select>
            <Button type="submit">{t('call.addTracking')}</Button>
            <div className="w-full">
              <ErrorText code={error} />
            </div>
          </form>
        </>
      )}
    </section>
  );
}

/** One-click parcel creation at the delivery company (Yalidine / EcoTrack platforms). */
function UploadBox({ orderId, carrier }: { orderId: Id<'orders'>; carrier: string }) {
  const { t, i18n } = useTranslation();
  const send = useAction(api.carrierUpload.send);
  const updateSettings = useMutation(api.merchants.updateSettings);
  const me = useMe();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [origin, setOrigin] = useState<number | undefined>(me?.merchant?.settings.originWilayaCode);
  const [communes, setCommunes] = useState<string[] | null>(null);
  const [commune, setCommune] = useState('');
  // Same subscription as the panel, so no extra request.
  const order = useQuery(api.orders.queries.get, { orderId })?.order;
  const fees = useQuery(api.carrierFees.list)?.find((l) => l.carrier === carrier)?.fees;
  const fee = order?.wilayaCode ? fees?.find((f) => f.wilayaCode === order.wilayaCode) : undefined;
  const price = fee && order ? (order.deliveryType === 'stopdesk' ? fee.stopdesk : fee.home) : null;

  const run = async (pickedCommune?: string) => {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const res = await send({ orderId, carrier, commune: pickedCommune });
      if (!res.ok) {
        setError(res.error);
        setMessage(res.message ?? null);
        setCommunes(res.communes ?? null);
      } else setCommunes(null);
    } catch (err) {
      setError(errorCode(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mb-3 grid gap-2 rounded-lg bg-primary/5 p-3">
      <Button type="button" onClick={() => void run()} disabled={busy} className="justify-self-start">
        <Send /> {busy ? t('upload.sending') : t('upload.sendTo', { carrier: carrierName(carrier) })}
      </Button>
      {price ? (
        <p className="text-sm">
          {t('prices.shownPrice', { carrier: carrierName(carrier) })}: <span className="font-semibold tabular-nums">{formatDzd(price, i18n.language)}</span>
          {fee?.returnFee ? <span className="ms-2 text-xs text-muted-foreground">({t('prices.returnFee')}: {formatDzd(fee.returnFee, i18n.language)})</span> : null}
        </p>
      ) : null}
      {error === 'origin_required' ? (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span>{t('upload.origin')}</span>
          <WilayaSelect value={origin} onChange={setOrigin} className="h-9 w-48" />
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={!origin}
            onClick={async () => {
              if (!origin) return;
              await updateSettings({ originWilayaCode: origin });
              await run();
            }}
          >
            {t('upload.saveOrigin')}
          </Button>
        </div>
      ) : null}
      {error === 'commune_not_found' && communes ? (
        <div className="grid gap-2 text-sm">
          <p>{t('upload.pickCommune', { carrier: carrierName(carrier) })}</p>
          <div className="flex flex-wrap items-center gap-2">
            <Select value={commune} onChange={(e) => setCommune(e.target.value)} className="h-9 w-56" aria-label={t('orders.commune')} dir="ltr">
              <option value="">—</option>
              {communes.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </Select>
            <Button type="button" size="sm" disabled={!commune || busy} onClick={() => void run(commune)}>
              <Send /> {t('upload.sendTo', { carrier: carrierName(carrier) })}
            </Button>
          </div>
        </div>
      ) : null}
      <ErrorText code={error === 'origin_required' || error === 'commune_not_found' ? null : error} />
      {message ? (
        <p className="text-xs text-destructive" dir="auto">
          {message}
        </p>
      ) : null}
      <p className="text-xs text-muted-foreground">{t('upload.or')}</p>
    </div>
  );
}
