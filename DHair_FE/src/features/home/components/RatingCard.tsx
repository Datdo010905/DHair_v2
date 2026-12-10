import { Ionicons } from '@expo/vector-icons'; // Icon có sẵn trong Expo
import { Image, Text, View } from 'react-native';

export default function RatingCard() {
  return (
    <View className="mx-4 mt-6 bg-[#1a3673] p-4 rounded-2xl flex-row items-center gap-4">
      <Image
        source={require('../../../../assets/img/logoDHair_V1_1.png')}
        resizeMode="contain"
        accessibilityLabel="DHair"
        className="h-14 w-14"
      />
      <View className="flex-1">
        <Text className="text-[#ffffff] font-bold text-sm mb-1">CHẤT LƯỢNG PHỤC VỤ TẬN TÌNH</Text>
        <View className="flex-row">
          {[1, 2, 3, 4, 5].map((star) => (
            <Ionicons key={star} name="star" size={20} color="#ffb800" />
          ))}
        </View>
      </View>
    </View>
  );
}
