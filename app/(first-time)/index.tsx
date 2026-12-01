import { Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function Splash() {
  return (
    <View>
      <SafeAreaView edges={["top"]}>
        <Text>What is the name of the pet</Text>
      </SafeAreaView>
    </View>
  );
}
