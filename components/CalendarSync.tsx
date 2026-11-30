// Two-way calendar sync with Airbnb, Agoda, Booking.com and others over iCal
// links. Same behaviour as the website's
// app/host/listings/[id]/calendar/CalendarSync.tsx; server side is
// backend/app/services/calendar_sync.py.
import { useEffect, useState } from "react";
import { View, Text, StyleSheet, TextInput, TouchableOpacity, Share, ActivityIndicator, Linking } from "react-native";
import * as Clipboard from "expo-clipboard";
import { Ionicons } from "@expo/vector-icons";
import { api, WEB_BASE, type CalendarFeed, type CalendarSync as SyncState } from "@/lib/api";
import { Colors, Radius } from "@/constants/Colors";
import { ConfirmModal } from "@/components/ConfirmModal";

const SITES = ["Airbnb", "Agoda", "Booking.com", "MakeMyTrip", "Goibibo", "Vrbo", "Other"] as const;

function ago(iso: string | null | undefined): string {
  if (!iso) return "not yet";
  const mins = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  const h = Math.round(mins / 60);
  if (h < 24) return `${h} hour${h === 1 ? "" : "s"} ago`;
  const d = Math.round(h / 24);
  return `${d} day${d === 1 ? "" : "s"} ago`;
}

type Confirm = { kind: "reset" } | { kind: "remove"; feed: CalendarFeed } | null;

