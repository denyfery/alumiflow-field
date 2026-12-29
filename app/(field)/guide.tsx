import { FieldPageHeading } from '@/components/field-page-heading';
import { FieldFormScrollView, FieldKeyboardViewport } from '@/components/field-keyboard';
import { useMemo, useState, useEffect, useRef } from 'react';
import { router } from 'expo-router';
import { Animated, Easing, Keyboard, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSession } from '@/auth/session-provider';
import { useFieldI18n } from '@/i18n/use-field-i18n';
import { FieldIcon } from '@/components/field-icon';
import { FieldActionButton } from '@/components/field-ui';
import { guideArticles, findGuideArticles, type GuideArticle, type GuideCategory } from '@/support/field-guide';
import { useFieldStyles, useFieldTheme } from '@/ui/theme-provider';
import { useReducedMotion } from '@/ui/use-reduced-motion';
import { fieldTheme as f } from '@/ui/theme';

export default function GuideScreen() {
  const styles = useFieldStyles(sheet);
  const theme = useFieldTheme();
  const { profile } = useSession();
  const { locale } = useFieldI18n();
  const en = locale === 'en';
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<GuideCategory>('all');
  const [openId, setOpenId] = useState<string | null>(null);
  const workspaces = profile?.workspaces ?? [];
  const articles = useMemo(() => findGuideArticles(guideArticles, workspaces, query, category, locale), [workspaces, query, category, locale]);
  const featured = category === 'all' && !query.trim() ? articles.find(a => a.id === 'start') : undefined;
  const rows = articles.filter(a => a !== featured);
  const filters: { id: GuideCategory; label: string }[] = [
    { id: 'all', label: en ? 'All' : 'Semua' },
    { id: 'start', label: en ? 'Getting started' : 'Mulai' },
    ...(workspaces.includes('surveys') ? [{ id: 'survey' as const, label: en ? 'Survey' : 'Survei' }] : []),
    ...(workspaces.includes('installations') ? [{ id: 'installation' as const, label: en ? 'Installation' : 'Pemasangan' }] : []),
    { id: 'offline', label: 'Offline' },
  ];

  function reset() { setQuery(''); setCategory('all'); setOpenId(null); Keyboard.dismiss(); }

  return <SafeAreaView edges={['top', 'left', 'right']} style={styles.safe}>
    <FieldKeyboardViewport><FieldFormScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
      <View style={styles.header}><FieldPageHeading title={en ? 'Guide' : 'Panduan'} /></View>

      <View style={styles.search}>
        <FieldIcon name="search" color={theme.colors.textMuted}/>
        <TextInput accessibilityLabel={en ? 'Search field guides' : 'Cari panduan lapangan'} value={query} onChangeText={text => {setQuery(text); setOpenId(null);}}
          placeholder={en ? 'Search photos, measurements, offline…' : 'Cari foto, ukuran, offline…'} placeholderTextColor={theme.colors.textSoft}
          autoCorrect={false} returnKeyType="search" onSubmitEditing={Keyboard.dismiss} style={[styles.searchInput, { color: theme.colors.text }]}/>
        {query.length > 0 && <Pressable accessibilityRole="button" accessibilityLabel={en ? 'Clear search' : 'Hapus pencarian'} onPress={() => setQuery('')} style={styles.clear}><Text style={styles.clearText}>×</Text></Pressable>}
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters} keyboardShouldPersistTaps="handled">
        {filters.map(filter => <Pressable key={filter.id} accessibilityRole="button" accessibilityState={{ selected: category === filter.id }}
          onPress={() => { setCategory(filter.id); setOpenId(null); }} style={({pressed}) => [styles.filter, category === filter.id && styles.filterSelected, pressed && styles.pressed]}>
          <Text style={[styles.filterText, category === filter.id && { color: theme.colors.primary }]}>{filter.label}</Text>
        </Pressable>)}
      </ScrollView>

      {featured && <GuideTopic article={featured} locale={locale} featured open={openId === featured.id} onToggle={() => setOpenId(openId === featured.id ? null : featured.id)}/>}

      <View style={styles.sectionHeader}>
        <Text accessibilityRole="header" style={styles.sectionTitle}>{query.trim() ? (en ? 'Search results' : 'Hasil pencarian') : (en ? 'Browse guides' : 'Jelajahi panduan')}</Text>
        <Text style={styles.count}>{rows.length} {en ? 'topics' : 'topik'}</Text>
      </View>
      {rows.map(article => <GuideTopic key={article.id} article={article} locale={locale} open={openId === article.id} onToggle={() => setOpenId(openId === article.id ? null : article.id)}/>)}

      {articles.length === 0 && <View style={styles.empty}>
        <FieldIcon name="search" size={27} color={theme.colors.primary}/>
        <Text style={styles.emptyTitle}>{en ? 'Try another word' : 'Coba kata lain, ya'}</Text>
        <Text style={styles.intro}>{en ? 'Try photos, measurements or offline, or choose another category.' : 'Coba foto, ukuran, atau offline. Bisa juga pilih kategori lain.'}</Text>
        <FieldActionButton variant="secondary" label={en ? 'Reset search' : 'Atur ulang pencarian'} onPress={reset}/>
      </View>}

      <View style={styles.footer}><FieldIcon name="cloud" color={theme.colors.primary} size={18}/><Text style={styles.footerText}>{en ? 'These guides are also available offline.' : 'Panduan ini tetap bisa dibaca tanpa internet.'}</Text></View>
    </FieldFormScrollView></FieldKeyboardViewport>
  </SafeAreaView>;
}

