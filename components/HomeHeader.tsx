import React from "react";
import { View, Text, StyleSheet, TouchableOpacity, Image } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { auth } from "../firebaseConfig";

type Props = {
  onMenuPress: () => void;
  onNotificationsPress: () => void;
  notificationCount?: number;
};

const HomeHeader: React.FC<Props> = ({
  onMenuPress,
  onNotificationsPress,
  notificationCount = 0,
}) => {
  const hasUnread = notificationCount > 0;

  return (
    <View style={styles.wrapper}>
      <View style={styles.leftRow}>
        <TouchableOpacity
          style={styles.menuBtn}
          activeOpacity={0.8}
          onPress={onMenuPress}
        >
          <Ionicons name="menu-outline" size={24} color="#92400E" />
        </TouchableOpacity>

        <View style={styles.brandRow}>
          <View style={styles.logoBox}>
            <Image
              source={require("../assets/ziffy-icon.png")}
              style={styles.logoImage}
              resizeMode="contain"
            />
          </View>
          <Text style={styles.brandText}>Ziffy</Text>
        </View>
      </View>

      <View style={styles.rightRow}>
        <TouchableOpacity
          style={styles.notificationBtn}
          activeOpacity={0.8}
          onPress={onNotificationsPress}
        >
          <Ionicons name="notifications-outline" size={24} color="#92400E" />
          {hasUnread && (
            <View style={styles.notificationBadge}>
              <Text style={styles.notificationCount}>
                {notificationCount > 9 ? "9+" : notificationCount}
              </Text>
            </View>
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
};

export default HomeHeader;

const styles = StyleSheet.create({
  wrapper: {
    paddingTop: 45,
    paddingBottom: 20,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#FFF7ED",
    borderBottomWidth: 1,
    borderBottomColor: "#FED7AA",
  },
  leftRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  menuBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 16,
    shadowColor: "#92400E",
    shadowOpacity: 0.15,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 10,
    elevation: 8,
  },
  brandRow: {
    flexDirection: "row",
    alignItems: "center",
  },
logoBox: {
  width: 40,
  height: 40,
  borderRadius: 10, // ✅ rounded square
  backgroundColor: "#FFFFFF",
  alignItems: "center",
  justifyContent: "center",
  marginRight: 10,
  borderWidth: 1,
  borderColor: "#FED7AA",
  shadowColor: "#92400E",
  shadowOpacity: 0.15,
  shadowOffset: { width: 0, height: 3 },
  shadowRadius: 6,
  elevation: 5,
},
  brandText: {
    fontSize: 24,
    fontWeight: "900",
    color: "#111827",
    letterSpacing: 0.4,
  },
  rightRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  notificationBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#92400E",
    shadowOpacity: 0.15,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 10,
    elevation: 8,
  },
  notificationBadge: {
    position: "absolute",
    top: -4,
    right: -4,
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: "#EF4444",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 4,
    shadowColor: "#EF4444",
    shadowOpacity: 0.4,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 6,
    elevation: 4,
  },
  notificationCount: {
    color: "#FFFFFF",
    fontSize: 11,
    fontWeight: "800",
  },
  logoImage: {
    width: 80,
    height: 80,
  },
});
