import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  Alert,
  Image,
  ScrollView,
  StyleSheet,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { confirmPasswordReset, requestPasswordReset } from '../api';

export default function ForgotPasswordForm() {
  const [phoneNumber, setPhoneNumber] = useState('');
  const [email, setEmail] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [otpSent, setOtpSent] = useState(false);
  const [otp, setOtp] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [resendAt, setResendAt] = useState(0);
  const safeAreaInsets = useSafeAreaInsets();

  // Tính theo thời điểm để bộ đếm vẫn đúng khi khách chuyển sang ứng dụng email.
  useEffect(() => {
    if (!resendAt) return;
    const timer = setInterval(() => {
      const remaining = Math.max(0, Math.ceil((resendAt - Date.now()) / 1000));
      setSecondsLeft(remaining);
      if (!remaining) clearInterval(timer);
    }, 1000);
    return () => clearInterval(timer);
  }, [resendAt]);

  // Loại ký tự không phải số, kể cả khi người dùng dán nội dung vào ô nhập.
  const handlePhoneNumberChange = (text: string) => {
    const digitsOnly = text.replace(/\D/g, '');
    const limitedPhoneNumber = digitsOnly.slice(0, 10);
    setPhoneNumber(limitedPhoneNumber);
  };

  // Kiểm tra dữ liệu trước khi gửi yêu cầu lên Backend.
  const validateForm = () => {
    if (!phoneNumber.trim()) {
      Alert.alert('Thông báo', 'Vui lòng nhập số điện thoại!');
      return false;
    }
    if (!/^\d{10}$/.test(phoneNumber)) {
      Alert.alert('Thông báo', 'Số điện thoại phải có đúng 10 chữ số!');
      return false;
    }
    if (!email.trim()) {
      Alert.alert('Thông báo', 'Vui lòng nhập email!');
      return false;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      Alert.alert('Thông báo', 'Email không hợp lệ!');
      return false;
    }

    return true;
  };

  const sendOtp = async () => {
    if (isSubmitting || secondsLeft > 0 || !validateForm()) return;

    setIsSubmitting(true);
    try {
      await requestPasswordReset({ phone: phoneNumber, email });
      setOtp('');
      setOtpSent(true);
      setSecondsLeft(60);
      setResendAt(Date.now() + 60000);
    } catch (error) {
      Alert.alert('Thông báo', error instanceof Error ? error.message : 'Không thể gửi OTP.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const resetPassword = async () => {
    if (isSubmitting) return;
    if (otp.length !== 6) {
      Alert.alert('Thông báo', 'Vui lòng nhập đủ 6 chữ số của mã OTP.');
      return;
    }
    if (password.trim().length < 6 || password.length > 50) {
      Alert.alert('Thông báo', 'Mật khẩu mới cần từ 6 đến 50 ký tự.');
      return;
    }
    if (confirmation !== password) {
      Alert.alert('Thông báo', 'Mật khẩu xác nhận không khớp.');
      return;
    }

    setIsSubmitting(true);
    try {
      await confirmPasswordReset({ phone: phoneNumber, otp, newPassword: password });
      Alert.alert(
        'Đặt lại mật khẩu thành công',
        'Hãy đăng nhập bằng mật khẩu mới.',
        [{ text: 'Đăng nhập', onPress: () => router.dismissTo('/(auth)/login') }],
        { cancelable: false },
      );
    } catch (error) {
      Alert.alert(
        'Thông báo',
        error instanceof Error ? error.message : 'Không thể đặt lại mật khẩu.',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const editContact = () => {
    setOtpSent(false);
    setOtp('');
    setPassword('');
    setConfirmation('');
  };

  const canSend = !isSubmitting && secondsLeft === 0;
  const submitDisabled = otpSent ? isSubmitting : !canSend;
  const sendLabel = secondsLeft > 0 ? `Gửi lại sau ${secondsLeft}s` : 'Gửi mã OTP';
  const submitButtonText = otpSent ? 'Đặt lại mật khẩu' : sendLabel;

  return (
    <ScrollView
      className="flex-1 bg-white"
      contentContainerStyle={[styles.scrollContent, { paddingBottom: safeAreaInsets.bottom }]}
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
    >
      {/* Nhận diện DHair, đồng bộ giữa các trang tài khoản. */}
      <View className="bg-[#1a3673] pt-9 pb-9 px-6 items-center shadow-sm mb-6">
        <Image
          source={require('../../../../assets/img/logoDHair.png')}
          style={styles.logo}
          resizeMode="contain"
          accessibilityLabel="DHair"
        />
        <Text className="text-gray-200 text-lg font-medium tracking-wide text-center">
          DHair - Cắt tóc theo phong cách của bạn!
        </Text>
      </View>

      {/* Nội dung form và các nút điều hướng. */}
      <View className="px-6 justify-center pb-8">
        <View className="mb-6 items-center">
          <Text className="text-2xl font-bold text-[#1a3673] text-center">
            {otpSent ? 'ĐẶT LẠI MẬT KHẨU' : 'QUÊN MẬT KHẨU'}
          </Text>
          <Text className="text-gray-500 mt-1 text-center">
            {otpSent
              ? `Nếu thông tin khớp, bạn sẽ nhận được OTP tại ${email.trim()}. Mã có hiệu lực 5 phút.`
              : 'Nhập số điện thoại và email đã đăng ký để nhận mã OTP.'}
          </Text>
        </View>

        {otpSent ? (
          <View key="reset">
            <Text className="text-gray-700 font-semibold mb-2">Mã OTP</Text>
            <TextInput
              accessibilityLabel="Mã OTP"
              placeholder="Nhập 6 chữ số"
              keyboardType="number-pad"
              autoComplete="one-time-code"
              editable={!isSubmitting}
              value={otp}
              onChangeText={(text) => setOtp(text.replace(/\D/g, '').slice(0, 6))}
              className="border border-gray-300 rounded-xl px-4 py-3 bg-gray-50 text-gray-800"
            />
            <TouchableOpacity
              disabled={!canSend}
              onPress={sendOtp}
              accessibilityRole="button"
              className="self-end py-3"
            >
              <Text className={canSend ? 'font-bold text-[#1a3673]' : 'text-gray-500'}>
                {secondsLeft > 0 ? sendLabel : 'Gửi lại OTP'}
              </Text>
            </TouchableOpacity>

            <Text className="text-gray-700 font-semibold mb-2">Mật khẩu mới</Text>
            <TextInput
              accessibilityLabel="Mật khẩu mới"
              placeholder="Từ 6 đến 50 ký tự"
              secureTextEntry
              autoComplete="new-password"
              autoCapitalize="none"
              editable={!isSubmitting}
              value={password}
              onChangeText={setPassword}
              className="border border-gray-300 rounded-xl px-4 py-3 bg-gray-50 text-gray-800 mb-4"
            />
            <Text className="text-gray-700 font-semibold mb-2">Xác nhận mật khẩu</Text>
            <TextInput
              accessibilityLabel="Xác nhận mật khẩu"
              placeholder="Nhập lại mật khẩu mới"
              secureTextEntry
              autoComplete="new-password"
              autoCapitalize="none"
              editable={!isSubmitting}
              value={confirmation}
              onChangeText={setConfirmation}
              className="border border-gray-300 rounded-xl px-4 py-3 bg-gray-50 text-gray-800 mb-4"
            />
          </View>
        ) : (
          <View key="contact">
            <View className="mb-4">
              <Text className="text-gray-700 font-semibold mb-2">Số điện thoại</Text>
              <View className="flex-row items-center border border-gray-300 rounded-xl px-4 py-3 bg-gray-50">
                <Ionicons name="call-outline" size={20} color="#6b7280" style={styles.inputIcon} />
                <TextInput
                  placeholder="Nhập số điện thoại đã đăng ký"
                  placeholderTextColor="#9ca3af"
                  accessibilityLabel="Số điện thoại"
                  editable={!isSubmitting}
                  value={phoneNumber}
                  onChangeText={handlePhoneNumberChange}
                  keyboardType="phone-pad"
                  maxLength={10}
                  autoComplete="tel"
                  className="flex-1 min-w-0 text-gray-800"
                />
              </View>
            </View>

            <View className="mb-4">
              <Text className="text-gray-700 font-semibold mb-2">Email</Text>
              <View className="flex-row items-center border border-gray-300 rounded-xl px-4 py-3 bg-gray-50">
                <Ionicons name="mail-outline" size={20} color="#6b7280" style={styles.inputIcon} />
                <TextInput
                  placeholder="Nhập email đã đăng ký"
                  placeholderTextColor="#9ca3af"
                  accessibilityLabel="Email"
                  editable={!isSubmitting}
                  value={email}
                  onChangeText={setEmail}
                  keyboardType="email-address"
                  autoComplete="email"
                  autoCapitalize="none"
                  autoCorrect={false}
                  maxLength={100}
                  className="flex-1 min-w-0 text-gray-800"
                />
              </View>
            </View>
          </View>
        )}

        <TouchableOpacity
          onPress={otpSent ? resetPassword : sendOtp}
          disabled={submitDisabled}
          accessibilityRole="button"
          accessibilityState={{ disabled: submitDisabled, busy: isSubmitting }}
          style={submitDisabled ? styles.disabledButton : undefined}
          className="bg-[#1a3673] py-4 rounded-xl items-center shadow-md mt-2 mb-4"
        >
          <Text className="text-white font-bold text-lg">
            {isSubmitting ? 'Đang xử lý...' : submitButtonText}
          </Text>
        </TouchableOpacity>
        {otpSent && (
          <TouchableOpacity
            disabled={isSubmitting}
            onPress={editContact}
            accessibilityRole="button"
            className="self-center py-2"
          >
            <Text className="text-[#1a3673] font-semibold">Sửa số điện thoại hoặc email</Text>
          </TouchableOpacity>
        )}
        <TouchableOpacity
          onPress={() => router.dismissTo('/(auth)/login')}
          accessibilityRole="link"
          className="self-center py-2 mt-4"
        >
          <Text className="text-[#1a3673] font-bold">Quay lại đăng nhập</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

// NativeWind dùng cho bố cục, màu sắc; StyleSheet giữ các thông số lặp lại.
const styles = StyleSheet.create({
  scrollContent: {
    flexGrow: 1,
  },
  logo: {
    width: 200,
    height: 100,
    marginBottom: 8,
  },
  inputIcon: {
    marginRight: 10,
  },
  disabledButton: {
    opacity: 0.6,
  },
});
