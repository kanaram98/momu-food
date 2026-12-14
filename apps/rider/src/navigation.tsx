import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useNavigation, type NavigatorScreenParams } from '@react-navigation/native';
import { createNativeStackNavigator, type NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '@momu/tokens';
import { loadTestLocation } from './location';
import { usePresence } from './presence';
import { useLiveWork, useMe } from './queries';
import { HeadingScreen } from './screens/HeadingScreen';
import { HelpScreen } from './screens/HelpScreen';
import { HomeScreen } from './screens/HomeScreen';
import { OfferSheet } from './screens/OfferSheet';
import { OrderScreen } from './screens/OrderScreen';
import { ProfileScreen } from './screens/ProfileScreen';
import { SetupScreen } from './screens/SetupScreen';
import { load, save } from './storage';
import { Body, Card, font, Loading, Screen, TopBar } from './ui';

export type Tabs = { Home: undefined; Money: undefined; History: undefined; Profile: undefined };
export type RootStack = {
  Setup: undefined;
  Tabs: NavigatorScreenParams<Tabs> | undefined;
  Help: undefined;
  Heading: undefined;
  Order: { id: string };
};
export const useRootNav = () => useNavigation<NativeStackNavigationProp<RootStack>>();

const Stack = createNativeStackNavigator<RootStack>();
const Tab = createBottomTabNavigator<Tabs>();
const SETUP_SEEN = 'momu.rider.setupSeen';

/** Money and History arrive in Phase R4; the tabs are already where the prototype has them. */
function Later({ title, what }: { title: string; what: string }) {
  return (
    <Screen header={<TopBar title={title} />}>
      <Card>
        <Body>{what}</Body>
        <Body muted style={{ fontSize: 13 }}>
          Coming in Phase R4.
        </Body>
      </Card>
    </Screen>
  );
}

function TabIcon({ label, focused }: { label: string; focused: boolean }) {
  return (
    <View style={[st.icon, focused && { backgroundColor: colors.greenTint }]}>
      <Text style={[st.iconText, { color: focused ? colors.deepGreen : colors.muted }]}>{label.charAt(0)}</Text>
    </View>
  );
}

function MainTabs() {
  const me = useMe();
  const work = useLiveWork();
  const order = work.data?.orders[0];
  // Location every 45 s while Available, every 7 s on an order, whichever tab is open.
  // (Test builds report the place the rider is heading to: the shop, then the drop point.)
  const target = order ? (order.status === 'picked_up' ? order.drop : order.shop) : null;
  usePresence(me.data?.state, !!order, target?.lat != null && target.lng != null ? { lat: target.lat, lng: target.lng } : null);
  const nav = useRootNav();
  const insets = useSafeAreaInsets();
  return (
    <>
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: colors.deepGreen,
        tabBarInactiveTintColor: colors.muted,
        tabBarLabelStyle: { fontFamily: font.semibold, fontSize: 11, lineHeight: 15 },
        tabBarStyle: { height: 64 + insets.bottom, paddingTop: 4, paddingBottom: 6 + insets.bottom },
        tabBarIcon: ({ focused }) => <TabIcon label={route.name} focused={focused} />,
      })}
    >
      <Tab.Screen name="Home" component={HomeScreen} />
      <Tab.Screen name="Money">
        {() => <Later title="Money" what="Today’s and this week’s earnings, cash with you, and the daily result (“Momu pays you” or “Pay Momu”)." />}
      </Tab.Screen>
      <Tab.Screen name="History">{() => <Later title="History" what="Your past deliveries with date, shop and pay." />}</Tab.Screen>
      <Tab.Screen name="Profile">{() => <ProfileScreen onSetup={() => nav.navigate('Setup')} />}</Tab.Screen>
    </Tab.Navigator>
    {/* A new offer pops up over every screen. */}
    <OfferSheet
      offer={work.data?.offer ?? null}
      onAccepted={(orderId) => (orderId ? nav.navigate('Order', { id: orderId }) : nav.navigate('Tabs', { screen: 'Home' }))}
    />
    </>
  );
}

/** After login: first-time Setup once, then the tabs. Help opens on top from the SOS button. */
export function SignedIn() {
  const [setupSeen, setSetupSeen] = useState<boolean | null>(null);
  useEffect(() => {
    void Promise.all([load(SETUP_SEEN), loadTestLocation()]).then(([v]) => setSetupSeen(v === '1'));
  }, []);
  if (setupSeen === null) return <Loading />;

  return (
    <Stack.Navigator initialRouteName={setupSeen ? 'Tabs' : 'Setup'} screenOptions={{ headerShown: false }}>
      <Stack.Screen name="Tabs" component={MainTabs} />
      <Stack.Screen name="Setup">
        {({ navigation }) => (
          <SetupScreen
            onBack={navigation.canGoBack() ? () => navigation.goBack() : undefined}
            onDone={() => {
              void save(SETUP_SEEN, '1');
              navigation.reset({ index: 0, routes: [{ name: 'Tabs' }] });
            }}
          />
        )}
      </Stack.Screen>
      <Stack.Screen name="Help">{({ navigation }) => <HelpScreen onBack={() => navigation.goBack()} />}</Stack.Screen>
      <Stack.Screen name="Heading">{({ navigation }) => <HeadingScreen onBack={() => navigation.goBack()} />}</Stack.Screen>
      <Stack.Screen name="Order">
        {({ navigation, route }) => (
          <OrderScreen
            orderId={route.params.id}
            onClose={() => (navigation.canGoBack() ? navigation.goBack() : navigation.navigate('Tabs', { screen: 'Home' }))}
            onSos={() => navigation.navigate('Help')}
          />
        )}
      </Stack.Screen>
    </Stack.Navigator>
  );
}

const st = StyleSheet.create({
  icon: { width: 30, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  iconText: { fontFamily: font.bold, fontSize: 13 },
});
