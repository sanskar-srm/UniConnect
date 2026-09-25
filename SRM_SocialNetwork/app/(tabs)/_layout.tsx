import { Tabs } from 'expo-router';
import { BottomNavBar } from '../../components/BottomNavBar';
import { SideDrawer } from '../../components/SideDrawer';
import { DrawerProvider } from '../../context/DrawerContext';
import { ScrollProvider } from '../../context/ScrollContext';

export default function TabLayout() {
  return (
    <DrawerProvider>
      <ScrollProvider>
        <Tabs
          tabBar={(props) => <BottomNavBar {...props} />}
          screenOptions={{
            headerShown: false,
            tabBarStyle: { display: 'none' },
          }}
        >
          <Tabs.Screen name="index" options={{ title: 'Home' }} />
          <Tabs.Screen name="chats" options={{ title: 'Chats' }} />
          <Tabs.Screen name="notifications" options={{ title: 'Activity' }} />
          <Tabs.Screen name="profile" options={{ title: 'Profile' }} />
        </Tabs>
        <SideDrawer />
      </ScrollProvider>
    </DrawerProvider>
  );
}
