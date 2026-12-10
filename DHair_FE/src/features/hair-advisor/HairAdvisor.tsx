import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import ServiceSearchCard from '@/features/services/components/ServiceSearchCard';
import type { ServiceSummary } from '@/features/services/types';
import { apiGet, apiRequest } from '@/services/apiClient';
import { endpoints } from '@/services/endpoints';
import { SafeAreaView } from 'react-native-safe-area-context';

type Message = {
  id: number;
  role: 'assistant' | 'user';
  text: string;
  services?: ServiceSummary[];
};

const welcomeMessage: Message = {
  id: 0,
  role: 'assistant',
  text: 'Chào bạn! Mình là DHairBot, trợ lý kiểu tóc của DHair. Bạn đang muốn thay đổi diện mạo hay tìm một kiểu tóc dễ chăm sóc? Hãy chia sẻ kiểu tóc bạn thích nhé.',
};

const suggestions = [
  'Kiểu tóc hợp khuôn mặt tròn',
  'Tóc mỏng nên chọn kiểu nào?',
  'Mình thích tóc ngắn, dễ chăm sóc',
];

export default function HairAdvisor() {
  const [messages, setMessages] = useState<Message[]>([welcomeMessage]);
  const [draft, setDraft] = useState('');
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const nextMessageId = useRef(1);
  const pending = useRef<AbortController | null>(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [popular, setPopular] = useState<ServiceSummary[]>([]);
  const [popularStatus, setPopularStatus] = useState('Đang tải dịch vụ…');
  const [showPopular, setShowPopular] = useState(false);
  const canSend = !!draft.trim() && !sending;

  useEffect(() => {
    const controller = new AbortController();
    apiGet<ServiceSummary[]>(endpoints.services.popular, controller.signal)
      .then((services) => {
        if (controller.signal.aborted) return;
        setPopular(services);
        setPopularStatus(services.length ? '' : 'Chưa có lượt sử dụng để xếp hạng.');
      })
      .catch(() => {
        if (!controller.signal.aborted) setPopularStatus('Chưa tải được dịch vụ phổ biến.');
      });
    return () => {
      controller.abort();
      pending.current?.abort();
    };
  }, []);

  async function sendMessage(text: string) {
    const content = text.trim();
    if (!content || pending.current) return;
    const controller = new AbortController();
    pending.current = controller;
    const question: Message = { id: nextMessageId.current++, role: 'user', text: content };
    // Bỏ lời chào và gửi tối đa 9 cặp hỏi đáp trước câu hỏi mới theo giới hạn của API.
    const history = [...messages.slice(1).slice(-18), question].map(({ role, text }) => ({
      role,
      text,
    }));
    setSending(true);
    setError('');
    setDraft('');
    setMessages((current) => [...current, question]);
    try {
      const data = await apiRequest<{ reply: string; services: ServiceSummary[] }>(
        endpoints.hairAdvisor,
        {
          json: { messages: history },
          signal: controller.signal,
          timeoutMs: 35000,
        },
      );
      if (controller.signal.aborted) return;
      if (!data?.reply?.trim()) throw new Error('Chưa nhận được câu trả lời. Vui lòng thử lại.');
      const answer: Message = {
        id: nextMessageId.current++,
        role: 'assistant',
        text: data.reply,
        services: data.services,
      };
      setMessages((current) => [...current, answer]);
    } catch (err) {
      if (controller.signal.aborted) return;
      setMessages((current) => current.filter((message) => message.id !== question.id));
      setDraft(content);
      setError(err instanceof Error ? err.message : 'Chưa thể kết nối DHairBot.');
    } finally {
      if (pending.current === controller) {
        pending.current = null;
        setSending(false);
      }
    }
  }

  function resetConversation() {
    pending.current?.abort();
    pending.current = null;
    setSending(false);
    setError('');
    setMessages([welcomeMessage]);
    setDraft('');
    scrollRef.current?.scrollTo({ y: 0, animated: true });
  }

  function goBack() {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(tabs)/home');
    }
  }

  return (
    <SafeAreaView style={styles.screen}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.container}
      >
        <View className="flex-row items-center gap-3 border-b border-[#e4eaf3] bg-white px-4 py-3">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Quay lại"
            onPress={goBack}
            className="h-11 w-11 items-center justify-center rounded-full bg-[#f1f5fa]"
          >
            <Ionicons name="arrow-back" size={22} color="#1a3673" />
          </Pressable>
          <View className="h-11 w-11 items-center justify-center rounded-2xl bg-[#1a3673]">
            <MaterialCommunityIcons name="robot-outline" size={22} color="#ffffff" />
          </View>
          <View className="flex-1">
            <Text accessibilityRole="header" className="text-lg font-bold text-[#172b4d]">
              DHairBot
            </Text>
            <Text className="mt-0.5 text-xs text-[#64748b]">Trợ lý tư vấn kiểu tóc</Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Bắt đầu hội thoại mới"
            onPress={resetConversation}
            className="h-11 w-11 items-center justify-center rounded-full bg-[#f1f5fa]"
          >
            <Ionicons name="create-outline" size={22} color="#1a3673" />
          </Pressable>
        </View>

        <View className="flex-row items-center justify-center gap-2 bg-[#edf2fc] px-4 py-2">
          <Ionicons name="information-circle-outline" size={16} color="#52678c" />
          <Text className="flex-shrink text-xs leading-5 text-[#52678c]">
            Gợi ý từ AI · Stylist sẽ tư vấn thêm khi bạn đến salon
          </Text>
        </View>

        <ScrollView
          ref={scrollRef}
          contentContainerStyle={styles.conversation}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          showsVerticalScrollIndicator={false}
          onContentSizeChange={() => {
            if (messages.length > 1) scrollRef.current?.scrollToEnd({ animated: true });
          }}
        >
          <View className="mb-4 rounded-2xl bg-[#edf2fc] p-3">
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded: showPopular }}
              onPress={() => setShowPopular((value) => !value)}
              className="min-h-11 flex-row items-center gap-2"
            >
              <Ionicons name="cut-outline" size={20} color="#1a3673" />
              <Text className="flex-1 font-semibold text-[#172b4d]">
                Góc cảm hứng · Dịch vụ phổ biến
              </Text>
              <Ionicons
                name={showPopular ? 'chevron-up' : 'chevron-down'}
                size={18}
                color="#1a3673"
              />
            </Pressable>
            {showPopular && (
              <View>
                {!!popularStatus && <Text className="text-sm text-[#52678c]">{popularStatus}</Text>}
                {popular.map((service) => (
                  <ServiceSearchCard key={service.MADV} service={service} />
                ))}
              </View>
            )}
          </View>

          {messages.map((message) => {
            const isUser = message.role === 'user';
            return (
              <View key={message.id} className={`mb-4 ${isUser ? 'items-end' : 'items-start'}`}>
                <Text className="mb-1.5 px-1 text-[11px] font-semibold text-[#6780a3]">
                  {isUser ? 'Bạn' : 'DHairBot'}
                </Text>
                <View
                  style={styles.bubble}
                  className={`rounded-2xl px-4 py-3 ${isUser ? 'rounded-tr-sm bg-[#1a3673]' : 'rounded-tl-sm border border-[#e4eaf3] bg-white'}`}
                >
                  <Text
                    selectable
                    className={`text-sm leading-6 ${isUser ? 'text-white' : 'text-[#344563]'}`}
                  >
                    {message.text}
                  </Text>
                </View>
                {!!message.services?.length && (
                  <View className="mt-2 w-full">
                    {message.services.map((service) => (
                      <ServiceSearchCard key={service.MADV} service={service} />
                    ))}
                  </View>
                )}
              </View>
            );
          })}

          {messages.length === 1 && (
            <View className="mb-6 gap-2">
              <Text className="mb-1 text-xs font-semibold text-[#6780a3]">
                BẮT ĐẦU VỚI MỘT GỢI Ý
              </Text>
              {suggestions.map((suggestion) => (
                <Pressable
                  key={suggestion}
                  accessibilityRole="button"
                  onPress={() => sendMessage(suggestion)}
                  className="min-h-12 flex-row items-center gap-3 rounded-xl border border-[#dce5f3] bg-white px-4 py-3"
                >
                  <Ionicons name="chatbubble-ellipses-outline" size={18} color="#6780a3" />
                  <Text className="flex-1 text-sm text-[#344563]">{suggestion}</Text>
                  <Ionicons name="arrow-forward" size={16} color="#6780a3" />
                </Pressable>
              ))}
            </View>
          )}

          {sending && (
            <Text accessibilityLiveRegion="polite" className="text-sm text-[#52678c]">
              DHairBot đang trả lời…
            </Text>
          )}
        </ScrollView>

        <View className="border-t border-[#e4eaf3] bg-white px-4 pb-2 pt-3">
          {!!error && (
            <View className="mb-2 flex-row items-center gap-2">
              <Text accessibilityRole="alert" className="flex-1 text-sm text-red-700">
                {error}
              </Text>
              <Pressable
                accessibilityRole="button"
                disabled={!canSend}
                onPress={() => sendMessage(draft)}
                className="min-h-11 justify-center px-2"
              >
                <Text className="font-bold text-[#1a3673]">Thử lại</Text>
              </Pressable>
            </View>
          )}
          <View className="flex-row items-end gap-2 rounded-2xl border border-[#dce5f3] bg-[#f7f9fc] p-2">
            <TextInput
              accessibilityLabel="Tin nhắn tư vấn kiểu tóc"
              value={draft}
              onChangeText={setDraft}
              placeholder="Bạn muốn kiểu tóc như thế nào?"
              placeholderTextColor="#8290a6"
              editable={!sending}
              multiline
              maxLength={1000}
              style={styles.input}
              className="flex-1 px-2 py-3 text-sm text-[#172b4d]"
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Gửi tin nhắn"
              accessibilityState={{ disabled: !canSend }}
              disabled={!canSend}
              onPress={() => sendMessage(draft)}
              className={`h-11 w-11 items-center justify-center rounded-xl ${canSend ? 'bg-[#1a3673]' : 'bg-[#e1e7f0]'}`}
            >
              <Ionicons name="arrow-up" size={22} color={canSend ? '#ffffff' : '#8290a6'} />
            </Pressable>
          </View>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/(tabs)/booking')}
            className="min-h-11 items-center justify-center"
          >
            <Text className="text-sm font-semibold text-[#1a3673]">Đặt lịch với stylist</Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#f7f9fc' },
  container: { flex: 1, width: '100%', maxWidth: 720, alignSelf: 'center' },
  conversation: { padding: 20, paddingBottom: 24 },
  bubble: { maxWidth: '92%' },
  input: { minHeight: 44, maxHeight: 120, textAlignVertical: 'top' },
});
