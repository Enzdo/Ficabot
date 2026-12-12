import { memo, useCallback, useEffect, useState } from 'react'
import { Alert, FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native'
import { LinearGradient } from 'expo-linear-gradient'
import { router } from 'expo-router'
import type { Href } from 'expo-router'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Ionicons } from '@expo/vector-icons'
import * as Haptics from 'expo-haptics'
import { usePetsStore } from '@/stores/pets'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { DateInput } from '@/components/ui/DateInput'
import { BottomModal } from '@/components/ui/BottomModal'
import { PetCardSkeleton } from '@/components/ui/Skeleton'
import { petEmoji, petBg, petLabel } from '@/constants/pets'
import { PET_KINDS, breedForKind, getKindProfile, type PetKind } from '@/constants/petProfiles'
import { colors, radius, shadow } from '@/constants/theme'
import type { Pet } from '@/types'


const PetItem = memo(function PetItem({ pet }: { pet: Pet }) {
  const initial = (pet.name?.[0] ?? 'A').toUpperCase()
  return (
    <Card onPress={() => { Haptics.selectionAsync(); router.push(`/(tabs)/pets/${pet.id}`) }}>
      <View style={styles.petRow}>
        <View style={styles.petAvatar}>
          <Text style={styles.petInitial}>{initial}</Text>
        </View>
        <View style={styles.petInfo}>
          <Text style={styles.petName}>{pet.name}</Text>
          <Text style={styles.petBreed}>
            {petLabel(pet)}
            {pet.breed ? ` · ${pet.breed}` : ''}
          </Text>
          {pet.weight ? (
            <View style={styles.weightBadge}>
              <Text style={styles.weightText}>{pet.weight} kg</Text>
            </View>
          ) : null}
        </View>
        <Ionicons name="chevron-forward" size={18} color="#B4ACA1" />
      </View>
    </Card>
  )
})

type FormState = { name: string; kind: PetKind; breed: string; birthDate: string; weight: string }
const INITIAL_FORM: FormState = { name: '', kind: 'dog', breed: '', birthDate: '', weight: '' }

