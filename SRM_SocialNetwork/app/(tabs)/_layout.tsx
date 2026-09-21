import { Tabs } from 'expo-router';
import { BottomNavBar } from '../../components/BottomNavBar';
import { ScrollProvider } from '../../context/ScrollContext';

export default function TabLayout() {
  return (
    <ScrollProvider>
      <Tabs
        tabBar={(props) => <BottomNavBar {...props} />}
        screenOptions={{
          headerShown: false,
          tabBarStyle: { display: 'none' }, // Replaced by custom floating BottomNavBar
        }}
      >
        <Tabs.Screen name="index" options={{ title: 'Home' }} />
        <Tabs.Screen name="explore" options={{ title: 'Explore' }} />
        <Tabs.Screen name="notifications" options={{ title: 'Activity' }} />
        <Tabs.Screen name="profile" options={{ title: 'Profile' }} />
      </Tabs>
    </ScrollProvider>
  );
}
