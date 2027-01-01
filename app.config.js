// Set MYMECHANIC_TEST_MODE=1 only for the isolated emulator build.
const demoMode = process.env.MYMECHANIC_TEST_MODE === '1';

module.exports = {
    expo: {
        name: demoMode ? "MyMechanic Test Locale" : "MyMechanic",
        slug: demoMode ? "mymecanich-test-locale" : "MyMechanic",
        version: "1.0.0",
        orientation: "portrait",
        icon: "./assets/icon.png",
        userInterfaceStyle: "automatic",
        scheme: demoMode ? "mymechanic-test" : "mymechanic",
        splash: {
            image: "./assets/splash.png",
            resizeMode: "contain",
            backgroundColor: "#ffffff",
        },
        assetBundlePatterns: ["**/*"],
        ios: {
            supportsTablet: true,
            // IMPORTANTE: Deve coincidere con GoogleService-Info.plist
            bundleIdentifier: demoMode ? "com.mymechanic.test" : "com.mymeccanich.com",
            buildNumber: "1",
            ...(demoMode ? {} : { googleServicesFile: "./GoogleService-Info.plist" }),
            ...(demoMode ? {} : { associatedDomains: ["applinks:mymechanic.com"] }),
            infoPlist: {
                NSCameraUsageDescription: "L'app ha bisogno di accedere alla fotocamera per scattare foto dei veicoli e documenti.",
                NSPhotoLibraryUsageDescription: "L'app ha bisogno di accedere alla libreria foto per selezionare immagini dei veicoli.",
                NSPhotoLibraryAddUsageDescription: "L'app ha bisogno di salvare le foto nella libreria.",
                NSCalendarsUsageDescription: "L'app ha bisogno di accedere al calendario per ricordarti le scadenze.",
                NSLocationWhenInUseUsageDescription: "L'app ha bisogno della tua posizione per trovare officine vicine.",
            },
            config: {
                usesNonExemptEncryption: false,
            },
        },
        android: {
            adaptiveIcon: {
                foregroundImage: "./assets/adaptive-icon.png",
                backgroundColor: "#FFFFFF",
            },
            // Mantieni consistency tra le piattaforme
            package: demoMode ? "com.mymechanic.test" : "com.mymechanic.app",
            versionCode: 1,
            ...(demoMode ? {} : { googleServicesFile: "./google-services.json" }),
            permissions: [
                "CAMERA",
                "READ_EXTERNAL_STORAGE",
                "WRITE_EXTERNAL_STORAGE",
                "ACCESS_FINE_LOCATION",
                "ACCESS_COARSE_LOCATION",
                "VIBRATE",
                "RECEIVE_BOOT_COMPLETED",
            ],
            ...(demoMode ? {} : { intentFilters: [
                {
                    action: "VIEW",
                    autoVerify: true,
                    data: [{ scheme: "https", host: "mymechanic.com" }],
                    category: ["BROWSABLE", "DEFAULT"],
                },
            ] }),
        },
        web: {
            favicon: "./assets/favicon.png",
            bundler: "metro",
        },
        plugins: [
            [
                "expo-build-properties",
                {
                    android: {
                        compileSdkVersion: 34,
                        targetSdkVersion: 34,
                        buildToolsVersion: "34.0.0",
                        minSdkVersion: 26,
                        // Disabilita New Architecture su Android
                        newArchEnabled: false,
                    },
                    ios: {
                        deploymentTarget: "15.1",
                        // Disabilita New Architecture su iOS
                        newArchEnabled: false,
                    },
                },
            ],
            "expo-font",
            [
                "expo-notifications",
                {
                    icon: "./assets/notification-icon.png",
                    color: "#ffffff",
                },
            ],
            "expo-apple-authentication",
            [
                "expo-image-picker",
                {
                    photosPermission: "L'app ha bisogno di accedere alle tue foto per permetterti di caricare immagini dei veicoli.",
                    cameraPermission: "L'app ha bisogno di accedere alla fotocamera per scattare foto dei veicoli.",
                },
            ],
            "expo-location",
            "expo-document-picker",
            [
                "expo-dev-client",
                {
                    // Aggiungi configurazione per dev client
                    addGeneratedScheme: false,
                },
            ],
        ],
        extra: {
            demoMode,
            ...(demoMode ? {} : { eas: {
                // Usa l'ID corretto del tuo progetto EAS
                projectId: "c9c73115-5bec-49d5-b7ab-ab89a90252db",
            } }),
        },
    },
};