export default function PetsScreen() {
  const { pets, loading, error, fetchPets, createPet } = usePetsStore()
  const [showModal, setShowModal] = useState(false)
  const [form, setForm] = useState<FormState>(INITIAL_FORM)
  const [saving, setSaving] = useState(false)

  useEffect(() => { fetchPets() }, [fetchPets])

  const setField = useCallback(<K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((f) => ({ ...f, [key]: value }))
  }, [])

  const handleCreate = useCallback(async () => {
    if (!form.name) { Alert.alert('Champ requis', 'Le prénom est obligatoire'); return }
    setSaving(true)
    const result = await createPet({
      name: form.name,
      species: getKindProfile(form.kind).species,
      breed: breedForKind(form.kind, form.breed),
      birthDate: form.birthDate || undefined,
      weight: form.weight ? parseFloat(form.weight) : undefined,
    })
    setSaving(false)
    if (result) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
      setShowModal(false)
      setForm(INITIAL_FORM)
    } else {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error)
    }
  }, [form, createPet])

  const keyExtractor = useCallback((item: Pet) => item.id, [])
  const renderItem   = useCallback(({ item }: { item: Pet }) => <PetItem pet={item} />, [])

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>Mes animaux</Text>
          <Text style={styles.subtitle}>
            {pets.length === 0 ? 'Aucun animal' : `${pets.length} ${pets.length > 1 ? 'animaux' : 'animal'}`}
          </Text>
        </View>
      </View>

      {error && pets.length === 0 ? (
        <View style={styles.empty}>
          <View style={styles.emptyIconSoft}>
            <Ionicons name="alert-circle-outline" size={34} color={colors.red} />
          </View>
          <Text style={styles.emptyTitle}>Impossible de charger</Text>
          <Text style={styles.emptyDesc}>{error}</Text>
          <Button title="Réessayer" onPress={fetchPets} style={styles.emptyBtn} />
        </View>
      ) : loading && pets.length === 0 ? (
        <View style={styles.skeletonList}>
          {[1, 2, 3].map((i) => <PetCardSkeleton key={i} />)}
        </View>
      ) : (
        <FlatList
          data={pets}
          keyExtractor={keyExtractor}
          renderItem={renderItem}
          style={styles.list}
          contentContainerStyle={[styles.listContent, pets.length === 0 && styles.listEmpty]}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={loading} onRefresh={fetchPets} tintColor={colors.green} />}
          ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
          ListEmptyComponent={(
            <View style={styles.empty}>
              <View style={styles.emptyIconWrap}>
                <Ionicons name="paw-outline" size={32} color="#1A1614" />
              </View>
              <Text style={styles.emptyTitle}>Aucun animal pour l'instant</Text>
              <Text style={styles.emptyDesc}>Créez son profil en répondant à quelques questions</Text>
              <Button title="Créer son profil" onPress={() => router.push('/pet-setup' as Href)} style={styles.emptyBtn} />
              <Button title="Utiliser le formulaire" variant="ghost" onPress={() => setShowModal(true)} style={styles.emptyBtn} />
            </View>
          )}
        />
      )}

      <Pressable
        onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium); setShowModal(true) }}
        style={({ pressed }) => [styles.fab, shadow.green, pressed && { transform: [{ scale: 0.93 }] }]}
      >
        <Ionicons name="add" size={28} color={colors.white} />
      </Pressable>

      <BottomModal
        visible={showModal}
        title="Ajouter un animal"
        onClose={() => { setShowModal(false); setForm(INITIAL_FORM) }}
        onConfirm={handleCreate}
        saving={saving}
      >
        <View>
          <Text style={styles.fieldLabel}>Type d'animal</Text>
          {/* Grille : les 8 types tiennent à l'écran, sans défilement interne. */}
          <View style={styles.typeGrid}>
            {PET_KINDS.map((opt) => {
              const active = form.kind === opt.kind
              return (
                <Pressable
                  key={opt.kind}
                  onPress={() => {
                    Haptics.selectionAsync()
                    // La race n'est réinitialisée que si elle venait d'une suggestion.
                    setForm((f) => ({
                      ...f,
                      kind: opt.kind,
                      breed: PET_KINDS.some((k) => k.breedSuggestions.includes(f.breed)) || !f.breed ? '' : f.breed,
                    }))
                  }}
                  style={({ pressed }) => [
                    styles.typeTile,
                    active && { borderColor: opt.accent, backgroundColor: opt.accentSoft },
                    pressed && { transform: [{ scale: 0.95 }] },
                  ]}
                >
                  <Text style={styles.typeEmoji}>{opt.emoji}</Text>
                  <Text style={[styles.typeLabel, active && { color: colors.dark, fontWeight: '800' }]} numberOfLines={1}>
                    {opt.label}
                  </Text>
                  {active && (
                    <View style={[styles.typeCheck, { backgroundColor: opt.accent }]}>
                      <Ionicons name="checkmark" size={11} color={colors.white} />
                    </View>
                  )}
                </Pressable>
              )
            })}
          </View>
        </View>

        <Input label="Prénom *" value={form.name} onChangeText={(v) => setField('name', v)} placeholder="Ex: Max" autoCapitalize="words" />

        <View>
          <Input
            label={getKindProfile(form.kind).breedQuestion.replace('?', '').trim()}
            value={form.breed}
            onChangeText={(v) => setField('breed', v)}
            placeholder="Optionnel"
            autoCapitalize="words"
          />
          {/* Raccourcis : évite de taper, et garantit une race exploitable. */}
          {getKindProfile(form.kind).breedSuggestions.length > 0 && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.breedRow}>
              {getKindProfile(form.kind).breedSuggestions.map((suggestion) => {
                const active = form.breed === suggestion
                return (
                  <Pressable
                    key={suggestion}
                    onPress={() => { Haptics.selectionAsync(); setField('breed', active ? '' : suggestion) }}
                    style={[styles.breedChip, active && { backgroundColor: colors.dark, borderColor: colors.dark }]}
                  >
                    <Text style={[styles.breedChipText, active && { color: colors.white }]}>{suggestion}</Text>
                  </Pressable>
                )
              })}
            </ScrollView>
          )}
        </View>
        <DateInput label="Date de naissance" value={form.birthDate} onChange={(v) => setField('birthDate', v)} maximumDate={new Date()} />
        <Input label="Poids (kg)" value={form.weight} onChangeText={(v) => setField('weight', v)} placeholder="Ex: 12.5" keyboardType="decimal-pad" />
      </BottomModal>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe:   { flex: 1, backgroundColor: colors.beigePale },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 16, paddingBottom: 8 },
  title:    { fontSize: 28, fontWeight: '800', color: colors.dark },
  subtitle: { fontSize: 13, color: colors.gray[400], marginTop: 2 },

  skeletonList:{ paddingHorizontal: 20, paddingTop: 12, gap: 10 },
  list:        { flex: 1, paddingHorizontal: 20 },
  listContent: { paddingBottom: 120, paddingTop: 8 },
  listEmpty:   { flex: 1 },

  empty: { alignItems: 'center', justifyContent: 'center', paddingTop: 60, paddingHorizontal: 20 },
  emptyIconWrap: {
    width: 72, height: 72, borderRadius: 36,
    backgroundColor: '#F4EFE7',
    alignItems: 'center', justifyContent: 'center', marginBottom: 18,
  },
  emptyIconSoft: {
    width: 72, height: 72, borderRadius: 36,
    backgroundColor: colors.redLight,
    alignItems: 'center', justifyContent: 'center', marginBottom: 16,
  },
  emptyTitle: { fontSize: 19, fontWeight: '800', color: '#1A1614', textAlign: 'center' },
  emptyDesc:  { fontSize: 14, color: '#736C64', textAlign: 'center', marginTop: 8, marginBottom: 28, lineHeight: 20 },
  emptyBtn:   { width: 220 },

  petRow:    { flexDirection: 'row', alignItems: 'center', gap: 14 },
  petAvatar: { width: 52, height: 52, borderRadius: 26, backgroundColor: '#F4EFE7', alignItems: 'center', justifyContent: 'center' },
  petInitial:{ fontSize: 20, fontWeight: '700', color: '#1A1614' },
  petInfo:   { flex: 1 },
  petName:   { fontSize: 17, fontWeight: '700', color: colors.dark },
  petBreed:  { fontSize: 13, color: colors.gray[500], marginTop: 2 },
  weightBadge: {
    alignSelf: 'flex-start',
    backgroundColor: colors.beigeLight, borderRadius: radius.full,
    paddingHorizontal: 8, paddingVertical: 2, marginTop: 4,
  },
  weightText: { fontSize: 11, fontWeight: '600', color: colors.gray[700] },

  fab: {
    position: 'absolute', right: 20, bottom: 98,
    width: 56, height: 56, borderRadius: 28,
    backgroundColor: colors.green,
    alignItems: 'center', justifyContent: 'center',
  },

  fieldLabel:   { fontSize: 13, fontWeight: '600', color: colors.gray[600], marginLeft: 2, marginBottom: 10 },

  typeGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  typeTile: {
    // 4 colonnes : 4×23 % + 3 espaces de 8 px tiennent sur un écran de 375 px.
    width: '23%', aspectRatio: 0.95,
    alignItems: 'center', justifyContent: 'center', gap: 4,
    borderRadius: radius.lg, borderWidth: 1.5, borderColor: colors.gray[200],
    backgroundColor: colors.white,
  },
  typeEmoji: { fontSize: 24 },
  typeLabel: { fontSize: 11, fontWeight: '600', color: colors.gray[600], paddingHorizontal: 2 },
  typeCheck: {
    position: 'absolute', top: 5, right: 5,
    width: 16, height: 16, borderRadius: 8,
    alignItems: 'center', justifyContent: 'center',
  },

  breedRow:      { gap: 6, paddingTop: 8, paddingRight: 4 },
  breedChip: {
    paddingHorizontal: 12, paddingVertical: 7,
    borderRadius: radius.full, borderWidth: 1.5,
    borderColor: colors.gray[200], backgroundColor: colors.white,
  },
  breedChipText: { fontSize: 12, fontWeight: '600', color: colors.gray[700] },
})
