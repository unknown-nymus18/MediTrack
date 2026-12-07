import Calendar from "@/components/Calendar";
import { View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function History() {
  return (
    <View>
      <SafeAreaView>
        <Calendar></Calendar>
      </SafeAreaView>
    </View>
  );
}
