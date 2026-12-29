import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, BackHandler, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { loadSession, logout, setUnauthorizedHandler } from './src/api';
import { COLORS } from './src/config';
import { Capture } from './src/screens/Capture';
import { JobDetail } from './src/screens/JobDetail';
import { Jobs } from './src/screens/Jobs';
import { Login } from './src/screens/Login';
import type { Job, Kind, Me, Phase } from './src/types';

type Screen =
  | { name: 'jobs' }
  | { name: 'job'; job: Job }
  | { name: 'capture'; job: Job; phase: Phase; kind: Kind };

export default function App() {
  const [me, setMe] = useState<Me | null>(null);
  const [booting, setBooting] = useState(true);
  const [screen, setScreen] = useState<Screen>({ name: 'jobs' });
  const [tick, setTick] = useState(0);

  const signOut = useCallback(async () => {
    await logout();
    setMe(null);
    setScreen({ name: 'jobs' });
  }, []);

  useEffect(() => {
    // The server ends staff sessions after a week; send them back to sign in rather than showing errors.
    setUnauthorizedHandler(() => {
      setMe(null);
      setScreen({ name: 'jobs' });
    });
    loadSession().then((u) => {
      setMe(u);
      setBooting(false);
    });
  }, []);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (screen.name === 'capture') {
        setTick((t) => t + 1);
        setScreen({ name: 'job', job: screen.job });
        return true;
      }
      if (screen.name === 'job') {
        setScreen({ name: 'jobs' });
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [screen]);

  if (booting) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.white }}>
        <ActivityIndicator color={COLORS.brandDark} size="large" />
      </View>
    );
  }

  return (
    <SafeAreaProvider>
    <SafeAreaView style={{ flex: 1, backgroundColor: screen.name === 'capture' ? '#000' : COLORS.bg }}>
      <StatusBar style={screen.name === 'capture' ? 'light' : 'dark'} />
      {!me ? (
        <Login onDone={setMe} />
      ) : screen.name === 'jobs' ? (
        <Jobs me={me} refreshKey={tick} onOpen={(job) => setScreen({ name: 'job', job })} onLogout={signOut} />
      ) : screen.name === 'job' ? (
        <JobDetail
          key={screen.job.ref}
          job={screen.job}
          captureTick={tick}
          onBack={() => {
            setTick((t) => t + 1);
            setScreen({ name: 'jobs' });
          }}
          onCapture={(job, phase, kind) => setScreen({ name: 'capture', job, phase, kind })}
        />
      ) : (
        <Capture
          job={screen.job}
          phase={screen.phase}
          initialKind={screen.kind}
          me={me}
          onClose={() => {
            setTick((t) => t + 1);
            setScreen({ name: 'job', job: screen.job });
          }}
        />
      )}
    </SafeAreaView>
    </SafeAreaProvider>
  );
}
