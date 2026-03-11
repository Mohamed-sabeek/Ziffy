// screens/TermsScreen.tsx
import React from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";

export default function TermsScreen({ navigation }: any) {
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
        <Text style={styles.title}>Terms of Service</Text>
        <View style={styles.headerSpacer} />
      </View>

      {/* Content */}
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.sectionTitle}>1. Acceptance of Terms</Text>
        <Text style={styles.text}>
          By accessing or using the Ziffy app, you agree to comply with and be
          bound by these Terms of Service. If you do not agree to these terms,
          please do not use the app.
        </Text>

        <Text style={styles.sectionTitle}>2. User Accounts</Text>
        <Text style={styles.text}>
          You are responsible for providing accurate information including your
          phone number and delivery address. All activities performed through
          your account are your responsibility. Ziffy may suspend or terminate
          accounts found to be misused.
        </Text>

        <Text style={styles.sectionTitle}>3. Products & Pricing</Text>
        <Text style={styles.text}>
          All products listed in the app are subject to availability. Prices,
          offers, and product details may change at any time. Product images are
          shown for reference purposes only.
        </Text>

        <Text style={styles.sectionTitle}>4. Orders</Text>
        <Text style={styles.text}>
          Orders placed through Ziffy are subject to store acceptance. If an
          item is unavailable, the order may be modified or cancelled after
          informing the user. Fake or fraudulent orders are strictly prohibited.
        </Text>

        <Text style={styles.sectionTitle}>5. Payment Method</Text>
        <Text style={styles.text}>
          Ziffy currently supports Cash on Delivery (COD) only. Full payment
          must be made at the time of delivery. Refusal to pay after order
          confirmation may result in account suspension or permanent
          restriction.
        </Text>

        <Text style={styles.sectionTitle}>6. Delivery</Text>
        <Text style={styles.text}>
          Delivery times displayed in the app are estimates and may vary due to
          traffic, weather, or operational reasons. Users must be available at
          the provided address and contact number during delivery.
        </Text>

        <Text style={styles.sectionTitle}>7. Cancellations</Text>
        <Text style={styles.text}>
          Orders may be cancelled before dispatch. Repeated cancellations,
          refusal to accept delivery, or fake orders may lead to account
          restriction without prior notice.
        </Text>

        <Text style={styles.sectionTitle}>8. User Conduct</Text>
        <Text style={styles.text}>
          Users must not misuse the app, abuse delivery partners, provide false
          information, or attempt to harm the platform or its services in any
          way.
        </Text>

        <Text style={styles.sectionTitle}>9. Limitation of Liability</Text>
        <Text style={styles.text}>
          Ziffy is not responsible for any indirect, incidental, or
          consequential damages resulting from the use of the app, delivery
          delays, or product availability issues.
        </Text>

        <Text style={styles.sectionTitle}>10. Changes to Terms</Text>
        <Text style={styles.text}>
          These Terms of Service may be updated at any time. Continued use of
          the app after changes indicates acceptance of the updated terms.
        </Text>

        <Text style={styles.sectionTitle}>11. Contact & Support</Text>
        <Text style={styles.text}>
          For any questions or concerns regarding these terms, please contact us
          through the Customer Support section available within the app.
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
