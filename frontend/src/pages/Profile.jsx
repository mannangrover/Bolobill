import { useId, useState } from 'react';
import { Plus, X, Zap, Droplets, Wifi, Smartphone, Flame, Home, Clapperboard, Shield, Receipt } from 'lucide-react';
import { apiFetch } from '../api';
import { useQuery, setData, invalidate } from '../lib/useQuery';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import { Field, Input, Textarea } from '../components/ui/Field';
import { SkeletonLines } from '../components/ui/Skeleton';

const CATEGORY_ICONS = {
  ELECTRICITY: Zap,
  WATER: Droplets,
  INTERNET: Wifi,
  MOBILE: Smartphone,
  GAS: Flame,
  RENT: Home,
  SUBSCRIPTION: Clapperboard,
  INSURANCE: Shield,
};

function ProfileForm({ profile }) {
  const { setUser } = useAuth();
  const showToast = useToast();
  const uid = useId();
  const [form, setForm] = useState({ name: profile.name, email: profile.email, phone: profile.phone || '', address: profile.address || '' });
  const [saving, setSaving] = useState(false);
  const update = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    try {
      const data = await apiFetch('/profile', { method: 'PUT', body: JSON.stringify(form) });
      setData('/profile', (p) => ({ ...p, ...data }));
      setUser((u) => ({ ...u, name: data.name, email: data.email }));
      showToast('Profile saved.', { tone: 'success' });
    } catch (err) {
      showToast(`Couldn't save your profile: ${err.message || err}`, { tone: 'error' });
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-2">
      <Field id={`${uid}-name`} label="Name">
        <Input id={`${uid}-name`} name="name" autoComplete="name" required value={form.name} onChange={update('name')} />
      </Field>
      <Field id={`${uid}-email`} label="Email">
        <Input id={`${uid}-email`} name="email" type="email" inputMode="email" autoComplete="email" spellCheck={false} autoCapitalize="none" required value={form.email} onChange={update('email')} />
      </Field>
      <Field id={`${uid}-phone`} label="Phone number">
        <Input id={`${uid}-phone`} name="phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="e.g. +91 98765 43210" value={form.phone} onChange={update('phone')} />
      </Field>
      <Field id={`${uid}-address`} label="Address" className="sm:col-span-2">
        <Textarea id={`${uid}-address`} name="address" autoComplete="street-address" rows={2} placeholder="House / street, city, state, PIN" value={form.address} onChange={update('address')} />
      </Field>
      <div className="sm:col-span-2">
        <Button type="submit" loading={saving}>
          {saving ? 'Saving…' : 'Save Profile'}
        </Button>
      </div>
    </form>
  );
}

function BankForm({ account }) {
  const showToast = useToast();
  const uid = useId();
  const [form, setForm] = useState({ bank_name: account?.bank_name || '', bank_account_number: account?.bank_account_number || '' });
  const [saving, setSaving] = useState(false);
  const update = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    try {
      await apiFetch('/profile/bank', { method: 'PUT', body: JSON.stringify(form) });
      invalidate('/accounts');
      invalidate('/profile');
      showToast('Bank details saved.', { tone: 'success' });
    } catch (err) {
      showToast(`Couldn't save bank details: ${err.message || err}`, { tone: 'error' });
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-2">
      <Field id={`${uid}-bank`} label="Bank name">
        <Input id={`${uid}-bank`} name="bank_name" autoComplete="off" placeholder="e.g. HDFC Bank" value={form.bank_name} onChange={update('bank_name')} />
      </Field>
      <Field id={`${uid}-number`} label="Account number">
        <Input id={`${uid}-number`} name="bank_account_number" inputMode="numeric" autoComplete="off" spellCheck={false} placeholder="e.g. 1234567890" value={form.bank_account_number} onChange={update('bank_account_number')} />
      </Field>
      <div className="sm:col-span-2">
        <Button type="submit" loading={saving}>
          {saving ? 'Saving…' : 'Save Bank Details'}
        </Button>
      </div>
    </form>
  );
}

