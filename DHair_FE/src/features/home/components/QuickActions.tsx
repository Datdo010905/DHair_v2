import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '@/features/auth/AuthContext';
import { getBookingOptions, type BookingOptions } from '@/features/booking/api';
import { apiGet } from '@/services/apiClient';
import { endpoints } from '@/services/endpoints';
import CustomerCommitments from './CustomerCommitments';

type Promotion = {
  MAKM: string;
  TENKM: string;
  MOTA: string | null;
  GIATRI: number | null;
  NGAYBD: string | null;
  NGAYKT: string | null;
  TRANGTHAI: string | null;
};

const actions = [
  { title: 'Ưu đãi', icon: 'gift-outline' },
  { title: 'Cam kết', icon: 'shield-checkmark-outline' },
  { title: 'Hệ thống Salon', icon: 'globe-outline' },
] as const;

type Panel = (typeof actions)[number]['title'];

function activePromotions(promotions: Promotion[]) {
  // Cùng quy tắc với hóa đơn: tính cả ngày kết thúc theo giờ Việt Nam.
  const today = new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10);
  return promotions.filter(
    (item) =>
      item.TRANGTHAI?.trim() === 'Đang áp dụng' &&
      item.GIATRI !== null &&
      item.GIATRI > 0 &&
      item.GIATRI <= 100 &&
      (!item.NGAYBD || item.NGAYBD.slice(0, 10) <= today) &&
      (!item.NGAYKT || item.NGAYKT.slice(0, 10) >= today),
  );
}

