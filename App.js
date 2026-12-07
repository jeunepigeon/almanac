import { useEffect, useRef, useState } from 'react';
import { View, ActivityIndicator, AppState } from 'react-native';
import { NavigationContainer, createNavigationContainerRef } from '@react-navigation/native';
import * as Notifications from 'expo-notifications';
// 1.50 : retour à la navigation native (les substances s'ouvrent dans l'écran principal, comme Global)
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import MainScreen from './src/screens/MainScreen';
import SettingsScreen from './src/screens/SettingsScreen';
import { theme } from './src/theme';
import { initDb } from './src/db';
import { useStore } from './src/store';
import AppLock from './src/components/AppLock';
import UpdateNotice from './src/components/UpdateNotice';
import PerfOverlay from './src/components/PerfOverlay';
import { marquer } from './src/utils/perfLog';
import { configureNotifications, startNotificationSync, readNotificationTarget } from './src/utils/notifications';

const navRef = createNavigationContainerRef();

const Stack = createNativeStackNavigator();

export default function App() {
  const [booted, setBooted] = useState(false);
  const [navReady, setNavReady] = useState(false);
  const loadAll = useStore((s) => s.loadAll);
  const pendingTargetRef = useRef(null);
  const handledIdsRef = useRef(new Set());

  useEffect(() => {
    let unsub = null;
    (async () => {
      try {
        await initDb();
        await loadAll();
        await configureNotifications();
        unsub = startNotificationSync(useStore); // reprogramme les paliers à chaque changement
      } catch (e) {
        console.error('Boot error', e);
      } finally {
        setBooted(true);
      }
    })();
    return () => unsub?.();
  }, [loadAll]);

  // --- Tap sur une notification de palier (app ouverte ou lancée par la notification) ---
  const openTarget = (t) => {
    if (!t) return;
    if (!navRef.isReady()) { pendingTargetRef.current = t; useStore.getState().traceNotif('navigation pas prête', 'en attente'); return; }
    const st = useStore.getState();
    if (t.target === 'sub') {
      const ok = st.substances.some((s) => s.id === t.key);
      st.traceNotif(ok ? 'ouverture page substance' : 'substance introuvable', `écran avant : ${navRef.getCurrentRoute()?.name || '?'}`);
      // { pop: true } : revient à la page déjà ouverte au lieu d'en empiler une 2e (React Navigation 7)
      // notifFlash (1.37) : la page fait flasher son compteur « Sobre depuis »
      // 1.50 : la substance s'ouvre dans l'écran principal (à droite de la liste, comme Global)
      if (ok) {
        navRef.navigate('Main', undefined, { pop: true });
        st.openSubstance(t.key, { notifFlash: Date.now(), from: 'list' });
      }
      return;
    }
    // « Toutes » / catégorie : liste des substances, flash du bandeau concerné
    st.traceNotif('retour liste + flash demandé', `écran avant : ${navRef.getCurrentRoute()?.name || '?'}`);
    // 1.35 : { pop: true } = on REDESCEND sur l'écran principal existant. Sans ça, React Navigation 7
    // empilait un 2e écran principal par-dessus (depuis une page substance ou Paramètres) : le flash
    // se jouait sur l'ancien, caché dessous, et le nouveau (visible) n'avait rien à flasher.
    navRef.navigate('Main', undefined, { pop: true });
    // 1.41 : 'all' | 'color' | 'custom' | 'record' → bandeau correspondant
    st.requestNotifFocus(['color', 'custom', 'record'].includes(t.target) ? t.target : 'all', t.key ?? null);
  };
  const handleResponse = (response, via = 'listener') => {
    const t = readNotificationTarget(response);
    if (!t) return;
    if (t.id && handledIdsRef.current.has(t.id)) { useStore.getState().traceNotif('doublon ignoré', via); return; }
    useStore.getState().traceNotif('tap reçu', `${t.target}${t.key ? ` ${t.key}` : ''} · ${via} · app ${AppState.currentState}`, true);
    if (t.id) handledIdsRef.current.add(t.id);
    useStore.getState().setLastNotifTap({ target: t.target, key: t.key, at: Date.now(), via });
    try { Notifications.clearLastNotificationResponse?.(); } catch (e) { /* rien */ }
    openTarget(t);
  };
  // Deux chemins (dédoublonnés par identifiant) :
  //  - le hook officiel useLastNotificationResponse (app lancée OU ramenée par le tap) ;
  //  - l'écouteur de réponses (app déjà ouverte).
  const lastResponse = Notifications.useLastNotificationResponse();
  useEffect(() => {
    if (booted && lastResponse) handleResponse(lastResponse, 'hook');
  }, [booted, lastResponse]); // eslint-disable-line
  useEffect(() => {
    if (!booted) return;
    const sub = Notifications.addNotificationResponseReceivedListener((r) => handleResponse(r, 'listener'));
    return () => sub.remove();
  }, [booted]); // eslint-disable-line
  useEffect(() => {
    if (navReady && pendingTargetRef.current) {
      const t = pendingTargetRef.current;
      pendingTargetRef.current = null;
      openTarget(t);
    }
  }, [navReady]); // eslint-disable-line

  if (!booted) {
    return (
      <View style={{
        flex: 1, backgroundColor: theme.colors.background,
        justifyContent: 'center', alignItems: 'center',
      }}>
        <ActivityIndicator color={theme.colors.text} />
      </View>
    );
  }

  return (
    // Racine gesture-handler : nécessaire pour les gestes natifs (réorganisation par drag).
    <GestureHandlerRootView
      style={{ flex: 1, backgroundColor: theme.colors.background }}
      // 1.82 : repère d'appui pour l'enregistrement de debug. onStartShouldSetResponderCapture
      // observe sans jamais capturer : il renvoie toujours false, donc aucun geste n'est volé.
      onStartShouldSetResponderCapture={(e) => {
        const { pageX, pageY } = e.nativeEvent;
        marquer(`appui (${Math.round(pageX)}, ${Math.round(pageY)})`);
        return false;
      }}
    >
    <NavigationContainer ref={navRef} onReady={() => setNavReady(true)}>
      <StatusBar style="light" />
      <Stack.Navigator
        screenOptions={{
          headerStyle: { backgroundColor: theme.colors.background },
          headerTintColor: theme.colors.text,
          headerTitleStyle: { fontWeight: '300', letterSpacing: 1 },
          headerShadowVisible: false,
          contentStyle: { backgroundColor: theme.colors.background },
          animation: 'slide_from_right',
        }}
      >
        <Stack.Screen name="Main" component={MainScreen} options={{ headerShown: false }} />
        {/* 1.51 : en-tête dessiné par la page (elle suit le doigt quand on glisse pour fermer) ;
            transparente → l'écran principal reste visible dessous pendant le glisser ;
            1.54 : entrée / sortie animées par la page elle-même (même vitesse que le reste) */}
        <Stack.Screen
          name="Settings"
          component={SettingsScreen}
          options={{ headerShown: false, presentation: 'transparentModal', animation: 'none', contentStyle: { backgroundColor: 'transparent' } }}
        />
      </Stack.Navigator>
    </NavigationContainer>
    {/* Verrouillage (option) : par-dessus toute l'app */}
    <AppLock />
    {/* Message « Almanac mis à jour » (une fois par version, après déverrouillage) */}
    <UpdateNotice />
    {/* 1.80 : compteur de performance (debug) — tout en haut de la pile, au-dessus du reste */}
    <PerfOverlay />
    </GestureHandlerRootView>
  );
}
