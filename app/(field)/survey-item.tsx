import { FieldFormScrollView, FieldKeyboardViewport } from '@/components/field-keyboard';
import * as Crypto from 'expo-crypto';
import { SurveyPhotoGallery } from '@/components/survey-photo-gallery';
import { ensureCameraPermission } from '@/permissions/field-permissions';
import { measurementArea } from '@/ui/measurement-preview';
import { useReducedMotion } from '@/ui/use-reduced-motion';
import { useFieldStyles } from '@/ui/theme-provider';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { Alert, FlatList, Modal, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSession } from '@/auth/session-provider';
import { ProductThumbnail } from '@/components/product-thumbnail';
import { FieldIcon } from '@/components/field-icon';
import { captureSurveyPhotoLocal, removeSurveyPhoto } from '@/surveys/photos';
import { FieldActionButton, FieldHeader, LoadingCards } from '@/components/field-ui';
import { listProducts } from '@/database/repositories/products';
import { getSurvey } from '@/database/repositories/surveys';
import { useFieldI18n } from '@/i18n/use-field-i18n';
import { saveSurveyItemLocal } from '@/surveys/actions';
import { useSync } from '@/sync/sync-provider';
import { fieldTheme } from '@/ui/theme';
import { useFieldTheme } from '@/ui/theme-provider';
import type { MobileProduct, MobileSurvey } from '@/types/api';