export function CalendarSync({ listingId }: { listingId: string }) {
  const [state, setState] = useState<SyncState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [site, setSite] = useState<string>("Airbnb");
  const [otherName, setOtherName] = useState("");
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [confirm, setConfirm] = useState<Confirm>(null);

  const load = async () => {
    try { setState(await api<SyncState>(`/api/listings/${listingId}/calendar-sync`)); }
    catch (e: any) { setError(e.message || "Couldn't load calendar sync"); }
  };
  useEffect(() => { load(); }, [listingId]);

  const run = async (key: string, fn: () => Promise<void>) => {
    setBusy(key); setError(null);
    try { await fn(); } catch (e: any) { setError(e.message || "Something went wrong. Please try again."); }
    finally { setBusy(null); }
  };

  const copy = async () => {
    if (!state) return;
    await Clipboard.setStringAsync(state.export_url);
    setCopied(true); setTimeout(() => setCopied(false), 2000);
  };

  const name = site === "Other" ? otherName.trim() : site;
  const canAdd = !!name && url.trim().length > 0 && busy === null;

  const add = () => run("add", async () => {
    await api(`/api/listings/${listingId}/calendar-sync/feeds`, { method: "POST", body: { name, url: url.trim() } });
    setUrl(""); setOtherName("");
    await load();
  });

  const syncNow = (f: CalendarFeed) => run(`sync-${f.id}`, async () => {
    await api(`/api/listings/${listingId}/calendar-sync/feeds/${f.id}/sync`, { method: "POST" });
    await load();
  });

  const onConfirm = () => {
    const c = confirm;
    if (!c) return;
    if (c.kind === "reset") {
      run("reset", async () => {
        setState(await api<SyncState>(`/api/listings/${listingId}/calendar-sync/reset-link`, { method: "POST" }));
      }).finally(() => setConfirm(null));
    } else {
      run(`del-${c.feed.id}`, async () => {
        await api(`/api/listings/${listingId}/calendar-sync/feeds/${c.feed.id}`, { method: "DELETE" });
        await load();
      }).finally(() => setConfirm(null));
    }
  };

  return (
    <View style={styles.card}>
      <Text style={styles.kicker}>CALENDAR SYNC</Text>
      <Text style={styles.title}>Listed on Airbnb, Agoda or Booking.com too?</Text>
      <Text style={styles.help}>
        Connect their calendars both ways: Aangan Stay bookings then block the dates on those sites, and their
        bookings block the dates here. Only booked dates are shared, never prices or guest details.{" "}
        <Text style={{ fontWeight: "700", textDecorationLine: "underline" }} accessibilityRole="link"
              onPress={() => Linking.openURL(`${WEB_BASE}/host/guide/calendar-sync`)}>
          Step-by-step guide
        </Text>
      </Text>

      {error && <Text style={styles.err}>{error}</Text>}

      {/* Export */}
      <Text style={styles.step}>1. Your Aangan Stay calendar link</Text>
      <Text style={styles.help}>
        Paste this into the other site, where it says Import calendar or Sync calendars.
      </Text>
      <Text style={styles.link} selectable numberOfLines={2}>{state?.export_url || "Loading…"}</Text>
      <View style={styles.row}>
        <TouchableOpacity style={styles.btnDark} onPress={copy} disabled={!state} accessibilityLabel="Copy your calendar link">
          <Ionicons name={copied ? "checkmark" : "copy-outline"} size={15} color={Colors.paper} />
          <Text style={styles.btnDarkText}>{copied ? "Copied" : "Copy"}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.btnLine} disabled={!state}
                          onPress={() => state && Share.share({ message: state.export_url })}>
          <Ionicons name="share-outline" size={15} color={Colors.charcoal} />
          <Text style={styles.btnLineText}>Share</Text>
        </TouchableOpacity>
      </View>
      <TouchableOpacity onPress={() => setConfirm({ kind: "reset" })} disabled={!state || busy !== null}>
        <Text style={styles.small}><Text style={styles.smallStrong}>Make a new link</Text> · only if this one was shared by mistake</Text>
      </TouchableOpacity>

      {/* Import */}
      <Text style={[styles.step, { marginTop: 14 }]}>2. Other sites' calendar links</Text>
      <Text style={styles.help}>
        On the other site, copy its calendar export link (it usually ends in .ics) and add it here. We check these
        links every 15 minutes.
      </Text>

      {state?.feeds.map((f) => (
        <View key={f.id} style={styles.feed}>
          <View style={styles.feedTop}>
            <View style={{ flex: 1 }}>
              <Text style={styles.feedName}>{f.name}</Text>
              <Text style={[styles.feedMeta, f.last_status === "error" && { color: Colors.error }]}>
                {f.last_status === "error"
                  ? f.last_error
                  : `Synced ${ago(f.last_synced_at)} · ${f.event_count} booking${f.event_count === 1 ? "" : "s"}`}
              </Text>
            </View>
            <TouchableOpacity onPress={() => syncNow(f)} disabled={busy !== null} hitSlop={8}>
              <Text style={styles.action}>{busy === `sync-${f.id}` ? "Syncing…" : "Sync now"}</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => setConfirm({ kind: "remove", feed: f })} disabled={busy !== null} hitSlop={8}>
              <Text style={[styles.action, { color: Colors.error }]}>Remove</Text>
            </TouchableOpacity>
          </View>
          {(f.conflict_count ?? 0) > 0 && (
            <Text style={styles.conflict}>
              ⚠ {f.conflict_count} {f.name} booking{f.conflict_count === 1 ? " overlaps" : "s overlap"} an Aangan Stay
              booking. Move or cancel one of them.
            </Text>
          )}
        </View>
      ))}

      <View style={styles.chips}>
        {SITES.map((s) => (
          <TouchableOpacity key={s} onPress={() => setSite(s)} style={[styles.chip, site === s && styles.chipOn]}>
            <Text style={[styles.chipText, site === s && styles.chipTextOn]}>{s}</Text>
          </TouchableOpacity>
        ))}
      </View>
      {site === "Other" && (
        <TextInput value={otherName} onChangeText={setOtherName} maxLength={40} placeholder="Site name"
                   placeholderTextColor={Colors.charcoal3} style={styles.input} accessibilityLabel="Site name" />
      )}
      <TextInput value={url} onChangeText={setUrl} placeholder="https://… .ics" placeholderTextColor={Colors.charcoal3}
                 autoCapitalize="none" autoCorrect={false} keyboardType="url" style={styles.input}
                 accessibilityLabel="Calendar link" />
      <TouchableOpacity style={[styles.btnDark, styles.addBtn, !canAdd && { opacity: 0.4 }]} onPress={add} disabled={!canAdd}>
        {busy === "add" ? <ActivityIndicator size="small" color={Colors.paper} /> : null}
        <Text style={styles.btnDarkText}>{busy === "add" ? "Checking…" : `Add ${name || "calendar"}`}</Text>
      </TouchableOpacity>

      <Text style={[styles.small, { marginTop: 10 }]}>
        Other sites read your Aangan Stay link on their own schedule, often every 1 to 4 hours, so a double booking is
        still possible in that window. If one happens we'll tell you straight away, in the app and by email.
      </Text>

      {confirm && (
        <ConfirmModal
          title={confirm.kind === "reset" ? "Make a new link?" : `Remove ${confirm.feed.name}?`}
          message={confirm.kind === "reset"
            ? "The old link stops working, so you'll need to paste the new one into every site that uses it."
            : `The dates the ${confirm.feed.name} calendar blocked will open for booking again.`}
          confirmLabel={confirm.kind === "reset" ? "Make new link" : "Remove"}
          destructive
          busy={busy !== null}
          onConfirm={onConfirm}
          onClose={() => setConfirm(null)}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { padding: 14, marginTop: 24, borderWidth: 1, borderColor: Colors.edge, borderRadius: Radius.md, backgroundColor: Colors.paper, gap: 6 },
  kicker: { fontSize: 11, fontWeight: "800", letterSpacing: 1, color: Colors.terra },
  title: { fontSize: 18, fontWeight: "800", color: Colors.charcoal },
  help: { fontSize: 12.5, color: Colors.charcoal2, lineHeight: 18 },
  err: { fontSize: 12.5, fontWeight: "700", color: Colors.error, marginTop: 4 },
  step: { fontSize: 14, fontWeight: "800", color: Colors.charcoal, marginTop: 8 },
  link: {
    fontSize: 12, color: Colors.charcoal2, backgroundColor: Colors.cream, borderWidth: 1, borderColor: Colors.edge,
    borderRadius: Radius.sm, paddingHorizontal: 10, paddingVertical: 8, fontFamily: "Courier",
  },
  row: { flexDirection: "row", gap: 8 },
  btnDark: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 999, backgroundColor: Colors.charcoal },
  btnDarkText: { fontSize: 13, fontWeight: "800", color: Colors.paper },
  btnLine: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 999, borderWidth: 1, borderColor: Colors.edgeStrong },
  btnLineText: { fontSize: 13, fontWeight: "800", color: Colors.charcoal },
  small: { fontSize: 11.5, color: Colors.charcoal3, lineHeight: 16 },
  smallStrong: { fontWeight: "800", color: Colors.charcoal2 },
  feed: { borderWidth: 1, borderColor: Colors.edge, borderRadius: Radius.sm, padding: 10, marginTop: 4 },
  feedTop: { flexDirection: "row", alignItems: "center", gap: 14 },
  feedName: { fontSize: 14, fontWeight: "700", color: Colors.charcoal },
  feedMeta: { fontSize: 12, color: Colors.charcoal3, marginTop: 1 },
  action: { fontSize: 12, fontWeight: "800", color: Colors.charcoal2 },
  conflict: { fontSize: 12, fontWeight: "700", color: Colors.error, marginTop: 6 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 6 },
  chip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, borderWidth: 1, borderColor: Colors.edgeStrong },
  chipOn: { backgroundColor: Colors.terra, borderColor: Colors.terra },
  chipText: { fontSize: 13, fontWeight: "700", color: Colors.charcoal2 },
  chipTextOn: { color: Colors.paper },
  input: {
    borderWidth: 1, borderColor: Colors.edgeStrong, borderRadius: Radius.sm, paddingHorizontal: 12, paddingVertical: 10,
    fontSize: 14, color: Colors.charcoal, backgroundColor: Colors.paper,
  },
  addBtn: { alignSelf: "flex-start", marginTop: 2 },
});
