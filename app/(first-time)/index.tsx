import { colors } from "@/constants/Colors";
import { TextStlyes } from "@/constants/customText";
import { router } from "expo-router";
import { StyleSheet, Text, TouchableOpacity } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function Splash() {
  return (
    <SafeAreaView edges={["top"]} style={styles.container}>
      <Text style={[TextStlyes.header, { color: "#1E3A5F" }]}>MediTrack</Text>
      <Text style={[TextStlyes.subtitle, { color: "grey" }]}>
        Your health routine, organized.
      </Text>
      <Text style={TextStlyes.normal}>
        A little structure.{"\n"}More peace of mind.
      </Text>
      <TouchableOpacity
        style={styles.btn}
        activeOpacity={0.3}
        onPress={() => {
          router.push({ pathname: "/(first-time)/welcome" });
        }}
      >
        <Text>Welcome to MediTrack</Text>
      </TouchableOpacity>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.light.background,
    paddingHorizontal: 20,
    flex: 1,
    flexDirection: "column",
    justifyContent: "center",
    alignItems: "flex-start",
  },
  btn: {
    alignSelf: "center",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 16,
    width: "90%",
    marginTop: 40,
    padding: 14,
    backgroundColor: "#5B9FE8",
  },
});
