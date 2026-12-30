import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router/js-tabs';
import { Platform, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors } from '@/theme';

const TABS = [
  { name: 'index', title: '홈', icon: 'home' },
  { name: 'library', title: '서재', icon: 'library' },
  { name: 'places', title: '장소', icon: 'location' },
  { name: 'reviews', title: '기록', icon: 'create' },
  { name: 'account', title: '마이 페이지', icon: 'person' },
] as const;

const ICON_ROW_HEIGHT = 40;
const LABEL_ROW_HEIGHT = 18;

/** 기본 높이에서는 한글 이름의 아래가 잘린다. iOS는 탭 이름을 키우는 대신, 길게 누르면 크게 보여준다. */
function useTabBarHeight(): number {
  const { fontScale } = useWindowDimensions();
  const { bottom } = useSafeAreaInsets();
  return ICON_ROW_HEIGHT + LABEL_ROW_HEIGHT * (Platform.OS === 'ios' ? 1 : fontScale) + bottom;
}

export default function TabsLayout() {
  const height = useTabBarHeight();
  return (
    <Tabs screenOptions={{ ...screenOptions, tabBarStyle: [screenOptions.tabBarStyle, { height }] }}>
      {TABS.map(({ name, title, icon }) => (
        <Tabs.Screen
          key={name}
          name={name}
          options={{
            title,
            // 비워 두면 iOS가 'tab, 1 of 5'처럼 영어로 읽는다. 다른 곳에서는 탭이라는 것을 기기가 읽어 준다.
            tabBarAccessibilityLabel: Platform.OS === 'ios' ? `${title} 탭` : title,
            // 색만으로 구분하지 않도록, 고른 탭은 속을 채운 그림으로 바꾼다.
            tabBarIcon: ({ focused, size }) => <Ionicons name={focused ? icon : `${icon}-outline`} color={focused ? colors.ink : colors.inkMuted} size={size} />,
          }}
        />
      ))}
    </Tabs>
  );
}

const screenOptions = {
  headerShown: false,
  sceneStyle: { backgroundColor: colors.shelf },
  tabBarActiveTintColor: colors.ink,
  tabBarInactiveTintColor: colors.inkMuted,
  tabBarHideOnKeyboard: true,
  tabBarLabelPosition: 'below-icon',
  tabBarLabelStyle: { fontSize: 12 },
  tabBarStyle: { backgroundColor: colors.shelf, borderTopColor: colors.emptySlot, elevation: 0 },
} as const;