export default function SurveyItemScreen() {
 const styles=useFieldStyles(base_styles);
 const reduced=useReducedMotion();

  const theme = useFieldTheme();
  const params = useLocalSearchParams<{ surveyId: string; itemUuid?: string }>();
  const surveyId = Number(params.surveyId);
  const itemUuid = params.itemUuid ? String(params.itemUuid) : null;
  const { profile } = useSession();
  const { t, businessLabel } = useFieldI18n();
  const { connectivity, syncNow, revision } = useSync();
  const [survey, setSurvey] = useState<MobileSurvey | null>(null);
  const [products, setProducts] = useState<MobileProduct[]>([]);
  const [productId, setProductId] = useState<number | null>(null);
  const [custom, setCustom] = useState(false);
  const [customName, setCustomName] = useState('');
  const [billingUnit, setBillingUnit] = useState('unit');
  const [volume, setVolume] = useState('');
  const [productPickerOpen, setProductPickerOpen] = useState(false);
  const [productQuery, setProductQuery] = useState('');
  const [measurements, setMeasurements] = useState<Record<string, string>>({});

  const [quantity, setQuantity] = useState('1');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const draftUuid = useRef(Crypto.randomUUID());

  const load = useCallback(async () => {
    if (!profile) return;
    const [nextSurvey, nextProducts] = await Promise.all([getSurvey(profile, surveyId), listProducts(profile.company.id)]);
    setSurvey(nextSurvey);
    setProducts(nextProducts);

    if (!itemUuid && profile.company.workflow_mode !== 'advanced') setCustom(true);
    if (nextSurvey && itemUuid) {
      const item = nextSurvey.items.find((candidate) => candidate.mobile_uuid === itemUuid);
      if (item) {
        setProductId(item.product_id);
        setCustom(item.product_id === null);
        setCustomName(item.product_id === null ? item.product_name : '');
        setBillingUnit(item.billing_unit ?? 'unit');
        setVolume(item.volume === null ? '' : String(item.volume));
        setMeasurements(Object.fromEntries(Object.entries(item.measurements).map(([key, value]) => [key, String(value)])));
        setQuantity(String(item.quantity));
        setNotes(item.notes ?? '');
      }
    }
  }, [profile, surveyId, itemUuid]);

  useEffect(() => {
    load().catch((e) => setError(e instanceof Error ? e.message : t('Failed to load form.')));
  }, [load, t]);

  useEffect(() => {
    let active = true;
    if (profile) getSurvey(profile, surveyId).then(value => { if (active && value) setSurvey(value); }).catch(() => undefined);
    return () => { active = false; };
  }, [profile, surveyId, revision]);

  const product = useMemo(() => products.find((item) => item.id === productId) ?? null, [products, productId]);
  const filteredProducts = useMemo(() => {
    const query = productQuery.trim().toLocaleLowerCase();
    if (!query) return products;
    return products.filter((candidate) => [candidate.name, candidate.code, candidate.category, candidate.billing_unit]
      .filter(Boolean)
      .some((value) => String(value).toLocaleLowerCase().includes(query)));
  }, [products, productQuery]);

  if (!profile || !survey) {
    return <SafeAreaView style={styles.safeArea}><View style={styles.loadingWrap}><LoadingCards count={2} /></View></SafeAreaView>;
  }

  const area=measurementArea(product,measurements,quantity);
  const currentProfile = profile;
  const currentSurvey = survey;

  async function save() {
    if (saving || photoBusy) return;
    setError(null);
    if (!product && !custom) { setError(t('Select a product first.')); return; }
    if (custom && !customName.trim()) { setError(t('Custom item name is required.')); return; }
    if (custom && !billingUnit.trim()) { setError(t('Billing unit is required.')); return; }
    const qty = Number(quantity);
    if (!Number.isInteger(qty) || qty < 1) { setError(t('Quantity must be at least 1.')); return; }

    const normalized: Record<string, string | number> = {};
    for (const field of product?.measurement_schema ?? []) {
      const raw = (measurements[field.key] ?? '').trim();
      const visibleLabel = businessLabel(field.label);
      if (field.required && raw === '') { setError(t('{field} is required.', { field: visibleLabel })); return; }
      if (raw === '') continue;
      if (field.type === 'number') {
        const value = Number(raw.replace(',', '.'));
        if (!Number.isFinite(value)) { setError(t('{field} must be a number.', { field: visibleLabel })); return; }
        normalized[field.key] = value;
      } else {
        normalized[field.key] = raw;
      }
    }
    if (custom) {
      for (const key of ['width_mm', 'height_mm']) {
        const raw = (measurements[key] ?? '').trim();
        if (raw === '') continue;
        const value = Number(raw.replace(',', '.'));
        if (!Number.isFinite(value) || value < 0) { setError(t('Custom measurements must be positive numbers.')); return; }
        normalized[key] = value;
      }
    }
    const customVolume = volume.trim() === '' ? null : Number(volume.replace(',', '.'));
    if (custom && customVolume !== null && (!Number.isFinite(customVolume) || customVolume < 0)) { setError(t('Volume must be a positive number.')); return; }

    setSaving(true);
    try {
      await saveSurveyItemLocal(currentProfile, currentSurvey, product, {
        localUuid: itemUuid ?? draftUuid.current,
        measurements: normalized,
        quantity: qty,
        notes: notes.trim() || null,
        productName: custom ? customName.trim() : undefined,
        billingUnit: custom ? billingUnit.trim() : undefined,
        volume: custom ? customVolume : null,
      });
      if (connectivity === 'online') await syncNow();
      router.back();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : t('Failed to save item.'));
    } finally {
      setSaving(false);
    }
  }

  async function capturePhoto() {
    if (photoBusy || saving) return;
    setPhotoBusy(true); setError(null);
    try {
      if (!await ensureCameraPermission(t)) return;
      await captureSurveyPhotoLocal(currentProfile, currentSurvey);
      const fresh = await getSurvey(currentProfile, surveyId);
      if (fresh) setSurvey(fresh);
    } catch (error) { setError(error instanceof Error ? error.message : 'Foto belum tersimpan.'); }
    finally { setPhotoBusy(false); }
  }

  function deletePhoto(key: string) {
    const english = currentProfile.user.locale === 'en';
    Alert.alert(english ? 'Delete this photo?' : 'Hapus foto ini?',
      english ? 'Only this photo will be removed. Measurements and other photos stay unchanged. Deletion syncs when online.'
        : 'Hanya foto ini yang dihapus. Ukuran dan foto lain tetap tersimpan. Penghapusan disinkronkan saat online.', [
      { text: english ? 'Cancel' : 'Batal', style: 'cancel' },
      { text: english ? 'Delete photo' : 'Hapus foto', style: 'destructive', onPress: () => { void (async () => {
        setPhotoBusy(true); setError(null);
        try {
          await removeSurveyPhoto(currentProfile, surveyId, key);
          const fresh = await getSurvey(currentProfile, surveyId); if (fresh) setSurvey(fresh);
          if (connectivity === 'online') await syncNow();
        } catch (error) { setError(error instanceof Error ? error.message : 'Foto belum dihapus.'); }
        finally { setPhotoBusy(false); }
      })(); } },
    ]);
  }

  function selectProduct(next: MobileProduct) {
    setCustom(false);
    setProductId(next.id);
    if (!itemUuid) setMeasurements({});
    setProductQuery('');
    setProductPickerOpen(false);
  }

  function selectCustom() {
    setProductId(null);
    setCustom(true);
    if (!itemUuid) setMeasurements({});
    setProductPickerOpen(false);
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <FieldKeyboardViewport>
        <FieldFormScrollView
          contentContainerStyle={styles.container}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
        >
          <FieldHeader
            eyebrow={t('MEASUREMENT')}
            title={itemUuid ? t('Edit Item') : profile.user.locale === 'en' ? 'Record measurements' : 'Catat ukuran'}
            subtitle={`${survey.survey_number} · ${survey.customer?.name ?? '-'}`}
            onBack={() => router.back()}
            backLabel={t('My Surveys')}
          />

          <View style={styles.card}>
            <Text style={styles.cardTitle}>{t('Product')}</Text>
            {custom ? (
              <Pressable disabled={saving} onPress={() => setProductPickerOpen(true)} style={styles.chooseProductButton}>
                <View style={{ flex: 1 }}><Text style={styles.chooseProductTitle}>{t('Custom item')}</Text><Text style={styles.chooseProductHint}>{t('No Product Master needed')}</Text></View>
                <Text style={[styles.changeProductText, { color: theme.colors.primary }]}>{t('Change product')}</Text>
              </Pressable>
            ) : product ? (
              <View style={styles.selectedProductCard}><ProductThumbnail uri={product.image_url} name={product.name}/>
                <View style={{ flex: 1 }}>
                  <Text style={styles.selectedProductName}>{product.name}</Text>
                  <Text style={styles.productMeta}>{[product.code, product.category ?? product.billing_unit].filter(Boolean).join(' · ')}</Text>
                </View>
                <Pressable disabled={saving} onPress={() => setProductPickerOpen(true)} style={styles.changeProductButton}>
                  <Text style={[styles.changeProductText, { color: theme.colors.primary }]}>{t('Change product')}</Text>
                </Pressable>
              </View>
            ) : (
              <Pressable onPress={() => setProductPickerOpen(true)} style={styles.chooseProductButton}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.chooseProductTitle}>{t('Choose product')}</Text>
                  <Text style={styles.chooseProductHint}>{t('Search by product name or code')}</Text>
                </View>
                <Text style={[styles.chooseProductArrow, { color: theme.colors.primary }]}>→</Text>
              </Pressable>
            )}
            <Pressable onPress={selectCustom} style={styles.chooseProductButton}><Text style={[styles.chooseProductTitle, { color: theme.colors.primary }]}>{t('Use custom item instead')}</Text></Pressable>
          </View>

          {product || custom ? (
            <View style={styles.card}>
              <Text style={styles.cardTitle}>{profile.user.locale==='en'?'Opening measurements':'Ukuran bukaan'}</Text><Text style={styles.muted}>{profile.user.locale==='en'?'Measure inside the frame. Check the unit beside each field.':'Ukur sisi dalam kusen. Perhatikan satuan di setiap kolom.'}</Text>
              {product && product.measurement_schema.length === 0 ? <Text style={styles.muted}>{t('This product does not require measurement attributes.')}</Text> : null}
              {custom ? <>
                <View style={styles.field}><Text style={styles.label}>{t('Custom item name')} *</Text><TextInput value={customName} onChangeText={setCustomName} style={styles.input} /></View>
                {(['width_mm', 'height_mm'] as const).map((key) => <View key={key} style={styles.field}><Text style={styles.label}>{t(key === 'width_mm' ? 'Width (mm)' : 'Height (mm)')}</Text><TextInput value={measurements[key] ?? ''} onChangeText={value => setMeasurements(current => ({...current, [key]: value}))} keyboardType="decimal-pad" style={styles.input}/></View>)}
                <View style={styles.field}><Text style={styles.label}>{t('Billing unit')} *</Text><TextInput value={billingUnit} onChangeText={setBillingUnit} style={styles.input} /></View>
                <View style={styles.field}><Text style={styles.label}>{t('Total volume (optional)')}</Text><TextInput value={volume} onChangeText={setVolume} keyboardType="decimal-pad" style={styles.input} /></View>
                <Text style={styles.muted}>{t('Price and materials are reviewed when preparing the quotation.')}</Text>
              </> : null}
              <View style={styles.measureGrid}>{(product?.measurement_schema ?? []).map((field) => {
                const visibleLabel = businessLabel(field.label);
                return (
                  <View key={field.key} style={[styles.field,styles.measureField]}>
                    <Text style={styles.label}>{visibleLabel}{field.required ? ' *' : ''}{field.unit ? ` (${field.unit})` : ''}</Text>
                    <TextInput
                      value={measurements[field.key] ?? ''}
                      onChangeText={(value) => setMeasurements((current) => ({ ...current, [field.key]: value }))}
                      keyboardType={field.type === 'number' ? 'decimal-pad' : 'default'}
                      placeholder={field.type === 'number' ? '0' : visibleLabel}
                      placeholderTextColor={fieldTheme.colors.textSoft}
                      style={styles.input}
                    />
                  </View>
                );
              })}</View>

              <View style={styles.field}>
                <Text style={styles.label}>{t('Quantity')} *</Text>
                <View style={styles.quantityRow}><Pressable accessibilityRole="button" accessibilityLabel={profile.user.locale==='en'?'Reduce quantity':'Kurangi jumlah'} disabled={Number(quantity)<=1||saving} onPress={()=>setQuantity(String(Math.max(1,Number(quantity||1)-1)))} style={styles.stepButton}><Text style={styles.stepText}>−</Text></Pressable><TextInput accessibilityLabel={t('Quantity')} value={quantity} onChangeText={setQuantity} keyboardType="number-pad" style={[styles.input,{flex:1,textAlign:'center'}]}/><Pressable accessibilityRole="button" accessibilityLabel={profile.user.locale==='en'?'Increase quantity':'Tambah jumlah'} disabled={saving} onPress={()=>setQuantity(String(Number(quantity||0)+1))} style={styles.stepButton}><Text style={styles.stepText}>+</Text></Pressable></View>
              </View>
              {area!==null&&<View style={[styles.photoRow,{backgroundColor:theme.colors.warningSoft,padding:12,borderRadius:8,borderTopWidth:0}]}><FieldIcon name="info" color={theme.colors.warning}/><Text style={[styles.label,{color:theme.colors.text}]}>{profile.user.locale==='en'?'Calculated area':'Luas terhitung'} {area.toLocaleString(profile.user.locale==='en'?'en-GB':'id-ID',{maximumFractionDigits:3})} m²</Text></View>}
              <View style={styles.photoRow}>
                <View style={{ flex: 1 }}><Text style={styles.label}>{profile.user.locale === 'en' ? 'Survey photos' : 'Foto survei'}</Text>
                  <Text style={styles.muted}>{survey.photos.length} {profile.user.locale === 'en' ? 'photos � shared across this survey' : 'foto � bersama untuk survei ini'}</Text></View>
                <FieldActionButton compact fullWidth={false} icon="camera" variant="secondary" disabled={saving || photoBusy}
                  label={photoBusy ? (profile.user.locale === 'en' ? 'Processing�' : 'Memproses�') : (profile.user.locale === 'en' ? 'Add photo' : 'Tambah foto')} onPress={capturePhoto} />
              </View>
              <Text style={styles.muted}>{profile.user.locale === 'en' ? 'Photos are saved immediately, separately from measurements. Delete any photo you do not need below.' : 'Foto langsung tersimpan, terpisah dari ukuran item. Hapus foto yang tidak digunakan di bawah ini.'}</Text>
              <SurveyPhotoGallery photos={survey.photos} english={profile.user.locale === 'en'} busy={saving || photoBusy}
                editable={['in_progress', 'completed'].includes(survey.status)} onRemove={deletePhoto} />
              <View style={styles.field}>
                <Text style={styles.label}>{t('Notes')}</Text>
                <TextInput value={notes} onChangeText={setNotes} multiline numberOfLines={3} placeholder={t('Measurement notes')} placeholderTextColor={fieldTheme.colors.textSoft} style={[styles.input, styles.textarea]} />
              </View>
            </View>
          ) : null}



        </FieldFormScrollView>
        <View style={styles.saveDock}>{error&&<Text accessibilityRole="alert" style={styles.errorText}>{error}</Text>}<FieldActionButton onPress={save} disabled={saving || photoBusy || (!product && !custom)} label={saving ? t('Saving…') : t('Save Measurement')} /><Text style={styles.saveHint}>{profile.user.locale==='en'?'Saved on this device first':'Disimpan di perangkat terlebih dahulu'}</Text></View>
      </FieldKeyboardViewport>

        <Modal visible={productPickerOpen} animationType={reduced===false?"fade":"none"} presentationStyle="pageSheet" onRequestClose={() => setProductPickerOpen(false)}>
          <SafeAreaView style={styles.pickerSafeArea}><FieldKeyboardViewport>
            <View style={styles.pickerHeader}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.pickerEyebrow, { color: theme.colors.primary }]}>{t('PRODUCT')}</Text>
                <Text style={styles.pickerTitle}>{t('Select Product')}</Text>
                <Text style={styles.pickerSubtitle}>{t('{count} products available offline', { count: products.length })}</Text>
              </View>
              <Pressable onPress={() => setProductPickerOpen(false)} hitSlop={8} style={styles.pickerClose}>
                <Text style={styles.pickerCloseText}>×</Text>
              </Pressable>
            </View>

            <View style={styles.searchWrap}>
              <Text style={styles.searchIcon}>⌕</Text>
              <TextInput
                autoFocus
                value={productQuery}
                onChangeText={setProductQuery}
                placeholder={t('Search product name or code')}
                placeholderTextColor={fieldTheme.colors.textSoft}
                returnKeyType="search"
                autoCapitalize="none"
                autoCorrect={false}
                style={styles.searchInput}
              />
              {productQuery ? (
                <Pressable onPress={() => setProductQuery('')} hitSlop={8} style={styles.searchClear}>
                  <Text style={styles.searchClearText}>×</Text>
                </Pressable>
              ) : null}
            </View>

            <FlatList
              data={filteredProducts}
              keyExtractor={(candidate) => String(candidate.id)}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.productList}
              initialNumToRender={14}
              maxToRenderPerBatch={16}
              windowSize={7}
              renderItem={({ item: candidate }) => (
                <Pressable onPress={() => selectProduct(candidate)} style={({ pressed }) => [styles.productOption, candidate.id === productId && styles.productSelected, candidate.id === productId && { borderColor: theme.colors.primary, backgroundColor: theme.colors.primarySoft }, pressed && styles.productPressed]}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.productName, candidate.id === productId && styles.productNameSelected, candidate.id === productId && { color: theme.colors.primary }]}>{candidate.name}</Text>
                    <Text style={styles.productMeta}>{[candidate.code, candidate.category ?? candidate.billing_unit].filter(Boolean).join(' · ')}</Text>
                  </View>
                  {candidate.id === productId ? <Text style={[styles.productCheck, { color: theme.colors.primary }]}>✓</Text> : <Text style={styles.productArrow}>→</Text>}
                </Pressable>
              )}
              ListEmptyComponent={
                <View style={styles.productEmpty}>
                  <Text style={styles.productEmptyTitle}>{t('Product not found')}</Text>
                  <Text style={styles.productEmptyText}>{t('Try another product name or code. The search works from the product data already stored on this device.')}</Text>
                </View>
              }
            />
          </FieldKeyboardViewport></SafeAreaView>
        </Modal>
    </SafeAreaView>
  );
}

