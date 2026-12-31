import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, StyleSheet,
  Text, TextInput, TouchableOpacity, View, useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { ArrowLeft } from 'lucide-react-native';
import { useAuth } from '../../hooks/useAuth';
import { useAppThemeManager } from '../../hooks/useTheme';
import { captureUserSession } from '../../security/sessionGuard';
import { loadVehicleForEdit, saveVehicleEdits, VehicleEditError } from '../../services/VehicleEditService';
import { planVehicleEdits, type VehicleEditFields } from '../../utils/vehicleEdit';
import { showAlert } from '../../utils/platformHelpers';

type Session = ReturnType<typeof captureUserSession>;
type Loaded = Awaited<ReturnType<typeof loadVehicleForEdit>>;
type State =
  | { kind: 'loading' }
  | { kind: 'error'; message: string; retry: boolean }
  | { kind: 'ready'; data: Loaded; draft: VehicleEditFields; session: Session };

const fields: Array<{ key: keyof VehicleEditFields; label: string }> = [
  { key: 'make', label: 'Marca' },
  { key: 'model', label: 'Modello' },
  { key: 'year', label: 'Anno di produzione' },
];

export default function EditVehicleScreen({ vehicleId }: { vehicleId: string | null }) {
  const navigation = useNavigation();
  const { colors, isDark } = useAppThemeManager();
  const { width } = useWindowDimensions();
  const { user, initializing } = useAuth();
  const uid = user?.uid;
  const [state, setState] = useState<State>({ kind: 'loading' });
  const [reloadVersion, setReloadVersion] = useState(0);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [reloadRequired, setReloadRequired] = useState(false);
  const submitLocked = useRef<Session | null>(null);
  const activeSession = useRef<Session | null>(null);

  useEffect(() => {
    let active = true;
    setState({ kind: 'loading' });
    setSaveError('');
    setReloadRequired(false);
    setSaved(false);
    setSaving(false);
    if (!vehicleId || !uid || initializing) return;
    const session = captureUserSession();
    if (!session.isCurrent(uid)) return;
    activeSession.current = session;
    void loadVehicleForEdit(vehicleId, session).then(data => {
      if (active && session.isCurrent(uid)) {
        setState({ kind: 'ready', data, draft: { ...data.original }, session });
      }
    }).catch(error => {
      if (!active || !session.isCurrent(uid)) return;
      const unavailable = error instanceof VehicleEditError && error.code === 'unavailable';
      setState({
        kind: 'error',
        message: unavailable
          ? 'Veicolo non disponibile o trasferimento in corso.'
          : 'Impossibile caricare i dati del veicolo.',
        retry: !unavailable,
      });
    });
    return () => {
      active = false;
      if (activeSession.current === session) activeSession.current = null;
    };
  }, [vehicleId, uid, initializing, reloadVersion]);

  const ready = state.kind === 'ready' && state.session.isCurrent(uid) && activeSession.current === state.session && !!uid ? state : null;
  const planned = ready ? planVehicleEdits(ready.data.original, ready.draft) : null;
  const dirty = !!planned && (Object.keys(planned.patch).length > 0 || Object.keys(planned.errors).length > 0);
  const busy = saving || saved;
  const canSave = !!ready && dirty && !busy && !reloadRequired && Object.keys(planned?.errors ?? {}).length === 0;
  const goBack = () => {
    if (navigation.canGoBack()) navigation.goBack();
    else navigation.navigate('Home');
  };
  const submit = async () => {
    if (!canSave || !ready || !vehicleId || submitLocked.current === ready.session || !ready.session.isCurrent(uid)) return;
    const isCurrent = () => ready.session.isCurrent(uid) && activeSession.current === ready.session;
    if (!isCurrent()) return;
    submitLocked.current = ready.session;
    setSaving(true);
    setSaveError('');
    let success = false;
    try {
      await saveVehicleEdits(vehicleId, ready.data.original, ready.draft, ready.session);
      if (!isCurrent()) return;
      success = true;
      setSaved(true);
      showAlert('Modifiche salvate', 'I dati del veicolo sono stati aggiornati.', [{
        text: 'OK', onPress: () => { if (isCurrent()) goBack(); },
      }]);
    } catch (error) {
      if (!isCurrent()) return;
      const needsReload = error instanceof VehicleEditError &&
        (error.code === 'conflict' || error.code === 'unavailable');
      setReloadRequired(needsReload);
      setSaveError(needsReload
        ? 'Il veicolo è cambiato o non è più disponibile. Ricarica i dati prima di riprovare.'
        : 'Salvataggio non riuscito. Controlla la connessione e riprova.');
    } finally {
      if (!success && submitLocked.current === ready.session) submitLocked.current = null;
      if (isCurrent()) setSaving(false);
    }
  };

  const reload = () => setReloadVersion(version => version + 1);
  const button = (label: string, onPress: () => void, disabled = false, secondary = false) => (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityState={{ disabled, busy: saving }}
      onPress={onPress}
      disabled={disabled}
      style={[styles.button, {
        backgroundColor: secondary ? colors.surfaceVariant : isDark ? colors.primaryContainer : colors.carPrimary,
        opacity: disabled ? 0.55 : 1,
      }]}
    >
      {saving && label === 'Salva modifiche'
        ? <ActivityIndicator color={colors.onPrimary} />
        : <Text style={[styles.buttonText, { color: secondary ? colors.onSurface : colors.onPrimary }]}>{label}</Text>}
    </TouchableOpacity>
  );

  const unavailable = !vehicleId || (!initializing && !uid);
  const message = !vehicleId ? 'Veicolo non specificato.'
    : !initializing && !uid ? 'Accedi per modificare il veicolo.'
    : state.kind === 'error' ? state.message : null;

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { borderBottomColor: colors.outline, backgroundColor: colors.surface }]}>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="Torna indietro"
          style={styles.backButton} onPress={goBack} disabled={saving}>
          <ArrowLeft size={24} color={colors.onSurface} />
        </TouchableOpacity>
        <Text accessibilityRole="header" style={[styles.title, { color: colors.onSurface }]}>Modifica veicolo</Text>
      </View>
      <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.scroll}>
          <View style={[styles.card, {
            backgroundColor: colors.surface, borderColor: colors.outline,
            padding: width >= 768 ? 32 : 16,
          }]}>
            {ready && !unavailable ? (
              <>
                <Text style={[styles.subtitle, { color: colors.onSurface }]}>Dati del veicolo</Text>
                <View style={styles.field}>
                  <Text style={[styles.label, { color: colors.onSurface }]}>Targa (sola lettura)</Text>
                  <Text selectable style={[styles.readOnly, { color: colors.onSurface, backgroundColor: colors.surfaceVariant }]}>
                    {ready.data.licensePlate || 'Non registrata'}
                  </Text>
                  <Text style={{ color: colors.onSurfaceVariant }}>
                    La modifica della targa non è ancora disponibile perché è collegata ai dati dell’officina.
                  </Text>
                </View>
                {fields.map(({ key, label }) => (
                  <View key={key} style={styles.field}>
                    <Text style={[styles.label, { color: colors.onSurface }]}>{label}</Text>
                    <TextInput
                      accessibilityLabel={label}
                      value={ready.draft[key]}
                      onChangeText={value => setState(previous => previous.kind === 'ready'
                        ? { ...previous, draft: { ...previous.draft, [key]: value } }
                        : previous)}
                      editable={!busy && !reloadRequired}
                      keyboardType={key === 'year' ? 'number-pad' : 'default'}
                      autoCapitalize={key === 'year' ? 'none' : 'words'}
                      autoCorrect={false}
                      style={[styles.input, {
                        color: colors.onSurface, backgroundColor: colors.background,
                        borderColor: planned?.errors[key] ? colors.error : colors.onSurfaceVariant,
                      }]}
                    />
                    {!!planned?.errors[key] && (
                      <Text accessibilityLiveRegion="polite" style={{ color: colors.onErrorContainer }}>{planned.errors[key]}</Text>
                    )}
                  </View>
                ))}
                {!!saveError && <Text accessibilityRole="alert" style={{ color: colors.onErrorContainer }}>{saveError}</Text>}
                {reloadRequired ? button('Ricarica dati (annulla modifiche)', reload, saving, true)
                  : button('Salva modifiche', submit, !canSave)}
                {button(saved ? 'Torna al veicolo' : 'Annulla', goBack, saving, true)}
              </>
            ) : message ? (
              <>
                <Text accessibilityRole="alert" style={{ color: colors.onSurface }}>{message}</Text>
                {!unavailable && state.kind === 'error' && state.retry && button('Riprova', reload)}
                {button('Torna indietro', goBack, false, true)}
              </>
            ) : (
              <View style={styles.loading}>
                <ActivityIndicator size="large" color={colors.carPrimary} />
                <Text style={{ color: colors.onSurfaceVariant }}>Caricamento dati del veicolo…</Text>
              </View>
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, minHeight: 64, borderBottomWidth: 1, gap: 12 },
  backButton: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  title: { fontWeight: '700', fontSize: 20, flex: 1 },
  scroll: { padding: 16, alignItems: 'center' },
  card: { width: '100%', maxWidth: 680, borderRadius: 16, borderWidth: 1, gap: 16 },
  subtitle: { fontWeight: '700', fontSize: 18 },
  field: { gap: 8 },
  label: { fontWeight: '600', fontSize: 15 },
  readOnly: { minHeight: 48, padding: 12, borderRadius: 10, fontSize: 16 },
  input: { minHeight: 48, paddingHorizontal: 12, paddingVertical: 10, borderWidth: 1, borderRadius: 10, fontSize: 16 },
  button: { minHeight: 48, paddingHorizontal: 12, paddingVertical: 10, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  buttonText: { fontSize: 16, fontWeight: '600', textAlign: 'center' },
  loading: { gap: 12, alignItems: 'center', paddingVertical: 32 },
});
