import * as Network from 'expo-network';
import { AppState } from 'react-native';
import { useEffect, useState } from 'react';

export type ConnectivityState = 'unknown' | 'online' | 'offline';

function resolveState(state: Network.NetworkState): ConnectivityState {
  if (state.isConnected === false || state.isInternetReachable === false) return 'offline';
  if (state.isConnected === true) return 'online';

  return 'unknown';
}

export async function getCurrentConnectivityState(): Promise<ConnectivityState> {
  try {
    return resolveState(await Network.getNetworkStateAsync());
  } catch {
    return 'unknown';
  }
}

export function useConnectivity(): ConnectivityState {
  const [connectivity, setConnectivity] = useState<ConnectivityState>('unknown');

  useEffect(() => {
    let mounted = true;
    let generation = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    function update(state: ConnectivityState) {
      if (!mounted) return;
      clearTimeout(timer);
      setConnectivity(state);
      if (state !== 'online' && AppState.currentState === 'active') {
        timer = setTimeout(refresh, 3000);
      }
    }
    async function refresh() {
      const id = ++generation;
      const state = await getCurrentConnectivityState();
      if (id === generation) update(state);
    }
    void refresh();

    const networkSubscription = Network.addNetworkStateListener((state) => {
      generation++;
      update(resolveState(state));
    });

    const appStateSubscription = AppState.addEventListener('change', (nextState) => {
      clearTimeout(timer);
      if (nextState === 'active') void refresh();
    });

    return () => {
      mounted = false;
      clearTimeout(timer);
      networkSubscription.remove();
      appStateSubscription.remove();
    };
  }, []);

  return connectivity;
}