const base_styles=StyleSheet.create({
  measureGrid:{flexDirection:'row',flexWrap:'wrap',gap:12},measureField:{flexGrow:1,flexBasis:'45%',minWidth:130},quantityRow:{flexDirection:'row',gap:8},stepButton:{width:48,minHeight:48,alignItems:'center',justifyContent:'center',borderWidth:1,borderColor:fieldTheme.colors.borderStrong,borderRadius:9},stepText:{fontSize:23,color:fieldTheme.colors.text},photoRow:{flexDirection:'row',alignItems:'center',gap:12,borderTopWidth:1,borderTopColor:fieldTheme.colors.border,paddingTop:16},saveDock:{paddingHorizontal:20,paddingTop:12,paddingBottom:12,borderTopWidth:1,borderTopColor:fieldTheme.colors.border,backgroundColor:fieldTheme.colors.background,gap:6},saveHint:{fontSize:12,color:fieldTheme.colors.textMuted,textAlign:'center'},
  safeArea: { flex: 1, backgroundColor: fieldTheme.colors.background },
  loadingWrap: { flex: 1, padding: 20, justifyContent: 'center' },
  container: { padding: 20, gap: 20, paddingBottom: 24, width:'100%',maxWidth:680,alignSelf:'center' },
  card: { borderBottomWidth:1,borderColor:fieldTheme.colors.border,paddingBottom:20,gap:14 },
  cardTitle: { color: fieldTheme.colors.text, fontSize: 17, fontWeight: '800' },
  selectedProductCard: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderColor: fieldTheme.colors.primaryBorder, backgroundColor: fieldTheme.colors.primarySoft, borderRadius: fieldTheme.radius.md, padding: 13 },
  selectedProductName: { color: fieldTheme.colors.text, fontWeight: '800', fontSize: 15 },
  changeProductButton: { minHeight: 38, justifyContent: 'center', paddingHorizontal: 10 },
  changeProductText: { color: fieldTheme.colors.primary, fontWeight: '800', fontSize: 12 },
  chooseProductButton: { minHeight: 62, flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderColor: fieldTheme.colors.borderStrong, borderRadius: fieldTheme.radius.md, paddingHorizontal: 14, paddingVertical: 10 },
  chooseProductTitle: { color: fieldTheme.colors.text, fontWeight: '800', fontSize: 15 },
  chooseProductHint: { color: fieldTheme.colors.textMuted, fontSize: 12, marginTop: 3 },
  chooseProductArrow: { color: fieldTheme.colors.primary, fontSize: 20, fontWeight: '800' },
  productOption: { minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderColor: fieldTheme.colors.border, borderRadius: fieldTheme.radius.md, backgroundColor: fieldTheme.colors.surface, paddingHorizontal: 14, paddingVertical: 11 },
  productSelected: { borderColor: fieldTheme.colors.primary, backgroundColor: fieldTheme.colors.primarySoft },
  productPressed: { opacity: 0.72 },
  productName: { color: fieldTheme.colors.text, fontWeight: '700', fontSize: 15 },
  productNameSelected: { color: fieldTheme.colors.primary },
  productMeta: { color: fieldTheme.colors.textMuted, fontSize: 12, marginTop: 3 },
  productCheck: { color: fieldTheme.colors.primary, fontSize: 18, fontWeight: '900' },
  productArrow: { color: fieldTheme.colors.textSoft, fontSize: 18, fontWeight: '800' },
  field: { gap: 6 },
  label: { color: fieldTheme.colors.text, fontWeight: '700', fontSize: 13 },
  input: { minHeight: 48, borderWidth: 1, borderColor: fieldTheme.colors.borderStrong, borderRadius: fieldTheme.radius.md, paddingHorizontal: 13, fontSize: 16, color: fieldTheme.colors.text, backgroundColor: fieldTheme.colors.surface },
  textarea: { minHeight: 88, textAlignVertical: 'top', paddingTop: 12 },
  muted: { color: fieldTheme.colors.textMuted, lineHeight: 20 },
  errorCard: { backgroundColor: fieldTheme.colors.dangerSoft, borderColor: fieldTheme.colors.dangerBorder, borderWidth: 1, borderRadius: fieldTheme.radius.md, padding: 12 },
  errorText: { color: fieldTheme.colors.danger, lineHeight: 20 },
  disabled: { opacity: 0.5 },
  pickerSafeArea: { flex: 1, backgroundColor: fieldTheme.colors.background },
  pickerHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: 16, paddingHorizontal: 20, paddingTop: 12, paddingBottom: 14 },
  pickerEyebrow: { color: fieldTheme.colors.primary, fontWeight: '900', fontSize: 11, letterSpacing: 1.35 },
  pickerTitle: { color: fieldTheme.colors.text, fontSize: 25, fontWeight: '800', marginTop: 3 },
  pickerSubtitle: { color: fieldTheme.colors.textMuted, fontSize: 12, marginTop: 3 },
  pickerClose: { width: 40, height: 40, borderRadius: 20, borderWidth: 1, borderColor: fieldTheme.colors.border, backgroundColor: fieldTheme.colors.surface, alignItems: 'center', justifyContent: 'center' },
  pickerCloseText: { color: fieldTheme.colors.textMuted, fontSize: 25, lineHeight: 26 },
  searchWrap: { minHeight: 50, marginHorizontal: 20, marginBottom: 12, flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderColor: fieldTheme.colors.borderStrong, borderRadius: fieldTheme.radius.md, backgroundColor: fieldTheme.colors.surface, paddingHorizontal: 13 },
  searchIcon: { color: fieldTheme.colors.textMuted, fontSize: 20 },
  searchInput: { flex: 1, minHeight: 48, color: fieldTheme.colors.text, fontSize: 16 },
  searchClear: { width: 30, height: 30, borderRadius: 15, backgroundColor: fieldTheme.colors.surfaceMuted, alignItems: 'center', justifyContent: 'center' },
  searchClearText: { color: fieldTheme.colors.textMuted, fontSize: 20, lineHeight: 21 },
  productList: { paddingHorizontal: 20, paddingBottom: 32, gap: 8, flexGrow: 1 },
  productEmpty: { flex: 1, minHeight: 220, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 26, gap: 7 },
  productEmptyTitle: { color: fieldTheme.colors.text, fontWeight: '800', fontSize: 17, textAlign: 'center' },
  productEmptyText: { color: fieldTheme.colors.textMuted, lineHeight: 20, textAlign: 'center' },
});
