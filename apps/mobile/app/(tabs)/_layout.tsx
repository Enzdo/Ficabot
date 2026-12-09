import { useEffect, useRef, useState } from 'react'
import { Redirect, Tabs } from 'expo-router'
import { useAuthStore } from '@/stores/auth'
import { Ionicons } from '@expo/vector-icons'
import { Animated, LayoutChangeEvent, Pressable, StyleSheet, View } from 'react-native'
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import * as Haptics from 'expo-haptics'
import { colors } from '@/constants/theme'

type IoniconName = React.ComponentProps<typeof Ionicons>['name']

const TABS: { name: string; label: string; icon: IoniconName; iconOutline: IoniconName }[] = [
  { name: 'index',        label: 'Accueil',   icon: 'home',        iconOutline: 'home-outline'        },
  { name: 'pets',         label: 'Animaux',   icon: 'paw',         iconOutline: 'paw-outline'         },
  { name: 'chat',         label: 'Assistant', icon: 'chatbubble',  iconOutline: 'chatbubble-outline'  },
  { name: 'appointments', label: 'Planning',  icon: 'calendar',    iconOutline: 'calendar-outline'    },
  { name: 'profile',      label: 'Profil',    icon: 'person',      iconOutline: 'person-outline'      },
]

const PILL_PADDING = 8
const BUBBLE_SIZE = 46

function CustomTabBar({ state, navigation }: BottomTabBarProps) {
  const insets = useSafeAreaInsets()
  const [innerWidth, setInnerWidth] = useState(0)

  const visibleRoutes = (state.routes as any[]).filter((route: any) =>
    TABS.some((t) => route.name.startsWith(t.name))
  )

  const activeVisibleIndex = Math.max(
    0,
    visibleRoutes.findIndex((r: any) => state.routes.indexOf(r) === state.index)
  )

  const bubbleX = useRef(new Animated.Value(0)).current
  const bubbleStretch = useRef(new Animated.Value(1)).current
  const hasInitialized = useRef(false)
  const iconScales = useRef(TABS.map(() => new Animated.Value(1))).current

  const slotWidth = innerWidth > 0 ? innerWidth / visibleRoutes.length : 0

  useEffect(() => {
    if (slotWidth <= 0) return

    const targetX = activeVisibleIndex * slotWidth + (slotWidth - BUBBLE_SIZE) / 2

    if (!hasInitialized.current) {
      hasInitialized.current = true
      bubbleX.setValue(targetX)
      return
    }

    Animated.parallel([
      Animated.spring(bubbleX, {
        toValue: targetX,
        useNativeDriver: true,
        damping: 18,
        stiffness: 220,
        mass: 0.8,
      }),
      Animated.sequence([
        Animated.timing(bubbleStretch, {
          toValue: 1.18,
          duration: 110,
          useNativeDriver: true,
        }),
        Animated.spring(bubbleStretch, {
          toValue: 1,
          useNativeDriver: true,
          damping: 14,
          stiffness: 240,
        }),
      ]),
    ]).start()
  }, [activeVisibleIndex, slotWidth])

  useEffect(() => {
    iconScales.forEach((sv, i) => {
      Animated.spring(sv, {
        toValue: i === activeVisibleIndex ? 1.06 : 1,
        useNativeDriver: true,
        damping: 15,
        stiffness: 200,
      }).start()
    })
  }, [activeVisibleIndex])

  const onTrackLayout = (e: LayoutChangeEvent) => {
    const w = e.nativeEvent.layout.width
    if (w > 0 && w !== innerWidth) {
      setInnerWidth(w)
    }
  }

  return (
    <View
      pointerEvents="box-none"
      style={[tabStyles.outer, { bottom: Math.max(insets.bottom, 12) }]}
    >
      <View style={tabStyles.pill}>
        <View style={tabStyles.track} onLayout={onTrackLayout}>
          {slotWidth > 0 && (
            <Animated.View
              pointerEvents="none"
              style={[
                tabStyles.bubble,
                {
                  transform: [
                    { translateX: bubbleX },
                    { scaleX: bubbleStretch },
                  ],
                },
              ]}
            />
          )}

          {visibleRoutes.map((route: any, visibleIdx: number) => {
            const routeIndex = state.routes.indexOf(route)
            const tab = TABS.find((t) => route.name.startsWith(t.name))!
            const isFocused = state.index === routeIndex

            const onPress = () => {
              Haptics.selectionAsync()
              const event = navigation.emit({
                type: 'tabPress',
                target: route.key,
                canPreventDefault: true,
              })
              if (!isFocused && !event.defaultPrevented) {
                navigation.navigate(route.name as never)
              }
            }

            return (
              <Pressable
                key={route.key}
                onPress={onPress}
                style={({ pressed }) => [tabStyles.tab, pressed && tabStyles.tabPressed]}
                accessibilityRole="button"
                accessibilityLabel={tab.label}
                accessibilityState={{ selected: isFocused }}
                hitSlop={6}
              >
                <Animated.View style={{ transform: [{ scale: iconScales[visibleIdx] ?? 1 }] }}>
                  <Ionicons
                    name={isFocused ? tab.icon : tab.iconOutline}
                    size={21}
                    color={isFocused ? '#FFFFFF' : '#8A8277'}
                  />
                </Animated.View>
              </Pressable>
            )
          })}
        </View>
      </View>
    </View>
  )
}

const tabStyles = StyleSheet.create({
  outer: {
    position: 'absolute',
    left: 24,
    right: 24,
    alignItems: 'center',
  },
  pill: {
    width: '100%',
    maxWidth: 340,
    height: 62,
    borderRadius: 999,
    backgroundColor: '#FFFDF9',
    paddingHorizontal: PILL_PADDING,
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#E8E1D7',
    shadowColor: '#1A1614',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.10,
    shadowRadius: 18,
    elevation: 10,
  },
  track: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    position: 'relative',
  },
  bubble: {
    position: 'absolute',
    left: 0,
    width: BUBBLE_SIZE,
    height: BUBBLE_SIZE,
    borderRadius: BUBBLE_SIZE / 2,
    backgroundColor: colors.green,
    shadowColor: colors.greenDark,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4,
  },
  tab: {
    flex: 1,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabPressed: {
    opacity: 0.72,
  },
})

export default function TabsLayout() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)
  if (!isAuthenticated) return <Redirect href="/(auth)/login" />

  return (
    <Tabs
      tabBar={(props) => <CustomTabBar {...props} />}
      screenOptions={{ headerShown: false }}
    >
      <Tabs.Screen name="index" />
      <Tabs.Screen name="pets" />
      <Tabs.Screen name="chat" />
      <Tabs.Screen name="appointments" />
      <Tabs.Screen name="profile" />
      <Tabs.Screen name="expenses" options={{ href: null }} />
    </Tabs>
  )
}
