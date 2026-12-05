import { useState } from 'react';
import { Copy, UserPlus } from 'lucide-react';
import { useAction, useMutation, useQuery } from 'convex/react';
import { useTranslation } from 'react-i18next';
import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';
import { ROLES, type Role } from '@shared/statuses';
import type { Column } from '@/components/data/columns';
import { ComingSoon } from '@/components/data/ComingSoon';
import { DataTable } from '@/components/data/DataTable';
import { ErrorText } from '@/components/data/ErrorText';
import { PageTabs } from '@/components/data/PageTabs';
import { Button } from '@/components/ui/button';
import { Card, CardBody, CardHeader } from '@/components/ui/card';
import { Field, Input, Select } from '@/components/ui/input';
import { useMe } from '@/hooks/useMe';
import { useNow } from '@/hooks/useNow';
import { useTab } from '@/hooks/useTab';
import { errorCode } from '@/lib/errors';
import { formatDateTime } from '@/lib/format';

const TABS = ['confirmation', 'delivery', 'managers'] as const;

export function TeamPage() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const [tab, setTab] = useTab(TABS);
  const me = useMe();
  const members = useQuery(api.members.list);
  const isManager = me?.role === 'owner' || me?.role === 'manager';
  const isOwner = me?.role === 'owner';
  const changeRole = useMutation(api.members.changeRole);
  const remove = useMutation(api.members.remove);
  const [error, setError] = useState<string | null>(null);

  const run = async (p: Promise<unknown>) => {
    setError(null);
    try {
      await p;
    } catch (e) {
      setError(errorCode(e));
    }
  };

  type Member = NonNullable<typeof members>[number] & { id: string };
  const rows: Member[] = (members ?? [])
    .filter((m) => (tab === 'confirmation' ? m.role === 'agent' : m.role !== 'agent'))
    .map((m) => ({ ...m, id: m.membershipId }));

  const columns: Column<Member>[] = [
    {
      key: 'name',
      header: t('common.name'),
      cell: (m) => (
        <span className="font-medium">
          {m.name || '—'} {m.userId === me?.user._id ? <span className="text-xs text-muted-foreground">{t('teamX.you')}</span> : null}
        </span>
      ),
    },
    { key: 'phone', header: t('orders.phone'), cell: (m) => <span dir="ltr" className="font-mono text-xs">{m.phone || '—'}</span> },
    { key: 'email', header: t('team.email'), cell: (m) => <span dir="ltr">{m.email}</span> },
    {
      key: 'role',
      header: t('team.role'),
      cell: (m) =>
        isOwner && m.userId !== me?.user._id ? (
          <Select
            className="h-8 w-32"
            value={m.role}
            aria-label={t('team.role')}
            onChange={(e) => {
              const role = ROLES.find((r) => r === e.target.value);
              if (role) void run(changeRole({ membershipId: m.membershipId, role }));
            }}
          >
            {ROLES.map((r) => (
              <option key={r} value={r}>
                {t(`statuses.role.${r}`)}
              </option>
            ))}
          </Select>
        ) : (
          t(`statuses.role.${m.role}`)
        ),
    },
    { key: 'since', header: t('team.startedAt'), cell: (m) => <span className="text-xs text-muted-foreground">{formatDateTime(m.since, lang)}</span> },
    {
      key: 'actions',
      header: t('common.actions'),
      cell: (m) =>
        isManager && m.userId !== me?.user._id && m.role !== 'owner' ? (
          <Button size="sm" variant="outline" onClick={() => void run(remove({ membershipId: m.membershipId }))}>
            {t('teamX.remove')}
          </Button>
        ) : null,
    },
  ];

  return (
    <>
      <PageTabs tabs={TABS.map((k) => ({ key: k, label: t(`team.${k}`) }))} value={tab} onChange={setTab} />
      {tab === 'delivery' ? (
        <ComingSoon />
      ) : (
        <div className="grid gap-4">
          {isManager ? <InviteCard /> : null}
          <ErrorText code={error} />
          <DataTable columns={columns} rows={rows} empty={t('team.empty')} />
          {isManager ? <PendingInvitations /> : null}
        </div>
      )}
    </>
  );
}

function InviteCard() {
  const { t } = useTranslation();
  const me = useMe();
  const invite = useAction(api.members.invite);
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<Role>('agent');
  const [link, setLink] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const roles = ROLES.filter((r) => r !== 'owner' || me?.role === 'owner');

  return (
    <Card>
      <CardHeader className="flex items-center gap-2 text-primary">
        <UserPlus className="size-5" /> {t('teamX.invite')}
      </CardHeader>
      <CardBody>
        <form
          className="flex flex-wrap items-end gap-3"
          onSubmit={async (e) => {
            e.preventDefault();
            setError(null);
            setCopied(false);
            try {
              const { token } = await invite({ email, role });
              setLink(`${window.location.origin}/invite/${token}`);
              setEmail('');
            } catch (err) {
              setError(errorCode(err));
            }
          }}
        >
          <Field label={t('teamX.inviteEmail')} className="min-w-60 flex-1">
            {(id) => <Input id={id} type="email" dir="ltr" required value={email} onChange={(e) => setEmail(e.target.value)} />}
          </Field>
          <Field label={t('teamX.inviteRole')} className="w-40">
            {(id) => (
              <Select id={id} value={role} onChange={(e) => setRole(ROLES.find((r) => r === e.target.value) ?? 'agent')}>
                {roles.map((r) => (
                  <option key={r} value={r}>
                    {t(`statuses.role.${r}`)}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Button type="submit">{t('teamX.createLink')}</Button>
        </form>
        <div className="mt-2">
          <ErrorText code={error} />
        </div>
        {link ? (
          <div className="mt-3 rounded-lg bg-muted p-3 text-sm">
            <p className="mb-2">{t('teamX.linkReady')}</p>
            <div className="flex gap-2">
              <Input readOnly dir="ltr" value={link} className="font-mono text-xs" onFocus={(e) => e.target.select()} />
              <Button
                type="button"
                variant="outline"
                onClick={async () => {
                  await navigator.clipboard.writeText(link);
                  setCopied(true);
                }}
              >
                <Copy /> {copied ? t('teamX.copied') : t('teamX.copy')}
              </Button>
            </div>
            <p className="mt-2 text-xs text-muted-foreground">{t('teamX.linkHint')}</p>
          </div>
        ) : null}
      </CardBody>
    </Card>
  );
}

function PendingInvitations() {
  const { t, i18n } = useTranslation();
  const now = useNow();
  const invitations = useQuery(api.members.listInvitations)?.filter((i) => i.expiresAt > now);
  const revoke = useMutation(api.members.revokeInvitation);
  if (!invitations || invitations.length === 0) return null;
  return (
    <Card>
      <CardHeader className="text-primary">{t('teamX.pending')}</CardHeader>
      <CardBody>
        <ul className="divide-y text-sm">
          {invitations.map((inv) => (
            <li key={inv._id} className="flex flex-wrap items-center gap-3 py-2">
              <span dir="ltr">{inv.email}</span>
              <span className="text-muted-foreground">{t(`statuses.role.${inv.role}`)}</span>
              <span className="text-xs text-muted-foreground">→ {formatDateTime(inv.expiresAt, i18n.language)}</span>
              <Button size="sm" variant="outline" className="ms-auto" onClick={() => void revoke({ invitationId: inv._id as Id<'invitations'> })}>
                {t('teamX.revoke')}
              </Button>
            </li>
          ))}
        </ul>
      </CardBody>
    </Card>
  );
}
