import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

export function CampaignsScreen() {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>Campaigns</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#0F0B07' },
  title: { color: '#C8902A', fontSize: 24, fontWeight: '700' },
});
