import { useEffect, useState, type FormEvent } from 'react';
import {
  Check,
  Coins,
  Globe,
  KeyRound,
  Link2,
  LogOut,
  Plus,
  Shield,
  ShieldAlert,
  Tag,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { Badge, Button, Card, ConfirmModal, Input, SegmentedControl, Select } from './ui';
import type {
  Category,
  ClinicMember,
  RolePermissions,
  SemanticColor,
  SupportedCurrency,
  SupportedLanguage,
  UserRole,
} from '../types';

interface SettingsOverviewProps {
  categories: Category[];
  itemCountByCategory: Record<string, number>;
  language: SupportedLanguage;
  currency: SupportedCurrency;
  expiryWarningDays: number;
  role: UserRole;
  permissions: RolePermissions;
  members: ClinicMember[];
  currentUser: { email: string; displayName: string };
  showDemoRoleSwitcher: boolean;
  onChangeDemoRole: (role: UserRole) => void;
  onUpdateCurrentUserName: (name: string) => Promise<void>;
  onChangeLanguage: (lang: SupportedLanguage) => void;
  onChangeCurrency: (currency: SupportedCurrency) => void;
  onChangeExpiryWarningDays: (days: number) => void;
  onAddCategory: (name: string, color: SemanticColor) => Promise<void>;
  onDeleteCategory: (id: string) => Promise<void>;
  onAddMember: (email: string, name: string, role: UserRole) => Promise<void>;
  onCopyInviteLink: (email: string) => void;
  onUpdateMemberRole: (memberId: string, role: UserRole) => Promise<void>;
  onRemoveMember: (memberId: string) => Promise<void>;
}

const COLOR_SWATCHES: Array<{ value: SemanticColor; bgClass: string }> = [
  { value: 'sky', bgClass: 'bg-sky-400' },
  { value: 'emerald', bgClass: 'bg-emerald-400' },
  { value: 'purple', bgClass: 'bg-purple-400' },
  { value: 'amber', bgClass: 'bg-amber-400' },
  { value: 'rose', bgClass: 'bg-rose-400' },
];

export function SettingsOverview({
  categories,
  itemCountByCategory,
  language,
  currency,
  expiryWarningDays,
  role,
  permissions,
  members,
  currentUser,
  showDemoRoleSwitcher,
  onChangeDemoRole,
  onUpdateCurrentUserName,
  onChangeLanguage,
  onChangeCurrency,
  onChangeExpiryWarningDays,
  onAddCategory,
  onDeleteCategory,
  onAddMember,
  onCopyInviteLink,
  onUpdateMemberRole,
  onRemoveMember,
}: SettingsOverviewProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [catName, setCatName] = useState('');
  const [catColor, setCatColor] = useState<SemanticColor>('sky');
  const [daysInput, setDaysInput] = useState(String(expiryWarningDays));

  const [memberEmail, setMemberEmail] = useState('');
  const [memberName, setMemberName] = useState('');
  const [memberRole, setMemberRole] = useState<UserRole>('operator');
  const [profileName, setProfileName] = useState(currentUser.displayName);
  const [savingProfile, setSavingProfile] = useState(false);

  useEffect(() => {
    setProfileName(currentUser.displayName);
  }, [currentUser.displayName]);

  const initials = currentUser.displayName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('') || 'JM';

  const handleSaveProfileName = async (event: FormEvent) => {
    event.preventDefault();
    const trimmed = profileName.trim();
    if (!trimmed || trimmed === currentUser.displayName) return;
    setSavingProfile(true);
    try {
      await onUpdateCurrentUserName(trimmed);
    } finally {
      setSavingProfile(false);
    }
  };

  const [pendingConfirm, setPendingConfirm] = useState<
    | { kind: 'category'; id: string; name: string }
    | { kind: 'member'; id: string; name: string }
    | null
  >(null);
  const [confirming, setConfirming] = useState(false);

  const handleAddCategory = async (event: FormEvent) => {
    event.preventDefault();
    if (!catName.trim()) return;
    await onAddCategory(catName, catColor);
    setCatName('');
  };

  const handleAddMember = async (event: FormEvent) => {
    event.preventDefault();
    if (!memberEmail.trim()) return;
    await onAddMember(memberEmail, memberName, memberRole);
    setMemberEmail('');
    setMemberName('');
    setMemberRole('operator');
  };

  const hasRightColumn = permissions.canManageCategories || permissions.canManageTeam;

  return (
    <div className="space-y-4">
      <h2 className="text-base font-semibold text-slate-100">{t('settings.title')}</h2>

      <div
        className={
          hasRightColumn
            ? 'grid grid-cols-1 items-start gap-4 lg:grid-cols-2'
            : 'max-w-2xl space-y-4'
        }
      >
        {/* Preferences & Demo Role Switcher */}
        <Card className="space-y-5">
          {showDemoRoleSwitcher && (
            <div className="rounded-xl border border-purple-500/30 bg-purple-500/10 p-3.5">
              <div className="mb-1.5 flex items-center gap-2 text-sm font-semibold text-purple-200">
                <Shield className="h-4 w-4 text-purple-400" />
                <span>{t('settings.roleTitle')}</span>
              </div>
              <p className="mb-3 text-xs text-slate-300">{t('settings.roleHint')}</p>
              <SegmentedControl<UserRole>
                value={role}
                onChange={onChangeDemoRole}
                className="w-full"
                options={[
                  { value: 'admin', label: t('roles.admin') },
                  { value: 'operator', label: t('roles.operator') },
                ]}
              />
            </div>
          )}

          <div>
            <div className="mb-2.5 flex items-center gap-2 text-sm font-semibold text-slate-200">
              <Globe className="h-4 w-4 text-sky-400" />
              <span>{t('settings.languageTitle')}</span>
            </div>
            <SegmentedControl<SupportedLanguage>
              value={language}
              onChange={onChangeLanguage}
              className="w-full"
              options={[
                { value: 'pt', label: 'Português' },
                { value: 'en', label: 'English' },
                { value: 'es', label: 'Español' },
              ]}
            />
          </div>

          <div className="border-t border-slate-700/80 pt-4">
            <div className="mb-2.5 flex items-center gap-2 text-sm font-semibold text-slate-200">
              <Coins className="h-4 w-4 text-emerald-400" />
              <span>{t('settings.currencyTitle')}</span>
            </div>
            <SegmentedControl<SupportedCurrency>
              value={currency}
              onChange={onChangeCurrency}
              className="w-full"
              options={[
                { value: 'BRL', label: 'R$ BRL' },
                { value: 'USD', label: '$ USD' },
                { value: 'EUR', label: '€ EUR' },
              ]}
            />
          </div>

          {permissions.canManageSettings && (
            <div className="border-t border-slate-700/80 pt-4">
              <div className="mb-2.5 flex items-center gap-2 text-sm font-semibold text-slate-200">
                <ShieldAlert className="h-4 w-4 text-amber-400" />
                <span>{t('settings.alertsTitle')}</span>
              </div>
              <div className="flex items-end gap-2">
                <div className="flex-1">
                  <Input
                    label={t('settings.expiryWarningDays')}
                    type="number"
                    min="1"
                    max="365"
                    value={daysInput}
                    onChange={(e) => setDaysInput(e.target.value)}
                  />
                </div>
                <Button
                  variant="primary"
                  onClick={() => onChangeExpiryWarningDays(Number(daysInput) || 30)}
                >
                  {t('common.save')}
                </Button>
              </div>
            </div>
          )}

          <div className="space-y-3.5 border-t border-slate-700/80 pt-4">
            <span className="block text-sm font-semibold text-slate-200">
              {t('settings.accountTitle')}
            </span>

            <div className="flex items-center gap-3 rounded-xl border border-slate-700/80 bg-slate-900/60 p-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-emerald-500 to-sky-500 text-xs font-bold text-slate-950">
                {initials}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="truncate text-sm font-semibold text-slate-100">
                    {currentUser.displayName}
                  </p>
                  <Badge color={role === 'admin' ? 'purple' : 'sky'}>
                    {t(`roles.${role}`)}
                  </Badge>
                </div>
                <p className="truncate text-xs text-slate-400">{currentUser.email}</p>
              </div>
            </div>

            <form
              onSubmit={(e) => void handleSaveProfileName(e)}
              className="flex items-end gap-2"
            >
              <div className="flex-1">
                <Input
                  label={t('settings.displayName')}
                  value={profileName}
                  onChange={(e) => setProfileName(e.target.value)}
                />
              </div>
              <Button
                type="submit"
                variant="primary"
                isLoading={savingProfile}
                disabled={
                  !profileName.trim() || profileName.trim() === currentUser.displayName
                }
              >
                {t('common.save')}
              </Button>
            </form>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <Button
                variant="secondary"
                size="sm"
                leftIcon={<KeyRound className="h-4 w-4 text-sky-400" />}
                onClick={() => navigate('/update-password')}
              >
                {t('settings.changePassword')}
              </Button>
              <Button
                variant="danger"
                size="sm"
                leftIcon={<LogOut className="h-4 w-4" />}
                onClick={() => navigate('/logout')}
              >
                {t('auth.logout')}
              </Button>
            </div>
          </div>
        </Card>

        {/* Right Column (Admin): Categories + Team & Permissions */}
        {hasRightColumn && (
          <div className="space-y-4">
            {permissions.canManageCategories && (
              <Card className="space-y-4">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-200">
                  <Tag className="h-4 w-4 text-purple-400" />
                  <span>{t('settings.categoriesTitle')}</span>
                </div>

                <form
                  onSubmit={(e) => void handleAddCategory(e)}
                  className="flex flex-col gap-2.5 sm:flex-row sm:items-end"
                >
                  <div className="flex-1">
                    <Input
                      label={t('settings.categoryName')}
                      value={catName}
                      onChange={(e) => setCatName(e.target.value)}
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <span className="text-xs font-medium text-slate-300">
                      {t('settings.categoryColor')}
                    </span>
                    <div
                      role="radiogroup"
                      aria-label={t('settings.categoryColor')}
                      className="flex h-[42px] items-center gap-2 rounded-xl border border-slate-700 bg-slate-900/80 px-3"
                    >
                      {COLOR_SWATCHES.map((swatch) => {
                        const selected = catColor === swatch.value;
                        return (
                          <button
                            key={swatch.value}
                            type="button"
                            role="radio"
                            aria-checked={selected}
                            aria-label={swatch.value}
                            onClick={() => setCatColor(swatch.value)}
                            className={`flex h-6 w-6 items-center justify-center rounded-full transition-transform cursor-pointer ${swatch.bgClass} ${
                              selected
                                ? 'scale-110 ring-2 ring-white ring-offset-2 ring-offset-slate-900'
                                : 'opacity-75 hover:opacity-100 hover:scale-105'
                            }`}
                          >
                            {selected && (
                              <Check className="h-3.5 w-3.5 text-slate-950 stroke-[3]" />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <Button type="submit" variant="emerald" leftIcon={<Plus className="h-4 w-4" />}>
                    {t('settings.addCategory')}
                  </Button>
                </form>

                {categories.length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {categories.map((cat) => {
                      const count = itemCountByCategory[cat.id] ?? 0;
                      return (
                        <Badge
                          key={cat.id}
                          color={cat.color}
                          className="max-w-full py-1.5 pl-3 pr-1.5 text-xs"
                        >
                          <span className="truncate">{cat.name}</span>
                          <span className="ml-1 opacity-75 tabular-nums">({count})</span>
                          <button
                            type="button"
                            onClick={() =>
                              setPendingConfirm({ kind: 'category', id: cat.id, name: cat.name })
                            }
                            aria-label={`Delete ${cat.name}`}
                            className="ml-1 rounded-full p-0.5 transition-colors hover:bg-white/15 cursor-pointer"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </Badge>
                      );
                    })}
                  </div>
                )}
              </Card>
            )}

            {permissions.canManageTeam && (
              <Card className="space-y-4">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-200">
                  <Users className="h-4 w-4 text-sky-400" />
                  <span>{t('settings.teamTitle')}</span>
                </div>

                <form onSubmit={(e) => void handleAddMember(e)} className="space-y-2.5">
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <Input
                      label={t('settings.memberEmail')}
                      type="email"
                      required
                      placeholder="equipe@clinica.com"
                      value={memberEmail}
                      onChange={(e) => setMemberEmail(e.target.value)}
                    />
                    <Input
                      label={t('settings.memberName')}
                      placeholder="Enf. Ana"
                      value={memberName}
                      onChange={(e) => setMemberName(e.target.value)}
                    />
                  </div>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 sm:items-end">
                    <Select
                      label={t('settings.memberRole')}
                      value={memberRole}
                      onChange={(e) => setMemberRole(e.target.value as UserRole)}
                      options={[
                        { value: 'operator', label: t('roles.operator') },
                        { value: 'admin', label: t('roles.admin') },
                      ]}
                    />
                    <Button
                      type="submit"
                      variant="emerald"
                      className="w-full"
                      leftIcon={<Plus className="h-4 w-4" />}
                    >
                      {t('settings.addMember')}
                    </Button>
                  </div>
                </form>

                <div className="divide-y divide-slate-700/70 rounded-xl border border-slate-700/80 bg-slate-900/40">
                  {members.map((member) => {
                    const isActiveMember = Boolean(member.user_id);
                    const isAdminRole = member.role === 'admin';
                    return (
                      <div key={member.id} className="space-y-1.5 px-3.5 py-3">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex min-w-0 flex-1 items-center gap-2">
                            <p className="truncate text-sm font-medium text-slate-100">
                              {member.display_name || member.email}
                            </p>
                            <Badge color={isActiveMember ? 'emerald' : 'amber'}>
                              {isActiveMember
                                ? t('settings.memberActive')
                                : t('settings.memberPending')}
                            </Badge>
                          </div>

                          <div className="flex shrink-0 items-center gap-1.5">
                            <Select
                              aria-label={`Role for ${member.email}`}
                              value={member.role}
                              onChange={(e) =>
                                void onUpdateMemberRole(member.id, e.target.value as UserRole)
                              }
                              className={`!h-8 w-28 px-2.5 text-xs font-medium ${
                                isAdminRole
                                  ? '!border-purple-500/40 !text-purple-200'
                                  : '!border-sky-500/40 !text-sky-200'
                              }`}
                              options={[
                                { value: 'admin', label: t('roles.admin') },
                                { value: 'operator', label: t('roles.operator') },
                              ]}
                            />
                            <button
                              type="button"
                              onClick={() =>
                                setPendingConfirm({
                                  kind: 'member',
                                  id: member.id,
                                  name: member.display_name || member.email,
                                })
                              }
                              aria-label={`Remove ${member.email}`}
                              className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-rose-500/15 hover:text-rose-300 cursor-pointer"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2">
                          <p className="min-w-0 truncate text-xs text-slate-400">{member.email}</p>
                          {!isActiveMember && (
                            <button
                              type="button"
                              onClick={() => onCopyInviteLink(member.email)}
                              className="inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-0.5 text-xs font-medium text-sky-400 transition-colors hover:bg-sky-500/10 hover:text-sky-300 cursor-pointer"
                            >
                              <Link2 className="h-3.5 w-3.5" />
                              <span>{t('settings.copyInvite')}</span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </Card>
            )}
          </div>
        )}
      </div>

      <ConfirmModal
        isOpen={Boolean(pendingConfirm)}
        onClose={() => setPendingConfirm(null)}
        isLoading={confirming}
        title={
          pendingConfirm?.kind === 'category'
            ? t('confirm.deleteCategoryTitle')
            : t('confirm.removeMemberTitle')
        }
        description={
          pendingConfirm?.kind === 'category'
            ? t('confirm.deleteCategoryDesc', { name: pendingConfirm.name })
            : pendingConfirm?.kind === 'member'
              ? t('confirm.removeMemberDesc', { name: pendingConfirm.name })
              : ''
        }
        confirmLabel={
          pendingConfirm?.kind === 'category' ? t('common.delete') : t('confirm.removeAction')
        }
        onConfirm={async () => {
          if (!pendingConfirm) return;
          setConfirming(true);
          try {
            if (pendingConfirm.kind === 'category') {
              await onDeleteCategory(pendingConfirm.id);
            } else {
              await onRemoveMember(pendingConfirm.id);
            }
            setPendingConfirm(null);
          } finally {
            setConfirming(false);
          }
        }}
      />
    </div>
  );
}
