import React, { useState } from 'react';
import { Pressable, StyleSheet, Switch, View } from 'react-native';
import { api } from '../api/client';
import { CURRENCIES } from '../api/types';
import { Banner, Button, Card, ErrorText, Icon, KeyValue, Screen, T } from '../components/ui';
import { CURRENCY_NAME, SYMBOL } from '../lib/format';
import { testPage } from '../lib/receipt';
import { usePrinter } from '../native/usePrinter';
import { useNav } from '../navigation';
import { useMe, useSession } from '../state/session';
import { colors, space } from '../theme';

/** Only what a till needs: this terminal, the printer, and unpairing. */
export function SettingsScreen() {
  const nav = useNav();
  const me = useMe();
  const { prefs, setPrefs, unpair } = useSession();
  const printer = usePrinter();
  const [confirming, setConfirming] = useState(false);

  return (
    <Screen title="Settings" onBack={nav.pop}>
      <T v="caption" style={styles.section}>THIS TERMINAL</T>
      <Card>
        <KeyValue label="Business" value={me.merchantName} />
        <KeyValue label="Terminal" value={me.deviceName} />
        <KeyValue label="Server" value={api.server().replace(/^https?:\/\//, '')} />
      </Card>

      <T v="caption" style={styles.section}>SALES</T>
      <Card>
        <T v="label">Charge in</T>
        <View style={{ marginTop: space.sm }} accessibilityRole="radiogroup">
          {CURRENCIES.map((c) => {
            const selected = prefs.currency === c;
            return (
              <Pressable
                key={c}
                onPress={() => setPrefs({ currency: c })}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                style={({ pressed }) => [styles.currency, pressed && { backgroundColor: colors.muted }]}
              >
                <T v="label" style={{ width: 40 }}>{SYMBOL[c]}</T>
                <T v="body" style={{ flex: 1 }}>{CURRENCY_NAME[c]}</T>
                {selected ? <Icon name="check" size={18} color={colors.primary} /> : null}
              </Pressable>
            );
          })}
        </View>
        <T v="small" style={{ marginTop: space.sm }}>
          {prefs.currency === 'USD'
            ? 'You receive exactly this many USDC.'
            : 'You receive the USDC value, at the live CoinGecko rate when the customer pays.'}
        </T>
      </Card>

      <T v="caption" style={styles.section}>RECEIPT PRINTER</T>
      <Card>
        {printer.available === false ? (
          <Banner tone="neutral" title="No printer found">
            This device has no built-in receipt printer. Sales still work; customers keep their receipt link instead.
          </Banner>
        ) : (
          <>
            <Pressable style={styles.toggleRow} onPress={() => setPrefs({ autoPrint: !prefs.autoPrint })} accessibilityRole="switch">
              <View style={{ flex: 1 }}>
                <T v="label">Print receipt automatically</T>
                <T v="small">When a payment completes on this terminal</T>
              </View>
              <Switch
                value={prefs.autoPrint}
                onValueChange={(autoPrint) => setPrefs({ autoPrint })}
                trackColor={{ true: colors.primary, false: colors.accent }}
                thumbColor={colors.card}
              />
            </Pressable>
            <Button
              label={printer.printing ? 'Printing…' : 'Print a test page'}
              variant="outline"
              size="md"
              icon="printer"
              disabled={printer.printing || printer.available === null}
              onPress={() => printer.print(testPage(me))}
              style={{ marginTop: space.md }}
            />
            <ErrorText error={printer.error} />
          </>
        )}
      </Card>

      <T v="caption" style={styles.section}>PAIRING</T>
      <Card>
        <T v="small">
          Unpairing signs this terminal out. Past sales stay in your dashboard. To pair again you&apos;ll need a new code.
        </T>
        {confirming ? (
          <View style={{ flexDirection: 'row', gap: space.sm, marginTop: space.md }}>
            <Button label="Keep" variant="secondary" size="md" onPress={() => setConfirming(false)} style={{ flex: 1 }} />
            <Button label="Unpair now" variant="destructive" size="md" onPress={() => unpair()} style={{ flex: 1 }} />
          </View>
        ) : (
          <Button label="Unpair this terminal" variant="destructive" size="md" icon="log-out" onPress={() => setConfirming(true)} style={{ marginTop: space.md }} />
        )}
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  section: { marginTop: space.xl, marginBottom: space.sm, letterSpacing: 0.6 },
  currency: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, paddingHorizontal: 4, borderRadius: 10 },
  toggleRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
});
