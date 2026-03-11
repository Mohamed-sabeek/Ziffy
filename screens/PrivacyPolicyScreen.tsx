// screens/PrivacyPolicyScreen.tsx
import React from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";

export default function PrivacyPolicyScreen({ navigation }: any) {
  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
        >
          <Ionicons name="arrow-back-outline" size={24} color="#92400E" />
        </TouchableOpacity>
        <Text style={styles.title}>Privacy Policy</Text>
        <View style={styles.headerSpacer} />
      </View>

      {/* Content */}
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.sectionTitle}>1. Introduction</Text>
        <Text style={styles.text}>
          Ziffy respects your privacy and is committed to protecting your
          personal information. This Privacy Policy explains how we collect,
          use, and safeguard your data when you use our app.
        </Text>

        <Text style={styles.sectionTitle}>2. Information We Collect</Text>
        <Text style={styles.text}>
          We may collect personal information such as your name, phone number,
          delivery address, order details, and order history. We may also
          collect approximate location information when required for delivery
          services.
        </Text>

        <Text style={styles.sectionTitle}>3. How We Use Your Information</Text>
        <Text style={styles.text}>
          Your information is used to process orders, arrange deliveries,
          provide customer support, send important order updates, and improve
          the overall performance of the app.
        </Text>

        <Text style={styles.sectionTitle}>4. Location Information</Text>
        <Text style={styles.text}>
          Location access is optional and used only to check service
          availability and help delivery partners reach your address accurately.
          Ziffy does not track location in the background.
        </Text>

        <Text style={styles.sectionTitle}>5. Data Sharing</Text>
        <Text style={styles.text}>
          Your information may be shared only with relevant stores and delivery
          partners for fulfilling your orders. We do not sell, rent, or trade
          your personal data to third parties.
        </Text>

        <Text style={styles.sectionTitle}>6. Data Security</Text>
        <Text style={styles.text}>
          We store user data securely using trusted backend services and
          restrict access to authorized personnel only. Reasonable security
          measures are taken to protect your data from unauthorized access.
        </Text>

        <Text style={styles.sectionTitle}>7. User Rights</Text>
        <Text style={styles.text}>
          You may request to update or delete your personal information by
          contacting customer support through the app.
        </Text>

        <Text style={styles.sectionTitle}>8. Changes to This Policy</Text>
        <Text style={styles.text}>
          This Privacy Policy may be updated from time to time. Continued use of
          the app after changes indicates your acceptance of the updated policy.
        </Text>

        <Text style={styles.sectionTitle}>9. Contact Us</Text>
        <Text style={styles.text}>
          If you have any questions or concerns regarding this Privacy Policy,
          please contact us through the Customer Support section inside the app.
        </Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FFF7ED",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingTop: 40,
    paddingBottom: 12,
    paddingHorizontal: 20,
    backgroundColor: "#FFF7ED",
    borderBottomWidth: 1,
    borderBottomColor: "#FED7AA",
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#92400E",
    shadowOpacity: 0.12,
    shadowOffset: { width: 0, height: 3 },
    shadowRadius: 8,
    elevation: 4,
  },
  title: {
    flex: 1,
    marginLeft: 16,
    fontSize: 22,
    fontWeight: "800",
    color: "#111827",
  },
  headerSpacer: {
    width: 40,
    height: 40,
  },
  scroll: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 20,
    paddingVertical: 16,
    paddingBottom: 32,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#92400E",
    marginTop: 12,
    marginBottom: 6,
  },
  text: {
    fontSize: 14,
    color: "#4B5563",
    lineHeight: 20,
  },
});
