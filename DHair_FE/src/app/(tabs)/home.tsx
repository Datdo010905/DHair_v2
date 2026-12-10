import Banner from '@/features/home/components/Banner';
import CustomerCommitments from '@/features/home/components/CustomerCommitments';
import HomeHeader from '@/features/home/components/HomeHeader';
import QuickActions from '@/features/home/components/QuickActions';
import RatingCard from '@/features/home/components/RatingCard';
import ServiceSection from '@/features/home/components/ServiceSection';
import { useServices } from '@/features/services/useServices';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useRef } from 'react';
import { Animated, Easing, ScrollView, TouchableOpacity, View } from 'react-native';

export default function HomeScreen() {
  const hairServices = useServices('hair');
  const skinCareServices = useServices('skinCare');

  // Animation nhịp thở cho nút DHairBot
  const breathAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(breathAnim, {
          toValue: 1,
          duration: 1400,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(breathAnim, {
          toValue: 0,
          duration: 1400,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );

    loop.start();
    return () => loop.stop();
  }, [breathAnim]);

  const buttonScale = breathAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.07],
  });

  const haloScale = breathAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.45],
  });

  const haloOpacity = breathAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.4, 0],
  });

  return (
    <View className="flex-1 bg-gray-50">
      {/* 1. Header */}
      <HomeHeader />
      <ScrollView showsVerticalScrollIndicator={false}>
        {/* 2. Quick Actions */}
        <QuickActions />

        {/* 3. Rating Card */}
        <RatingCard />

        {/* 4. Banner */}
        <Banner />

        {/* Chính sách chăm sóc khách hàng và lối vào đặt lịch, tìm dịch vụ. */}
        <CustomerCommitments />

        {/* 5. Dịch Vụ Tóc */}
        <ServiceSection
          title="Dịch vụ tóc"
          services={hairServices.services}
          isLoading={hairServices.isLoading}
          error={hairServices.error}
          onReload={hairServices.reload}
        />

        {/* 6. Chăm sóc da */}
        <ServiceSection
          title="Chăm sóc da"
          services={skinCareServices.services}
          isLoading={skinCareServices.isLoading}
          error={skinCareServices.error}
          onReload={skinCareServices.reload}
        />

        {/* Căn lề dưới cùng để không bị lấp bởi Bottom Tab */}
        <View className="h-24" />
      </ScrollView>

      {/* Floating DHairBot với hiệu ứng nhịp thở */}
      <View className="absolute bottom-4 right-4 items-center justify-center">
        {/* Vòng hào quang tỏa ra */}
        <Animated.View
          pointerEvents="none"
          style={{
            transform: [{ scale: haloScale }],
            opacity: haloOpacity,
          }}
          className="absolute h-12 w-12 rounded-full bg-[#1a3673]"
        />

        {/* Nút chính */}
        <Animated.View style={{ transform: [{ scale: buttonScale }] }}>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Mở DHairBot tư vấn kiểu tóc"
            activeOpacity={0.85}
            onPress={() => router.push('/hair-advisor')}
            className="h-12 w-12 items-center justify-center rounded-full bg-[#1a3673] shadow-lg"
          >
            <MaterialCommunityIcons name="robot-outline" size={26} color="white" />
          </TouchableOpacity>
        </Animated.View>
      </View>
    </View>
  );
}