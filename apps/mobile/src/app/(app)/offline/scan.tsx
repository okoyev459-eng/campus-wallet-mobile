import { useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { AppButton } from '@/components/ui/AppButton';
import { AppHeader } from '@/components/ui/AppHeader';
import { Card } from '@/components/ui/Card';
import { Icon } from '@/components/ui/Icon';
import { Screen } from '@/components/ui/Screen';
import { TestModeBanner } from '@/components/ui/TestModeBanner';
import { TextField } from '@/components/ui/TextField';
import { testCredentials } from '@/constants/config';
import { colors, fonts, radius, spacing, typography } from '@/constants/theme';
import { services } from '@/services';
import { getErrorMessage } from '@/utils/errors';

function extractQrCode(data: string): string {
  const testPayload = data.match(/QR-[A-Z0-9]{4}-[A-Z0-9]{4}/i);
  if (testPayload) return testPayload[0].toUpperCase();
  return data.trim();
}

export default function ScanQrScreen() {
  const router = useRouter();
  const [permission, requestPermission] = useCameraPermissions();
  const [manualCode, setManualCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [resolving, setResolving] = useState(false);
  const busyRef = useRef(false);

  const resolveCode = async (rawCode: string) => {
    if (busyRef.current) return;
    const code = extractQrCode(rawCode);
    if (!code) {
      setError('Scan a QR code or enter the code by hand.');
      return;
    }
    busyRef.current = true;
    setResolving(true);
    setError(null);
    try {
      const preview = await services.qr.resolveIncoming(code);
      router.push({ pathname: '/offline/confirm', params: { code: preview.code } });
    } catch (e) {
      setError(getErrorMessage(e, 'This QR code is not valid.'));
    } finally {
      busyRef.current = false;
      setResolving(false);
    }
  };

  const frame = (
    <View style={styles.scanner}>
      {permission?.granted ? (
        <CameraView
          style={StyleSheet.absoluteFill}
          facing="back"
          barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
          onBarcodeScanned={({ data }) => {
            if (!busyRef.current) resolveCode(data);
          }}
        />
      ) : (
        <View style={styles.permissionBox}>
          {permission === null ? (
            <ActivityIndicator color={colors.white} />
          ) : (
            <>
              <Icon name="camera-outline" size={34} color="#DDD6FE" />
              <Text style={styles.permissionText}>
                Allow camera access to scan QR codes. You can also enter the code below.
              </Text>
              {permission?.canAskAgain !== false ? (
                <AppButton title="Allow camera" onPress={requestPermission} variant="white" small />
              ) : (
                <Text style={styles.permissionText}>
                  Camera access is blocked. Turn it on in your phone settings, or enter the code below.
                </Text>
              )}
            </>
          )}
        </View>
      )}
      <View pointerEvents="none" style={styles.scanFrame}>
        <View style={[styles.corner, styles.topLeft]} />
        <View style={[styles.corner, styles.topRight]} />
        <View style={[styles.corner, styles.bottomLeft]} />
        <View style={[styles.corner, styles.bottomRight]} />
      </View>
      {resolving ? (
        <View style={styles.scanningOverlay}>
          <ActivityIndicator color={colors.white} />
          <Text style={styles.scanningText}>Checking the QR code…</Text>
        </View>
      ) : null}
    </View>
  );

  return (
    <Screen contentStyle={styles.content}>
      <AppHeader
        back
        title="Scan QR code"
        onBack={() => (router.canGoBack() ? router.back() : router.replace('/offline'))}
        right={<Icon name="qrcode-scan" size={19} color={colors.primary} />}
      />

      <TestModeBanner compact text="TEST MODE · Scan or type a test QR code. No offline settlement or cryptographic check is done on this phone." />

      <Text style={styles.lead}>
        Ask the other person to show their Campus Wallet QR code. The money enters your Offline Vault.
      </Text>

      {frame}

      {error ? (
        <View style={styles.errorBox} accessibilityLiveRegion="polite">
          <Icon name="alert-circle-outline" size={18} color={colors.error} />
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}

      <Card style={styles.manualCard}>
        <Text style={styles.manualTitle}>Enter QR code by hand</Text>
        <TextField
          placeholder="QR-XXXX-XXXX"
          value={manualCode}
          onChangeText={(value) => {
            setManualCode(value.toUpperCase());
            if (error) setError(null);
          }}
          autoCapitalize="characters"
          autoCorrect={false}
          icon="qrcode-edit"
          returnKeyType="go"
          onSubmitEditing={() => resolveCode(manualCode)}
        />
        <AppButton
          title="Continue"
          onPress={() => resolveCode(manualCode)}
          loading={resolving}
          disabled={manualCode.trim().length < 4}
          style={{ marginTop: spacing.md }}
        />
        <AppButton
          title={`Use test code ${testCredentials.incomingQr}`}
          onPress={() => {
            setManualCode(testCredentials.incomingQr);
            resolveCode(testCredentials.incomingQr);
          }}
          variant="soft"
          small
          icon="flask-outline"
          style={{ marginTop: spacing.sm }}
        />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.md },
  lead: { ...typography.body, color: colors.textMuted, lineHeight: 20 },
  scanner: {
    height: 300,
    borderRadius: radius.xl,
    backgroundColor: colors.darkStart,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  permissionBox: { alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.xl },
  permissionText: { textAlign: 'center', fontFamily: fonts.body, fontSize: 12.5, lineHeight: 18, color: '#DDD6FE' },
  scanFrame: {
    position: 'absolute',
    width: 190,
    height: 190,
    borderRadius: radius.lg,
  },
  corner: { position: 'absolute', width: 28, height: 28, borderColor: colors.lavender },
  topLeft: { top: 0, left: 0, borderTopWidth: 3, borderLeftWidth: 3, borderTopLeftRadius: 10 },
  topRight: { top: 0, right: 0, borderTopWidth: 3, borderRightWidth: 3, borderTopRightRadius: 10 },
  bottomLeft: { bottom: 0, left: 0, borderBottomWidth: 3, borderLeftWidth: 3, borderBottomLeftRadius: 10 },
  bottomRight: { bottom: 0, right: 0, borderBottomWidth: 3, borderRightWidth: 3, borderBottomRightRadius: 10 },
  scanningOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(27,11,59,0.65)',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  scanningText: { fontFamily: fonts.bodySemiBold, fontSize: 12.5, color: colors.white },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.errorContainer,
    borderRadius: 8,
    padding: spacing.md,
  },
  errorText: { flex: 1, fontFamily: fonts.bodyMedium, fontSize: 12.5, lineHeight: 18, color: colors.onErrorContainer },
  manualCard: { padding: spacing.lg },
  manualTitle: { fontFamily: fonts.bodySemiBold, fontSize: 13, color: colors.text, marginBottom: spacing.sm },
});
