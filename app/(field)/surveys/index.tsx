import { useFieldClock } from '@/hooks/use-field-clock';
import { formatFieldTime } from '@/ui/field-tasks';
import { FieldFormScrollView, FieldKeyboardViewport } from '@/components/field-keyboard';
import { useFieldStyles } from '@/ui/theme-provider';
import { groupAssignments } from '@/utils/assignments';
import { useCallback, useEffect, useRef, useState } from 'react';
import * as Crypto from 'expo-crypto';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { createSurveyRequest, searchSurveyCustomers, type SurveyCustomerChoice } from '@/api/surveys';
import { useSession } from '@/auth/session-provider';
import { FieldIcon } from '@/components/field-icon';
import { EmptyState, FieldActionButton, FieldErrorCard, FieldHeader, LoadingCards, SectionHeading, StatusPill, SyncStatusCard } from '@/components/field-ui';
import { getSurvey, listSurveys } from '@/database/repositories/surveys';
import { useFieldI18n } from '@/i18n/use-field-i18n';
import { useSync } from '@/sync/sync-provider';
import { fieldTheme } from '@/ui/theme';
import { useFieldTheme } from '@/ui/theme-provider';
import type { MobileSurvey } from '@/types/api';

export default function SurveyListScreen() {
 const styles=useFieldStyles(base_styles);

  const createParams=useLocalSearchParams<{create?:string}>();
  const theme = useFieldTheme();
  const { profile } = useSession();
  const { t, formatDate, statusLabel } = useFieldI18n();
  const { error, revision, connectivity, syncNow } = useSync();
  const clock = useFieldClock(revision);
  const [creating, setCreating] = useState(false);
  const [surveys, setSurveys] = useState<MobileSurvey[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!profile) return;
    setSurveys(await listSurveys(profile));
    setLoading(false);
  }, [profile]);

  useFocusEffect(useCallback(() => {
    load().catch(() => setLoading(false));
  }, [load, revision]));

  useEffect(()=>{
    if(createParams.create==='1'&&profile?.user.role==='owner'&&['surveys.view','surveys.update','surveys.create','customers.view'].every(p=>profile.permissions.includes(p)))setCreating(true);
  },[createParams.create,profile]);
  if (!profile) return null;

  const canCreate = profile.user.role === 'owner' &&
    ['surveys.view', 'surveys.update', 'surveys.create', 'customers.view'].every(permission => profile.permissions.includes(permission));

  if (creating && canCreate) return <CreateSurveyForm online={connectivity === 'online'}
    onBack={() => setCreating(false)} onCreated={async id => {
      await syncNow();
      const cached = await getSurvey(profile, id);
      await load();
      setCreating(false);
      if (cached) router.push({ pathname: '/surveys/[id]', params: { id: String(id) } });
    }} />;

  const { active, today, overdue, upcoming, unscheduled } = groupAssignments(surveys, item => item.survey_date, clock.today, clock.timeZone);
  const completed = surveys.filter((survey) => survey.status === 'completed').slice(-8).reverse();

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
        <FieldHeader
          title={t('My Surveys')}
          subtitle={profile.company.display_name}
          onBack={() => router.replace('/home')}
          backLabel={t('Home')}
        />

        <View style={styles.summaryLine}>
          <Text style={[styles.summaryStrong, { color: theme.colors.primary }]}>{active.length} {t('active')}</Text>
          <Text style={styles.summaryDot}>â€¢</Text>
          <Text style={styles.summaryText}>{today.length === 1 ? t('1 survey today') : t('{count} surveys today', { count: today.length })}</Text>
        </View>

        {canCreate && <FieldActionButton label={profile.user.locale === 'en' ? 'Create survey' : 'Buat survei'}
          onPress={() => setCreating(true)} />}
        <SyncStatusCard compact onSynced={load} />
        <FieldErrorCard error={error} />

        {loading ? <LoadingCards count={3} /> : (
          <>
            <SectionHeading title={t('Today')} caption={t('Work that needs attention first.')} />
            {today.length === 0 ? (
              <EmptyState
                title={t('No survey scheduled for today')}
                message={t('Upcoming assignments remain available below and new work will appear after sync.')}
              />
            ) : today.map((survey) => (
              <SurveyCard key={survey.id} survey={survey} t={t} formatDate={formatDate} statusLabel={statusLabel} featured />
            ))}

            {overdue.length > 0 ? (
              <>
                <SectionHeading title={t('Overdue schedule')} caption={t('Past assignments that still need attention.')} />
                {overdue.map(survey => <SurveyCard key={survey.id} survey={survey} t={t} formatDate={formatDate} statusLabel={statusLabel} />)}
              </>
            ) : null}
            {upcoming.length > 0 ? (
              <>
                <SectionHeading title={t('Upcoming')} caption={t('Scheduled work after today.')} />
                {upcoming.map((survey) => (
                  <SurveyCard key={survey.id} survey={survey} t={t} formatDate={formatDate} statusLabel={statusLabel} />
                ))}
              </>
            ) : null}

            {unscheduled.length > 0 && <>
              <SectionHeading title={t('Unscheduled')} />
              {unscheduled.map(survey => <SurveyCard key={survey.id} survey={survey}
                t={t} formatDate={formatDate} statusLabel={statusLabel} />)}
            </>}

            {active.length === 0 && completed.length === 0 ? (
              <EmptyState
                title={t('No surveys assigned yet')}
                message={t('New survey assignments will appear here after they are scheduled by the office.')}
              />
            ) : null}

            {completed.length > 0 ? (
              <>
                <SectionHeading title={t('Recently Completed')} />
                <View style={styles.completedList}>
                  {completed.map((survey) => (
                    <Pressable
                      key={survey.id}
                      onPress={() => router.push({ pathname: '/surveys/[id]', params: { id: String(survey.id) } })}
                      style={({ pressed }) => [styles.completedRow, pressed && styles.cardPressed]}
                    >
                      <View style={{ flex: 1 }}>
                        <Text style={styles.number}>{survey.survey_number}</Text>
                        <Text style={styles.completedMeta}>{survey.customer?.name ?? '-'} Â· {formatDate(survey.survey_date)}</Text>
                      </View>
                      <StatusPill status="completed" label={statusLabel('completed')} />
                      <FieldIcon name="chevron-right" size={16} color={fieldTheme.colors.textSoft} />
                    </Pressable>
                  ))}
                </View>
              </>
            ) : null}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function CreateSurveyForm({ online, onBack, onCreated }: {
  online: boolean;
  onBack: () => void;
  onCreated: (id: number) => Promise<void>;
}) {
 const styles=useFieldStyles(base_styles);

  const createParams=useLocalSearchParams<{create?:string}>();
  const theme = useFieldTheme();
  const { profile } = useSession();
  const english = profile?.user.locale === 'en';
  const label = (id: string, en: string) => english ? en : id;
  const [query, setQuery] = useState('');
  const [choices, setChoices] = useState<SurveyCustomerChoice[]>([]);
  const [customer, setCustomer] = useState<SurveyCustomerChoice | null>(null);
  const [newCustomer, setNewCustomer] = useState(false);
  const [name, setName] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const canAddCustomer = profile?.permissions.includes('customers.create');
  const choosing = !customer && !newCustomer;
  const ready = Boolean(customer || (newCustomer && name.trim()));
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const retry = useRef<{ body: string; key: string } | null>(null);
  const [savedId, setSavedId] = useState<number | null>(null);
  const inputStyle = { borderWidth: 1, borderColor: theme.colors.borderStrong, backgroundColor: theme.colors.surface,
    color: theme.colors.text, borderRadius: 12, padding: 12, minHeight: 48 };

  useEffect(() => {
    if (!online || !choosing) return;
    let active = true;
    setChoices([]);
    setLoading(true);
    setError(null);
    const timer = setTimeout(() => {
      searchSurveyCustomers(query).then(result => {
        if (active) setChoices(result.customers);
      }).catch((failure: unknown) => {
        if (active) setError(failure instanceof Error ? failure.message : 'Gagal memuat pelanggan.');
      }).finally(() => { if (active) setLoading(false); });
    }, 250);
    return () => { active = false; clearTimeout(timer); };
  }, [query, online, choosing]);

  async function save() {
    if (!ready || saving || !online) return;
    setSaving(true);
    setError(null);
    try {
      let id = savedId;
      if (id === null) {
        const selection = customer ? { customer_id: customer.id }
          : { new_customer: { name: name.trim(), whatsapp: whatsapp.trim() || null } };
        const data = { ...selection, address: address.trim() || null, notes: notes.trim() || null };
        const body = JSON.stringify(data);
        if (retry.current?.body !== body) retry.current = { body, key: Crypto.randomUUID() };
        const survey = await createSurveyRequest(data, retry.current.key);
        id = survey.id;
        setSavedId(id);
      }
      await onCreated(id);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : label('Gagal menyimpan survei.', 'Could not save the survey.'));
    } finally {
      setSaving(false);
    }
  }

  return <SafeAreaView style={styles.safeArea}>
    <FieldKeyboardViewport><FieldFormScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <FieldHeader title={choosing ? label('Ukur untuk siapa?', 'Who are we measuring for?') : label('Buat survei', 'Create survey')} subtitle={label('Survei hari ini akan ditugaskan ke akun Anda.', 'Todayâ€™s survey will be assigned to you.')}
        onBack={onBack} backLabel={label('Survey Saya', 'My Surveys')} />
      {!online && <FieldErrorCard error={label('Sambungkan internet untuk membuat survei.', 'Connect to the internet to create a survey.')} />}
      {choosing ? <>
        <SectionHeading title={label('Pilih pelanggan', 'Choose customer')} caption={label('Cari berdasarkan nama pelanggan.', 'Search by customer name.')} />
        <View style={[styles.customerSearch, { borderColor: theme.colors.borderStrong, backgroundColor: theme.colors.surface }]}>
          <FieldIcon name="search" size={20} color={theme.colors.textMuted} />
          <TextInput accessibilityLabel={label('Cari pelanggan', 'Search customers')} placeholder={label('Contoh: Budi', 'Example: Alex')}
            placeholderTextColor={theme.colors.textMuted} value={query} onChangeText={setQuery} editable={online}
            maxLength={150} style={[styles.customerSearchInput, { color: theme.colors.text }]} />
          {query.length > 0 && <Pressable accessibilityRole="button" accessibilityLabel={label('Hapus pencarian', 'Clear search')}
            hitSlop={8} onPress={() => setQuery('')} style={styles.searchClear}>
            <Text style={{ color: theme.colors.primaryStrong, fontWeight: '700' }}>{label('Hapus', 'Clear')}</Text>
          </Pressable>}
        </View>
        {online && canAddCustomer && <FieldActionButton variant="secondary" label={label('+ Pelanggan baru', '+ New customer')}
          onPress={() => { setNewCustomer(true); setName(query.trim()); setAddress(''); setWhatsapp(''); setError(null); }} />}
        {online && loading && <LoadingCards count={2} />}
        {online && !loading && !error && choices.length === 0 &&
          <EmptyState title={label('Pelanggan tidak ditemukan', 'No customers found')}
            message={canAddCustomer ? label('Coba nama lain atau tambah pelanggan baru.', 'Try another name or add a new customer.')
              : label('Coba ejaan atau nama lain.', 'Try a different spelling or name.')} />}
        {online && choices.length > 0 && <View style={styles.completedList}>
          {choices.map(choice => <Pressable key={choice.id} accessibilityRole="button"
            onPress={() => { setCustomer(choice); setAddress(choice.address ?? ''); }}
            style={({ pressed }) => [styles.completedRow, pressed && styles.cardPressed]}>
            <View style={styles.customerResultText}>
              <Text style={styles.number}>{choice.name}</Text>
              {choice.address ? <Text numberOfLines={2} style={styles.completedMeta}>{choice.address}</Text> : null}
            </View>
            <FieldIcon name="chevron-right" size={18} color={theme.colors.textMuted} />
          </Pressable>)}
        </View>}
      </> : <>
        <SectionHeading title={newCustomer ? label('Pelanggan baru', 'New customer') : label('Pelanggan', 'Customer')}
          caption={customer?.name ?? label('Data pelanggan tersimpan saat survei disimpan.', 'The customer is saved with the survey.')} />
        {savedId === null && <FieldActionButton variant="secondary" label={label('Kembali ke pencarian', 'Back to search')}
          disabled={saving} onPress={() => { setCustomer(null); setNewCustomer(false); setError(null); }} />}
        {newCustomer && <>
          <Text>{label('Nama pelanggan *', 'Customer name *')}</Text>
          <TextInput accessibilityLabel={label('Nama pelanggan', 'Customer name')} value={name} onChangeText={setName}
            editable={!saving && savedId === null} maxLength={150} style={inputStyle} />
          <Text>{label('WhatsApp (opsional)', 'WhatsApp (optional)')}</Text>
          <TextInput accessibilityLabel="WhatsApp" value={whatsapp} onChangeText={setWhatsapp} keyboardType="phone-pad"
            editable={!saving && savedId === null} maxLength={30} style={inputStyle} />
        </>}
        <Text>{label('Alamat lokasi', 'Site address')}</Text>
        <TextInput accessibilityLabel={label('Alamat lokasi', 'Site address')} value={address} onChangeText={setAddress}
          editable={!saving && savedId === null} maxLength={2000} style={inputStyle} />
        <Text>{label('Catatan survei', 'Survey notes')}</Text>
        <TextInput accessibilityLabel={label('Catatan survei', 'Survey notes')} value={notes} onChangeText={setNotes}
          editable={!saving && savedId === null} maxLength={3000} style={inputStyle} multiline />
      </>}
      <FieldErrorCard error={error} />
      {!choosing && <FieldActionButton label={saving ? label('Menyimpanâ€¦', 'Savingâ€¦') : savedId ? label('Buka survei', 'Open survey') : label('Simpan survei', 'Save survey')}
        disabled={!online || !ready || saving} onPress={() => { void save(); }} />}
    </FieldFormScrollView></FieldKeyboardViewport>
  </SafeAreaView>;
}

function SurveyCard({
  survey,
  t,
  formatDate,
  statusLabel,
  featured = false,
}: {
  survey: MobileSurvey;
  t: (key: string, vars?: Record<string, string | number>) => string;
  formatDate: (value: string | null | undefined) => string;
  statusLabel: (status: string) => string;
  featured?: boolean;
}) {
 const styles=useFieldStyles(base_styles);

  const createParams=useLocalSearchParams<{create?:string}>();
  const theme = useFieldTheme();

  return (
    <Pressable
      onPress={() => router.push({ pathname: '/surveys/[id]', params: { id: String(survey.id) } })}
      style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
    >
      {featured ? <View style={[styles.cardAccent, { backgroundColor: theme.colors.primary }]} /> : null}
      <View style={styles.cardTop}>
        <View style={{ flex: 1 }}>
          <Text style={styles.number}>{survey.survey_number}</Text>
          <Text style={styles.customer}>{survey.customer?.name ?? t('Customer')}</Text>
        </View>
        <StatusPill status={survey.status} label={statusLabel(survey.status)} />
      </View>

      <View style={styles.infoRow}>
        <FieldIcon name="calendar" size={15} color={theme.colors.primary} />
        <Text style={[styles.schedule, { color: theme.colors.primary }]}>{formatDate(survey.survey_date)}{survey.scheduled_time ? ` Â· ${formatFieldTime(survey.scheduled_time)}` : ''}</Text>
      </View>
      <View style={styles.infoRowTop}>
        <FieldIcon name="map-pin" size={15} color={fieldTheme.colors.textSoft} />
        <Text numberOfLines={2} style={styles.address}>{survey.address ?? survey.customer?.address ?? t('Address not set')}</Text>
      </View>

      <View style={styles.openRow}>
        <Text style={[styles.openText, { color: theme.colors.primary }]}>{t('Open details')}</Text>
        <FieldIcon name="chevron-right" size={17} color={theme.colors.primary} />
      </View>
    </Pressable>
  );
}


const base_styles=StyleSheet.create({
  customerSearch: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 14, paddingHorizontal: 12, gap: 10 },
  customerSearchInput: { flex: 1, minHeight: 48, fontSize: 16 },
  searchClear: { minHeight: 44, justifyContent: 'center' },
  customerResultText: { flex: 1, minWidth: 0 },
  safeArea: { flex: 1, backgroundColor: fieldTheme.colors.background },
  container: { padding: 20, gap: 14, paddingBottom: 44 },
  summaryLine: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 7, marginTop: -1 },
  summaryStrong: { color: fieldTheme.colors.primary, fontWeight: '800', fontSize: 13 },
  summaryDot: { color: fieldTheme.colors.textSoft },
  summaryText: { color: fieldTheme.colors.textMuted, fontSize: 13 },
  card: { position: 'relative', overflow: 'hidden', backgroundColor: fieldTheme.colors.surface, borderWidth: 1, borderColor: fieldTheme.colors.border, borderRadius: fieldTheme.radius.lg, padding: 16, gap: 8, shadowColor: '#0F172A', shadowOpacity: 0.035, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 1 },
  cardAccent: { position: 'absolute', width: 4, left: 0, top: 0, bottom: 0 },
  cardPressed: { opacity: 0.76 },
  cardTop: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  number: { color: fieldTheme.colors.text, fontWeight: '800', fontSize: 16 },
  customer: { color: fieldTheme.colors.text, fontSize: 15, marginTop: 3 },
  infoRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  infoRowTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 7 },
  schedule: { color: fieldTheme.colors.primary, fontWeight: '700', fontSize: 13 },
  address: { flex: 1, color: fieldTheme.colors.textMuted, lineHeight: 19 },
  openRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 9, marginTop: 1, borderTopWidth: 1, borderTopColor: fieldTheme.colors.surfaceMuted },
  openText: { color: fieldTheme.colors.primary, fontWeight: '800', fontSize: 13 },
  completedList: { gap: 9 },
  completedRow: { backgroundColor: fieldTheme.colors.surface, borderWidth: 1, borderColor: fieldTheme.colors.border, borderRadius: fieldTheme.radius.md, padding: 13, flexDirection: 'row', gap: 10, alignItems: 'center' },
  completedMeta: { color: fieldTheme.colors.textMuted, fontSize: 12, marginTop: 3 },
});
