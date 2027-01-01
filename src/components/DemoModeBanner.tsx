import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

export default function DemoModeBanner() {
    return (
        <View accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.banner}>
            <Text style={styles.title}>TEST LOCALE · solo dati sintetici</Text>
            <Text style={styles.description}>Firebase Emulator Suite · nessun account o dato reale</Text>
        </View>
    );
}

const styles = StyleSheet.create({
    banner: {
        backgroundColor: '#fef3c7',
        borderBottomColor: '#92400e',
        borderBottomWidth: 2,
        paddingHorizontal: 16,
        paddingVertical: 8,
        alignItems: 'center',
        width: '100%',
    },
    title: { color: '#451a03', fontSize: 13, fontWeight: '800', textAlign: 'center' },
    description: { color: '#451a03', fontSize: 12, textAlign: 'center', marginTop: 2 },
});
