import { useCallback, useEffect, useMemo, useState } from 'react';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type { ClinicMember, UserRole } from '../types';
import { canModifyAdminRole, getRolePermissions } from '../utils/permissions';
import { generateUuid } from '../utils/uuid';

const MEMBERS_KEY = 'juhasmed.clinic_members';
const DEMO_ROLE_KEY = 'juhasmed.demo_role';
const DEMO_CLINIC_ID = 'demo-clinic-1';

function createDefaultMembers(): ClinicMember[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'member-admin-1',
      clinic_id: DEMO_CLINIC_ID,
      user_id: 'demo-clinic-user',
      email: 'gestor@clinica.com',
      display_name: 'Dra. Camila (Gestão)',
      role: 'admin',
      created_at: now,
    },
    {
      id: 'member-op-1',
      clinic_id: DEMO_CLINIC_ID,
      user_id: null,
      email: 'enfermagem@clinica.com',
      display_name: 'Enf. Lucas (Atendimento)',
      role: 'operator',
      created_at: now,
    },
  ];
}

function loadDemoRole(): UserRole {
  if (typeof window === 'undefined') return 'admin';
  const stored = window.localStorage.getItem(DEMO_ROLE_KEY);
  return stored === 'operator' ? 'operator' : 'admin';
}

export function useClinicMembers() {
  const [role, setRole] = useState<UserRole>(() => loadDemoRole());
  const [clinicId, setClinicId] = useState<string>(DEMO_CLINIC_ID);
  const [members, setMembers] = useState<ClinicMember[]>([]);
  const [authUser, setAuthUser] = useState<{ id: string; email: string; displayName: string } | null>(
    null
  );
  const [loading, setLoading] = useState(true);

  const loadMembers = useCallback(async () => {
    setLoading(true);
    try {
      if (isSupabaseConfigured && supabase) {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (user) {
          const metaName =
            typeof user.user_metadata?.full_name === 'string'
              ? user.user_metadata.full_name
              : (user.email?.split('@')[0] ?? 'User');
          setAuthUser({
            id: user.id,
            email: user.email ?? '',
            displayName: metaName,
          });

          const { data: myMembership } = await supabase
            .from('clinic_members')
            .select('*')
            .or(`user_id.eq.${user.id},email.eq.${user.email ?? ''}`)
            .limit(1)
            .maybeSingle();

          if (myMembership) {
            const memberRow = myMembership as ClinicMember;
            setClinicId(memberRow.clinic_id);
            setRole(memberRow.role);
            if (memberRow.display_name) {
              setAuthUser({
                id: user.id,
                email: user.email ?? memberRow.email,
                displayName: memberRow.display_name,
              });
            }

            const { data: roster } = await supabase
              .from('clinic_members')
              .select('*')
              .eq('clinic_id', memberRow.clinic_id)
              .order('created_at');
            setMembers((roster as ClinicMember[]) ?? [memberRow]);
            return;
          }
          setRole('admin');
        }
      }

      if (typeof window !== 'undefined') {
        const raw = window.localStorage.getItem(MEMBERS_KEY);
        if (raw) {
          setMembers(JSON.parse(raw) as ClinicMember[]);
        } else {
          const seed = createDefaultMembers();
          window.localStorage.setItem(MEMBERS_KEY, JSON.stringify(seed));
          setMembers(seed);
        }
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadMembers();
  }, [loadMembers]);

  const setDemoRole = useCallback((nextRole: UserRole) => {
    setRole(nextRole);
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(DEMO_ROLE_KEY, nextRole);
    }
  }, []);

  const addMember = useCallback(
    async (
      email: string,
      displayName: string,
      memberRole: UserRole
    ): Promise<{ ok: true; member: ClinicMember } | { ok: false; error: 'invalid' | 'duplicate' }> => {
      const cleanEmail = email.trim().toLowerCase();
      const cleanName = displayName.trim() || cleanEmail.split('@')[0];
      if (!cleanEmail) return { ok: false, error: 'invalid' };

      const alreadyExists = members.some((m) => m.email.toLowerCase() === cleanEmail);
      if (alreadyExists) {
        return { ok: false, error: 'duplicate' };
      }

      const newMember: ClinicMember = {
        id: generateUuid(),
        clinic_id: clinicId,
        user_id: null,
        email: cleanEmail,
        display_name: cleanName,
        role: memberRole,
        created_at: new Date().toISOString(),
      };

      if (isSupabaseConfigured && supabase && clinicId !== DEMO_CLINIC_ID) {
        const { data, error } = await supabase
          .from('clinic_members')
          .insert({
            clinic_id: clinicId,
            email: cleanEmail,
            display_name: cleanName,
            role: memberRole,
          })
          .select()
          .single();
        if (error) throw error;
        const created = data as ClinicMember;
        setMembers((prev) => [...prev, created]);
        return { ok: true, member: created };
      }

      setMembers((prev) => {
        const next = [...prev, newMember];
        if (typeof window !== 'undefined') {
          window.localStorage.setItem(MEMBERS_KEY, JSON.stringify(next));
        }
        return next;
      });
      return { ok: true, member: newMember };
    },
    [clinicId, members]
  );

  const updateMemberRole = useCallback(
    async (memberId: string, nextRole: UserRole): Promise<{ ok: boolean; error?: string }> => {
      if (nextRole === 'operator' && !canModifyAdminRole(members, memberId, 'demote')) {
        return { ok: false, error: 'lastAdminError' };
      }

      if (isSupabaseConfigured && supabase && clinicId !== DEMO_CLINIC_ID) {
        const { error } = await supabase
          .from('clinic_members')
          .update({ role: nextRole })
          .eq('id', memberId);
        if (error) throw error;
      }

      setMembers((prev) => {
        const next = prev.map((m) => (m.id === memberId ? { ...m, role: nextRole } : m));
        if (typeof window !== 'undefined') {
          window.localStorage.setItem(MEMBERS_KEY, JSON.stringify(next));
        }
        return next;
      });
      return { ok: true };
    },
    [clinicId, members]
  );

  const removeMember = useCallback(
    async (memberId: string): Promise<{ ok: boolean; error?: string }> => {
      if (!canModifyAdminRole(members, memberId, 'remove')) {
        return { ok: false, error: 'lastAdminError' };
      }

      if (isSupabaseConfigured && supabase && clinicId !== DEMO_CLINIC_ID) {
        const { error } = await supabase.from('clinic_members').delete().eq('id', memberId);
        if (error) throw error;
      }

      setMembers((prev) => {
        const next = prev.filter((m) => m.id !== memberId);
        if (typeof window !== 'undefined') {
          window.localStorage.setItem(MEMBERS_KEY, JSON.stringify(next));
        }
        return next;
      });
      return { ok: true };
    },
    [clinicId, members]
  );

  const currentUser = useMemo(() => {
    if (authUser) {
      return authUser;
    }
    const matchingDemo = members.find((m) => m.role === role) ?? members[0];
    return {
      id: matchingDemo?.id ?? 'demo-clinic-user',
      email: matchingDemo?.email ?? 'gestor@clinica.com',
      displayName: matchingDemo?.display_name ?? 'Admin Demo',
    };
  }, [authUser, members, role]);

  const updateCurrentUserName = useCallback(
    async (nextName: string) => {
      const trimmed = nextName.trim();
      if (!trimmed) return;

      if (isSupabaseConfigured && supabase && authUser) {
        await supabase.auth.updateUser({ data: { full_name: trimmed } });
        await supabase
          .from('clinic_members')
          .update({ display_name: trimmed })
          .or(`user_id.eq.${authUser.id},email.eq.${authUser.email}`);
        setAuthUser((prev) => (prev ? { ...prev, displayName: trimmed } : prev));
        setMembers((prev) =>
          prev.map((m) =>
            m.user_id === authUser.id || m.email.toLowerCase() === authUser.email.toLowerCase()
              ? { ...m, display_name: trimmed }
              : m
          )
        );
        return;
      }

      setMembers((prev) => {
        const targetId = currentUser.id;
        const next = prev.map((m) =>
          m.id === targetId || m.email === currentUser.email ? { ...m, display_name: trimmed } : m
        );
        if (typeof window !== 'undefined') {
          window.localStorage.setItem(MEMBERS_KEY, JSON.stringify(next));
        }
        return next;
      });
    },
    [authUser, currentUser.email, currentUser.id]
  );

  const permissions = useMemo(() => getRolePermissions(role), [role]);

  return {
    role,
    permissions,
    members,
    currentUser,
    loading,
    setDemoRole,
    updateCurrentUserName,
    addMember,
    updateMemberRole,
    removeMember,
    refreshMembers: loadMembers,
  };
}
