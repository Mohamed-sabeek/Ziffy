import React from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  useWindowDimensions,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";

type Props = {
  onPressCTA?: () => void;
};

const HomeBanner: React.FC<Props> = ({ onPressCTA }) => {
  const { width } = useWindowDimensions();
  const bannerHeight = Math.min(width * 0.5, 240);

  return (
    <View style={styles.container}>
      <View
        style={[
          styles.bgImage,
          styles.fallbackGradient,
          { height: bannerHeight },
        ]}
      >
        <View style={styles.overlayContent}>
          <Text style={styles.badgeTextFallback}>🥬 FRESH & FAST</Text>

          <View style={styles.titleGroup}>
            <Text style={styles.titleFallback}>Groceries</Text>
            <Text style={styles.titleAccentFallback}>Delivered To You</Text>
          </View>

          <Text style={styles.subtitleFallback}>
            Order from nearby stores and get delivery under 30 minutes.
          </Text>

          <TouchableOpacity
            style={styles.ctaBtnFallback}
            activeOpacity={0.8}
            onPress={onPressCTA}
          >
            <Text style={styles.ctaTextFallback}>Start Shopping</Text>
            <Ionicons name="arrow-forward" size={20} color="#F97316" />
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
};

export default HomeBanner;

const styles = StyleSheet.create({
  container: {
    width: "100%",
  },
  bgImage: {
    width: "100%",
    borderRadius: 28,
    overflow: "hidden",
  },
  fallbackGradient: {
    backgroundColor: "#F97316",
  },
  overlayContent: {
    flex: 1,
    justifyContent: "center",
    paddingHorizontal: 20,
    paddingVertical: 20,
  },
  titleGroup: {
    marginBottom: 12,
  },
  badgeTextFallback: {
    alignSelf: "flex-start",
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 24,
    backgroundColor: "rgba(255, 255, 255, 0.22)",
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "800",
    marginBottom: 10,
  },
  titleFallback: {
    fontSize: 26,
    fontWeight: "900",
    color: "#FFFFFF",
    lineHeight: 32,
  },
  titleAccentFallback: {
    fontSize: 26,
    fontWeight: "900",
    color: "#FED7AA",
    lineHeight: 32,
  },
  subtitleFallback: {
    fontSize: 15,
    color: "rgba(255, 255, 255, 0.95)",
    fontWeight: "600",
    lineHeight: 22,
    marginBottom: 18,
    maxWidth: "90%",
  },
  ctaBtnFallback: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 28,
    paddingVertical: 14,
    borderRadius: 26,
    shadowColor: "#FFFFFF",
    shadowOpacity: 0.35,
    shadowOffset: { width: 0, height: 6 },
    shadowRadius: 16,
    elevation: 10,
  },
  ctaTextFallback: {
    fontSize: 16,
    fontWeight: "900",
    color: "#F97316",
    marginRight: 12,
    letterSpacing: 0.4,
  },
});
