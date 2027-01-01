import Constants from 'expo-constants';

/** Demo mode is set by the dedicated Expo config and can only be enabled explicitly. */
export const isDemoMode = (): boolean =>
    Constants.expoConfig?.extra?.demoMode === true ||
    process.env.EXPO_PUBLIC_MYMECHANIC_TEST_MODE === '1';