function GuideTopic({ article, locale, open, onToggle, featured = false }: { article: GuideArticle; locale: 'id' | 'en'; open: boolean; onToggle: () => void; featured?: boolean }) {
  const styles = useFieldStyles(sheet);
  const theme = useFieldTheme();
  const reduced = useReducedMotion();
  const progress = useRef(new Animated.Value(open ? 1 : 0)).current;
  useEffect(() => {
    if (reduced !== false) { progress.setValue(open ? 1 : 0); return; }
    const animation = Animated.timing(progress, {toValue:open ? 1 : 0,duration:180,easing:Easing.out(Easing.cubic),useNativeDriver:true});
    animation.start();
    return () => animation.stop();
  }, [open, reduced, progress]);
  const en = locale === 'en';

  return <View style={[styles.topic, featured && styles.featured, open && styles.openTopic]}>
    <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} accessibilityLabel={article.title[locale]} onPress={onToggle}
      style={({pressed}) => [styles.topicHeader, pressed && styles.pressed]}>
      <View style={[styles.topicIcon, featured && styles.featuredIcon]}><FieldIcon name={article.icon} color={theme.colors.primary} size={22}/></View>
      <View style={styles.topicCopy}>
        {featured && <Text style={styles.startLabel}>{en ? 'START HERE' : 'MULAI DARI SINI'}</Text>}
        <Text style={styles.topicTitle}>{article.title[locale]}</Text>
        <Text style={styles.summary}>{article.summary[locale]}</Text>
        <Text style={styles.stepCount}>{article.steps.length} {en ? 'short steps' : 'langkah singkat'}</Text>
      </View>
      <Animated.View style={{transform:[{rotate:progress.interpolate({inputRange:[0,1],outputRange:['0deg','90deg']})}]}}><FieldIcon name="chevron-right" size={18} color={theme.colors.textMuted}/></Animated.View>
    </Pressable>
    {open && <Animated.View style={[styles.articleBody,{opacity:progress,transform:[{translateY:progress.interpolate({inputRange:[0,1],outputRange:[4,0]})}]}]}>
      {article.steps.map((step,index) => <View key={index} style={styles.step}>
        <View style={styles.number}><Text style={styles.numberText}>{index + 1}</Text></View>
        <View style={styles.stepCopy}><Text style={styles.stepTitle}>{step.title[locale]}</Text><Text style={styles.stepBody}>{step.body[locale]}</Text></View>
      </View>)}
      {article.note && <View style={styles.note}><FieldIcon name="info" size={18} color={theme.colors.primary}/><Text style={styles.noteText}>{article.note[locale]}</Text></View>}
      <FieldActionButton variant="secondary" icon="arrow-right" label={article.action.label[locale]} onPress={() => {Keyboard.dismiss(); router.push(article.action.route);}}/>
    </Animated.View>}
  </View>;
}

