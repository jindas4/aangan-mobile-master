// Channel managers (Homeyhuts…) connected over the partner API. Same as the
// website's app/host/listings/[id]/calendar/ChannelManagers.tsx; server side is
// backend/app/api/routes_channel.py.
import { useEffect, useState } from "react";
import { View, Text, StyleSheet, TouchableOpacity, Linking } from "react-native";
import * as Clipboard from "expo-clipboard";
import { Ionicons } from "@expo/vector-icons";
import { api, WEB_BASE, type ChannelConnection, type ChannelConnectCode } from "@/lib/api";
import { Colors, Radius } from "@/constants/Colors";
import { ConfirmModal } from "@/components/ConfirmModal";

export function ChannelManagers({ listingId }: { listingId: string }) {
  const [conns, setConns] = useState<ChannelConnection[] | null>(null);
  const [code, setCode] = useState<ChannelConnectCode | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [confirm, setConfirm] = useState<ChannelConnection | null>(null);

  const load = async () => {
    try { setConns((await api<{ connections: ChannelConnection[] }>(`/api/listings/${listingId}/channels`)).connections); }
    catch (e: any) { setError(e.message || "Couldn't load channel managers"); }
  };
  useEffect(() => { load(); }, [listingId]);

  const makeCode = async () => {
    setBusy("code"); setError(null); setCopied(false);
    try { setCode(await api<ChannelConnectCode>(`/api/listings/${listingId}/channels/code`, { method: "POST" })); }
    catch (e: any) { setError(e.message); }
    finally { setBusy(null); }
  };

  const disconnect = async () => {
    const c = confirm;
    if (!c) return;
    setBusy(c.partner_id); setError(null);
    try { await api(`/api/listings/${listingId}/channels/${c.partner_id}`, { method: "DELETE" }); await load(); }
    catch (e: any) { setError(e.message); }
    finally { setBusy(null); setConfirm(null); }
  };

  const copyCode = async () => {
    if (!code) return;
    await Clipboard.setStringAsync(code.code);
    setCopied(true); setTimeout(() => setCopied(false), 2000);
  };

  const mins = code ? Math.max(0, Math.round((new Date(code.expires_at).getTime() - Date.now()) / 60000)) : 0;

  return (
    <View style={styles.card}>
      <Text style={styles.kicker}>CHANNEL MANAGERS</Text>
      <Text style={styles.title}>Use a channel manager like Homeyhuts?</Text>
      <Text style={styles.help}>
        Connect it to this home and it keeps your dates in step with Aangan Stay straight away, with no calendar
        links to copy. Make a code here and type it into your channel manager.
      </Text>

      {error && <Text style={styles.err}>{error}</Text>}

      {conns?.map((c) => (
        <View key={c.partner_id} style={styles.row}>
          <View style={{ flex: 1 }}>
            <Text style={styles.name}>{c.partner_name}</Text>
            <Text style={styles.meta}>
              Connected {new Date(c.connected_at).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
              {c.external_ref ? ` · their ID ${c.external_ref}` : ""}
            </Text>
            {!!c.priced_nights && (
              <Text style={styles.priced}>
                Sets your price for {c.priced_nights} upcoming night{c.priced_nights === 1 ? "" : "s"}. Change those prices there.
              </Text>
            )}
          </View>
          <TouchableOpacity onPress={() => setConfirm(c)} disabled={busy !== null} hitSlop={8}>
            <Text style={styles.disconnect}>Disconnect</Text>
          </TouchableOpacity>
        </View>
      ))}

      <TouchableOpacity style={[styles.btn, busy !== null && { opacity: 0.4 }]} onPress={makeCode} disabled={busy !== null}>
        <Text style={styles.btnText}>{busy === "code" ? "Making…" : code ? "Make a new code" : "Make a connect code"}</Text>
      </TouchableOpacity>
      {code && (
        <TouchableOpacity style={styles.codeBox} onPress={copyCode} accessibilityLabel={`Connect code ${code.code}, tap to copy`}>
          <Text style={styles.code} selectable>{code.code}</Text>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
            <Ionicons name={copied ? "checkmark" : "copy-outline"} size={14} color={Colors.charcoal3} />
            <Text style={styles.meta}>{copied ? "Copied" : `works once, for ${mins} min`}</Text>
          </View>
        </TouchableOpacity>
      )}

      <Text style={[styles.small, { marginTop: 8 }]}>
        Your channel manager can see this home's details, prices, booked dates and party sizes, never guests' names
        or contact details. It can close dates, set prices and minimum stays, and change your base price. Disconnecting
        opens the dates it closed and removes its date prices; a base price or minimum stay it changed stays as it is.{" "}
        <Text style={{ textDecorationLine: "underline" }} onPress={() => Linking.openURL(`${WEB_BASE}/partners/api`)}>
          Partner API docs
        </Text>
      </Text>

      {confirm && (
        <ConfirmModal
          title={`Disconnect ${confirm.partner_name}?`}
          message="Dates it closed will open for booking again, and it stops updating this home."
          confirmLabel="Disconnect"
          destructive
          busy={busy !== null}
          onConfirm={disconnect}
          onClose={() => setConfirm(null)}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { padding: 14, marginTop: 16, borderWidth: 1, borderColor: Colors.edge, borderRadius: Radius.md, backgroundColor: Colors.paper, gap: 6 },
  kicker: { fontSize: 11, fontWeight: "800", letterSpacing: 1, color: Colors.terra },
  title: { fontSize: 18, fontWeight: "800", color: Colors.charcoal },
  help: { fontSize: 12.5, color: Colors.charcoal2, lineHeight: 18 },
  err: { fontSize: 12.5, fontWeight: "700", color: Colors.error, marginTop: 4 },
  row: { flexDirection: "row", alignItems: "center", gap: 12, borderWidth: 1, borderColor: Colors.edge, borderRadius: Radius.sm, padding: 10, marginTop: 4 },
  name: { fontSize: 14, fontWeight: "700", color: Colors.charcoal },
  meta: { fontSize: 12, color: Colors.charcoal3 },
  priced: { fontSize: 12, color: Colors.charcoal2, marginTop: 2 },
  disconnect: { fontSize: 12, fontWeight: "800", color: Colors.error },
  btn: { alignSelf: "flex-start", paddingHorizontal: 16, paddingVertical: 10, borderRadius: 999, backgroundColor: Colors.charcoal, marginTop: 6 },
  btnText: { fontSize: 13, fontWeight: "800", color: Colors.paper },
  codeBox: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10, padding: 12, borderRadius: Radius.sm, backgroundColor: Colors.cream, borderWidth: 1, borderColor: Colors.edge },
  code: { fontSize: 22, fontWeight: "800", letterSpacing: 3, color: Colors.charcoal, fontFamily: "Courier" },
  small: { fontSize: 11.5, color: Colors.charcoal3, lineHeight: 16 },
});
