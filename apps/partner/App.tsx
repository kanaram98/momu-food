import { StatusBar } from 'expo-status-bar';
import { StyleSheet, Text, View } from 'react-native';
import { colors } from '@momu/tokens';

// Placeholder screen. Real screens follow the prototypes once the build phase starts.
export default function App() {
  return (
    <View style={styles.root}>
      <Text style={styles.title}>
        Momu <Text style={{ color: colors.yellow }}>Partner</Text>
      </Text>
      <Text style={styles.body}>Skeleton app. Nothing works yet.</Text>
      <StatusBar style="light" />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.deepGreen,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  title: { color: '#fff', fontSize: 32, fontWeight: '700' },
  body: { color: '#D5E6DB', fontSize: 15 },
});