const sheet = StyleSheet.create({
  safe:{flex:1,backgroundColor:f.colors.background},
  body:{paddingHorizontal:20,paddingTop:4,paddingBottom:28,width:'100%',maxWidth:680,alignSelf:'center'},
  header:{marginBottom:14},intro:{fontSize:15,lineHeight:23,color:f.colors.textMuted},
  search:{minHeight:54,flexDirection:'row',alignItems:'center',gap:10,paddingLeft:14,borderWidth:1,borderColor:f.colors.borderStrong,borderRadius:11,backgroundColor:f.colors.surface},
  searchInput:{flex:1,minWidth:0,minHeight:52,fontSize:15,paddingVertical:10},clear:{minWidth:48,minHeight:48,alignItems:'center',justifyContent:'center'},clearText:{fontSize:25,color:f.colors.textMuted},
  filters:{gap:8,paddingVertical:16},filter:{minHeight:46,paddingHorizontal:15,borderRadius:9,borderWidth:1,borderColor:f.colors.border,justifyContent:'center'},
  filterSelected:{backgroundColor:f.colors.primarySoft,borderColor:f.colors.primaryBorder},filterText:{fontSize:14,fontWeight:'700',color:f.colors.textMuted},
  sectionHeader:{marginTop:24,marginBottom:4,flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:12},sectionTitle:{fontSize:19,fontWeight:'800',color:f.colors.text},count:{fontSize:12,color:f.colors.textMuted},
  topic:{borderBottomWidth:1,borderBottomColor:f.colors.border},featured:{borderWidth:1,borderColor:f.colors.primaryBorder,borderRadius:12,backgroundColor:f.colors.surface,paddingHorizontal:14},
  openTopic:{borderBottomColor:f.colors.primaryBorder},topicHeader:{paddingVertical:18,flexDirection:'row',alignItems:'center',gap:12},
  topicIcon:{width:36,height:40,alignItems:'center',justifyContent:'center'},featuredIcon:{backgroundColor:f.colors.primarySoft,borderRadius:9},
  topicCopy:{flex:1,minWidth:0,gap:5},startLabel:{fontSize:10,fontWeight:'800',letterSpacing:1.2,color:f.colors.primary},topicTitle:{fontSize:17,fontWeight:'700',lineHeight:23,color:f.colors.text},
  summary:{fontSize:13,lineHeight:20,color:f.colors.textMuted},stepCount:{fontSize:11,color:f.colors.textSoft,marginTop:2},
  articleBody:{paddingBottom:20,gap:18},step:{flexDirection:'row',gap:12},number:{width:28,height:28,borderRadius:8,borderWidth:1,borderColor:f.colors.primaryBorder,alignItems:'center',justifyContent:'center',backgroundColor:f.colors.primarySoft},numberText:{fontSize:13,fontWeight:'800',color:f.colors.primary},
  stepCopy:{flex:1,minWidth:0,gap:5},stepTitle:{fontSize:15,fontWeight:'800',lineHeight:22,color:f.colors.text},stepBody:{fontSize:15,lineHeight:24,color:f.colors.textMuted},note:{flexDirection:'row',alignItems:'flex-start',gap:9,backgroundColor:f.colors.primarySoft,borderRadius:9,padding:12},noteText:{flex:1,fontSize:13,lineHeight:21,color:f.colors.text},
  footer:{flexDirection:'row',alignItems:'center',gap:9,marginTop:26},footerText:{flex:1,fontSize:12,lineHeight:19,color:f.colors.textMuted},
  empty:{paddingVertical:28,gap:14},emptyTitle:{fontSize:19,fontWeight:'800',color:f.colors.text},pressed:{opacity:.65},
});
