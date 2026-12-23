import { ScrollView, View, Text, StyleSheet, Linking, TouchableOpacity, Image } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Stack } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import * as WebBrowser from "expo-web-browser";
import * as Application from "expo-application";
import { Colors, Radius, Shadows } from "@/constants/Colors";
import { WEB_BASE } from "@/lib/api";

const SUPPORT_EMAIL = "support@aanganstay.com";
const SUPPORT_PHONE = "+91 96467 89103";
const COMPANY = "Meera Stay India Private Limited";
const COMPANY_CIN = "U55101HR2026PTC151172";
const COMPANY_OFFICE = "223/8 Krishna Colony, Bhiwani, Haryana 127021";
const COMPANY_GSTIN = "06AAVCM5796R1Z1";

// In-app browser sheet (SFSafariViewController page-sheet / Chrome Custom Tab)
// — the user never leaves the app for legal pages.
const openWeb = (url: string) =>
  WebBrowser.openBrowserAsync(url, {
    presentationStyle: WebBrowser.WebBrowserPresentationStyle.PAGE_SHEET,
  });

export default function AboutScreen() {
  const version = Application.nativeApplicationVersion ?? "1.0.0";
  const build = Application.nativeBuildVersion ?? "1";

  return (
    <SafeAreaView style={styles.safe} edges={["bottom"]}>
      <Stack.Screen options={{ title: "About", headerBackTitle: "Back" }} />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {/* Logo + tagline */}
        <View style={styles.hero}>
          <View style={styles.logoCircle}>
            <Text style={styles.logoText}>A</Text>
          </View>
          <Text style={styles.appName}>Aangan Stay</Text>
          <Text style={styles.tagline}>Real homes, real hosts, all over India</Text>
          <Text style={styles.version}>Version {version} ({build})</Text>
        </View>

        {/* About blurb */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>About Aangan Stay</Text>
          <Text style={styles.body}>
            The aangan is the courtyard at the heart of an Indian home, where guests are
            welcomed. Aangan Stay brings travellers into real homes across India, and helps
            the families who live there host them well.
          </Text>
          <Text style={[styles.body, { marginTop: 12 }]}>
            Every price is in rupees with GST included. Before a host is paid, they verify their
            Aadhaar and their bank account or UPI ID, and we keep their PAN on file. House rules
            are shown before you book, and your booking is confirmed the moment you pay by UPI, card or net banking.
          </Text>
          <TouchableOpacity onPress={() => openWeb(`${WEB_BASE}/about`)} style={{ marginTop: 12 }}>
            <Text style={[styles.body, { color: Colors.terra, fontWeight: "700" }]}>Read more about us</Text>
          </TouchableOpacity>
        </View>

        {/* Quick links */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Legal</Text>
          <LinkRow
            icon="document-text-outline"
            label="Terms of Service"
            onPress={() => openWeb(`${WEB_BASE}/legal/terms`)}
          />
          <LinkRow
            icon="shield-outline"
            label="Privacy Policy"
            onPress={() => openWeb(`${WEB_BASE}/legal/privacy`)}
          />
          <LinkRow
            icon="close-circle-outline"
            label="Cancellation Policy"
            onPress={() => openWeb(`${WEB_BASE}/legal/cancellation`)}
          />
          <LinkRow
            icon="cash-outline"
            label="Refund Policy"
            onPress={() => openWeb(`${WEB_BASE}/legal/refunds`)}
          />
          <LinkRow
            icon="cube-outline"
            label="Shipping & Delivery Policy"
            onPress={() => openWeb(`${WEB_BASE}/legal/shipping`)}
          />
        </View>

        {/* Contact */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Contact Us</Text>
          <LinkRow
            icon="mail-outline"
            label={SUPPORT_EMAIL}
            onPress={() => Linking.openURL(`mailto:${SUPPORT_EMAIL}`)}
          />
          <LinkRow
            icon="call-outline"
            label={SUPPORT_PHONE}
            onPress={() => Linking.openURL(`tel:${SUPPORT_PHONE.replace(/\s+/g, "")}`)}
          />
          <LinkRow
            icon="business-outline"
            label="All contact details"
            onPress={() => openWeb(`${WEB_BASE}/legal/contact`)}
          />
          <LinkRow
            icon="briefcase-outline"
            label="Careers — work with us"
            onPress={() => openWeb(`${WEB_BASE}/careers`)}
          />
        </View>

        {/* Footer */}
        <Text style={styles.copyright}>{"©"} 2026 {COMPANY}</Text>
        <Text style={styles.copyright}>CIN {COMPANY_CIN}</Text>
        <Text style={styles.copyright}>GSTIN {COMPANY_GSTIN}</Text>
        <Text style={styles.copyright}>{COMPANY_OFFICE}</Text>
        <Text style={styles.motto}>अपना आँगन, सारे जहाँ में</Text>
        <View style={{ height: 40 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

function LinkRow({
  icon,
  label,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity style={styles.linkRow} onPress={onPress} activeOpacity={0.7}>
      <Ionicons name={icon} size={18} color={Colors.terra} />
      <Text style={styles.linkLabel}>{label}</Text>
      <Ionicons name="chevron-forward" size={14} color={Colors.charcoal3} />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.cream },
  content: { paddingHorizontal: 16 },
  hero: { alignItems: "center", paddingTop: 24, paddingBottom: 28 },
  logoCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: Colors.terra,
    alignItems: "center",
    justifyContent: "center",
    ...Shadows.card,
  },
  logoText: { fontSize: 36, fontWeight: "800", color: "#fff" },
  appName: { fontSize: 28, fontWeight: "800", color: Colors.charcoal, marginTop: 16 },
  tagline: { fontSize: 14, color: Colors.charcoal2, marginTop: 4, textAlign: "center" },
  version: { fontSize: 12, color: Colors.charcoal3, marginTop: 8 },
  card: {
    backgroundColor: Colors.paper,
    borderRadius: Radius.xl,
    borderWidth: 1,
    borderColor: Colors.edge,
    padding: 20,
    marginBottom: 16,
    ...Shadows.card,
  },
  cardTitle: { fontSize: 16, fontWeight: "800", color: Colors.charcoal, marginBottom: 12 },
  body: { fontSize: 14, color: Colors.charcoal2, lineHeight: 22 },
  linkRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: Colors.edge,
    gap: 12,
  },
  linkLabel: { flex: 1, fontSize: 14, fontWeight: "600", color: Colors.charcoal },
  copyright: { textAlign: "center", fontSize: 11, color: Colors.charcoal3, marginTop: 8 },
  motto: { textAlign: "center", fontSize: 12, color: Colors.charcoal3, marginTop: 4 },
});