function BillerTile({ biller, mine, busy, onToggle }) {
  const Icon = CATEGORY_ICONS[biller.category] || Receipt;
  return (
    <li className={`flex items-center gap-3 rounded-sm border p-3 ${mine ? 'border-accent/40 bg-accent-soft' : 'border-line'}`}>
      <span className={`flex h-9 w-9 flex-none items-center justify-center rounded-sm ${mine ? 'bg-surface text-accent' : 'bg-surface-2 text-ink-2'}`}>
        <Icon aria-hidden="true" className="h-4 w-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium text-ink">{biller.name}</span>
        {biller.provider_reference && <span className="block truncate text-xs text-ink-3">{biller.provider_reference}</span>}
      </span>
      <Button
        variant="ghost"
        size="icon"
        loading={busy}
        onClick={() => onToggle(biller, mine)}
        aria-label={mine ? `Remove ${biller.name}` : `Add ${biller.name}`}
        className={mine ? 'hover:text-bad-text' : 'hover:text-good-text'}
      >
        {!busy && (mine ? <X aria-hidden="true" className="h-4 w-4" /> : <Plus aria-hidden="true" className="h-4 w-4" />)}
      </Button>
    </li>
  );
}

function BillerPicker({ myBillers }) {
  const showToast = useToast();
  const { data: allBillers } = useQuery('/billers');
  const [busyId, setBusyId] = useState(null);

  const mineIds = new Set(myBillers.map((b) => b.id));
  const available = (allBillers ?? []).filter((b) => !mineIds.has(b.id));

  async function toggle(biller, isMine) {
    setBusyId(biller.id);
    try {
      const data = await apiFetch(`/profile/billers/${encodeURIComponent(biller.id)}`, { method: isMine ? 'DELETE' : 'POST' });
      setData('/profile', (p) => ({ ...p, billers: data.billers }));
      showToast(isMine ? `Removed ${biller.name}.` : `Added ${biller.name}.`, { tone: 'success' });
    } catch (err) {
      showToast(`Couldn't update billers: ${err.message || err}`, { tone: 'error' });
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-xs font-medium text-ink-3">Your billers</h3>
        {myBillers.length === 0 ? (
          <p className="mt-2 text-sm text-ink-3">None yet — add some from the list below.</p>
        ) : (
          <ul className="mt-2 grid gap-2 sm:grid-cols-2">
            {myBillers.map((b) => (
              <BillerTile key={b.id} biller={b} mine busy={busyId === b.id} onToggle={toggle} />
            ))}
          </ul>
        )}
      </div>
      <div>
        <h3 className="text-xs font-medium text-ink-3">Available</h3>
        {!allBillers ? (
          <SkeletonLines lines={2} className="mt-2" />
        ) : available.length === 0 ? (
          <p className="mt-2 text-sm text-ink-3">You've added every available biller.</p>
        ) : (
          <ul className="mt-2 grid gap-2 sm:grid-cols-2">
            {available.map((b) => (
              <BillerTile key={b.id} biller={b} mine={false} busy={busyId === b.id} onToggle={toggle} />
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

export default function Profile() {
  const { data: profile } = useQuery('/profile');
  const loadedKey = profile ? 'loaded' : 'loading';

  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight text-ink">Profile</h1>

      <Card title="Your details" headingId="details-heading">
        {profile ? <ProfileForm key={loadedKey} profile={profile} /> : <SkeletonLines lines={4} />}
      </Card>

      <Card title="Billers" subtitle="Pick the billers you want BoloBill to track and pay for you." headingId="billers-heading">
        {profile ? <BillerPicker myBillers={profile.billers} /> : <SkeletonLines lines={3} />}
      </Card>

      <Card title="Connected bank account" subtitle="BoloBill doesn't move real money yet — this is where a bank link will live." headingId="bank-heading">
        {profile ? <BankForm key={loadedKey} account={profile.account} /> : <SkeletonLines lines={2} />}
      </Card>
    </>
  );
}