export default function QuickActions() {
  const { user } = useAuth();
  const insets = useSafeAreaInsets();
  const [panel, setPanel] = useState<Panel | null>(null);
  const [branches, setBranches] = useState<BookingOptions['branches']>([]);
  const [promotions, setPromotions] = useState<Promotion[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    if (!panel || panel === 'Cam kết') return;
    const controller = new AbortController();
    const { signal } = controller;
    async function load() {
      try {
        if (panel === 'Ưu đãi') {
          const offers = await apiGet<Promotion[]>(endpoints.promotions, signal);
          if (!signal.aborted) setPromotions(activePromotions(offers));
        } else {
          const options = await getBookingOptions('', signal);
          if (!signal.aborted) setBranches(options.branches);
        }
      } catch (err) {
        if (!signal.aborted)
          setError(err instanceof Error ? err.message : 'Không thể tải dữ liệu.');
      } finally {
        if (!signal.aborted) setLoading(false);
      }
    }
    load();
    return () => controller.abort();
  }, [panel, retry]);

  function openPanel(title: Panel) {
    setLoading(title !== 'Cam kết');
    setError('');
    if (panel === title) setRetry((value) => value + 1);
    setPanel(title);
  }

  function book(salonId?: string) {
    setPanel(null);
    if (user) {
      router.push({ pathname: '/(tabs)/booking', params: { salonId } });
    } else {
      router.push({ pathname: '/(auth)/login', params: { next: 'booking', salonId } });
    }
  }

  function showDirections(address: string) {
    const destination = encodeURIComponent(address);
    Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${destination}`).catch(() =>
      Alert.alert('Không mở được bản đồ', address),
    );
  }

  function renderContent() {
    if (!panel) return null;
    if (panel === 'Cam kết') {
      return (
        <CustomerCommitments
          onBook={() => book()}
          onExplore={() => {
            setPanel(null);
            router.push('/(tabs)/search');
          }}
        />
      );
    }
    if (loading)
      return <ActivityIndicator className="my-8" color="#1a3673" accessibilityLabel="Đang tải" />;
    if (error) {
      return (
        <View className="items-center py-5">
          <Text accessibilityRole="alert" className="text-center text-red-700">
            {error}
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => panel && openPanel(panel)}
            className="mt-3 rounded-xl bg-[#1a3673] px-5 py-3"
          >
            <Text className="font-bold text-white">Thử lại</Text>
          </Pressable>
        </View>
      );
    }
    if (panel === 'Ưu đãi') {
      if (!promotions.length)
        return (
          <Text className="py-6 text-center text-gray-600">Hiện chưa có ưu đãi đang áp dụng.</Text>
        );
      return promotions.map((item) => (
        <View key={item.MAKM} className="mb-3 rounded-2xl border border-[#dce5f3] bg-[#f5f8ff] p-4">
          <Text className="text-xl font-bold text-[#1a3673]">Giảm {item.GIATRI}%</Text>
          <Text className="mt-1 text-base font-semibold text-[#172b4d]">{item.TENKM}</Text>
          {!!item.MOTA && <Text className="mt-2 text-sm leading-5 text-gray-600">{item.MOTA}</Text>}
          <Text className="mt-3 text-sm text-[#52678c]">Mã ưu đãi: {item.MAKM}</Text>
          {item.NGAYKT && (
            <Text className="mt-1 text-sm text-[#52678c]">
              Áp dụng đến hết {item.NGAYKT.slice(0, 10).split('-').reverse().join('/')}
            </Text>
          )}
        </View>
      ));
    }
    if (!branches.length)
      return <Text className="py-6 text-center text-gray-600">Chưa có chi nhánh.</Text>;
    return branches.map((branch) => {
      const id = branch.MACHINHANH.trim();
      const address = branch.DIACHI?.trim();
      const name = branch.TENCHINHANH?.trim() || id;
      return (
        <View key={id} className="mb-3 rounded-2xl border border-[#dce5f3] p-4">
          <Text className="text-base font-bold text-[#172b4d]">{name}</Text>
          <Text className="mt-1 text-sm leading-5 text-gray-600">
            {address || 'Đang cập nhật địa chỉ'}
          </Text>
          <View className="mt-4 flex-row gap-3">
            {!!address && (
              <Pressable
                accessibilityRole="link"
                accessibilityLabel={`Chỉ đường đến ${name}`}
                onPress={() => showDirections(address)}
                className="min-h-11 flex-1 items-center justify-center rounded-xl bg-[#edf2fc]"
              >
                <Text className="font-semibold text-[#1a3673]">Chỉ đường</Text>
              </Pressable>
            )}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Đặt lịch tại ${name}`}
              onPress={() => book(id)}
              className="min-h-11 flex-1 items-center justify-center rounded-xl bg-[#1a3673]"
            >
              <Text className="font-semibold text-white">Đặt lịch</Text>
            </Pressable>
          </View>
        </View>
      );
    });
  }

  return (
    <View className="mt-6 flex-row justify-around px-4">
      {actions.map(({ title, icon }) => (
        <Pressable
          key={title}
          accessibilityRole="button"
          onPress={() => openPanel(title)}
          className="items-center"
        >
          <View className="mb-2 h-14 w-14 items-center justify-center rounded-full border border-gray-100 bg-white shadow-sm">
            <Ionicons name={icon} size={24} color="#1a3673" />
          </View>
          <Text className="text-sm text-gray-600">{title}</Text>
        </Pressable>
      ))}
      <Modal
        visible={!!panel}
        transparent
        animationType="slide"
        onRequestClose={() => setPanel(null)}
      >
        <View className="flex-1 justify-end bg-black/40">
          <Pressable accessible={false} className="flex-1" onPress={() => setPanel(null)} />
          <View
            className="max-h-[80%] rounded-t-3xl bg-white px-5"
            style={{ paddingBottom: insets.bottom + 12 }}
          >
            <View className="flex-row items-center justify-between py-3">
              <Text accessibilityRole="header" className="text-xl font-bold text-[#1a3673]">
                {panel === 'Cam kết' ? 'Chính sách & Cam kết' : panel}
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Đóng"
                className="h-11 w-11 items-center justify-center rounded-full bg-[#edf2fc]"
                onPress={() => setPanel(null)}
              >
                <Ionicons name="close" size={22} color="#1a3673" />
              </Pressable>
            </View>
            <ScrollView key={panel} style={{ flexShrink: 1 }}>
              {renderContent()}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}
