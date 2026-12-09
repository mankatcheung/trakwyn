import { StyleSheet } from 'react-native';
import type { ThemeColors } from '../theme/colors';
import { radius } from '../theme/spacing';
import { fontSizes } from '../theme/typography';

/** Shared bottom-sheet chrome (backdrop, sheet card, list rows, cancel
 * button) used by every Modal-based picker/actions sheet across the app —
 * extracted from AiSettingsScreen's original ProviderPicker/ActionsSheet so
 * new sheets reuse it instead of
 * re-deriving the same values. */
export function createSheetStyles(colors: ThemeColors) {
  return StyleSheet.create({
    sheetBackdrop: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: 'rgba(0,0,0,0.4)',
    },
    sheetContainer: {
      flex: 1,
      justifyContent: 'flex-end',
    },
    sheet: {
      backgroundColor: colors.surface,
      borderTopLeftRadius: radius.panel,
      borderTopRightRadius: radius.panel,
      padding: 16,
      paddingBottom: 28,
      gap: 2,
    },
    sheetTitle: {
      fontSize: fontSizes.body,
      fontWeight: '500',
      color: colors.textFaint,
      marginBottom: 8,
    },
    sheetRow: {
      paddingVertical: 16,
      borderTopWidth: 1,
      borderTopColor: colors.border,
    },
    sheetRowText: { fontSize: fontSizes.title, color: colors.text },
    sheetRowTextSelected: { color: colors.primary, fontWeight: '500' },
    sheetRowMeta: { fontSize: fontSizes.meta, color: colors.textSubtle, marginTop: 2 },
    sheetCancel: {
      marginTop: 12,
      paddingVertical: 16,
      borderRadius: radius.control,
      backgroundColor: colors.surfaceAlt,
      alignItems: 'center',
    },
    sheetCancelText: { fontSize: fontSizes.title, fontWeight: '500', color: colors.text },
  });
}
