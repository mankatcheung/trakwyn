import React, { useMemo } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useApplicationRoute } from '../../../components/navigation/applicationRoute';
import { useTranslation } from 'react-i18next';
import { useDeleteOffer, useOffers } from '../hooks/useOfferQueries';
import { PencilIcon, TrashIcon } from '../components/OfferIcons';
import { FloatingActionButton } from '../../../components/FloatingActionButton';
import { QuotaHint } from '../../quota/components/QuotaHint';
import { useQuotaFull } from '../../quota/hooks/useQuotaState';
import { formatSalary } from '../lib/formatSalary';
import { getErrorMessage } from '../../../lib/errors';
import { useTheme } from '../../../theme/ThemeContext';
import type { ThemeColors } from '../../../theme/colors';
import { useLanguage } from '../../../i18n/LanguageContext';
import { radius } from '../../../theme/spacing';
import { fontSizes, lineHeights, tabularNums } from '../../../theme/typography';

export function OffersScreen() {
  const { t } = useTranslation('offers');
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { resolvedLanguage } = useLanguage();
  const router = useRouter();
  const applicationPath = useApplicationRoute();
  const { id: applicationId } = useLocalSearchParams<{ id: string }>();
  const { data: offers, isLoading, isError, error } = useOffers(applicationId);
  const deleteOffer = useDeleteOffer(applicationId);

  const items = offers ?? [];
  const offersFull = useQuotaFull('offers', items.length);

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <QuotaHint resource="offers" used={items.length} />
      {isLoading ? (
        <ActivityIndicator style={styles.loading} size="large" color={colors.primary} />
      ) : isError ? (
        <Text style={styles.error}>{getErrorMessage(error)}</Text>
      ) : items.length === 0 ? (
        <Text style={styles.emptyText}>{t('emptyText')}</Text>
      ) : (
        items.map((offer) => (
          <View key={offer.id} style={styles.offerCard} testID={`offer-${offer.id}`}>
            <View style={styles.offerCardHeader}>
              <View style={styles.offerCardBody}>
                <Text style={styles.offerSalary}>
                  {formatSalary(offer.baseSalary, offer.currency, offer.period, resolvedLanguage)}
                </Text>
                {offer.bonus ? (
                  <Text style={styles.offerMeta}>
                    {t('bonusSuffix', {
                      amount: formatSalary(
                        offer.bonus,
                        offer.currency,
                        offer.period,
                        resolvedLanguage,
                      ),
                    })}
                  </Text>
                ) : null}
                {offer.equity ? (
                  <Text style={styles.offerMeta}>{t('equityLabel', { value: offer.equity })}</Text>
                ) : null}
                {offer.benefits ? (
                  <Text style={styles.offerMeta}>
                    {t('benefitsLabel', { value: offer.benefits })}
                  </Text>
                ) : null}
                {offer.notes ? <Text style={styles.offerNotes}>{offer.notes}</Text> : null}
              </View>
              <View style={styles.offerActions}>
                <Pressable
                  style={styles.iconButton}
                  onPress={() =>
                    router.push(applicationPath(applicationId, 'offers', offer.id, 'edit'))
                  }
                  hitSlop={8}
                  testID={`edit-offer-${offer.id}`}
                >
                  <PencilIcon color={colors.textFaint} size={18} />
                </Pressable>
                <Pressable
                  style={styles.iconButton}
                  onPress={() => deleteOffer.mutate(offer.id)}
                  hitSlop={8}
                  testID={`delete-offer-${offer.id}`}
                >
                  <TrashIcon color={colors.textFaint} size={18} />
                </Pressable>
              </View>
            </View>
          </View>
        ))
      )}

      <FloatingActionButton
        onPress={() => router.push(applicationPath(applicationId, 'offers', 'new'))}
        disabled={offersFull}
        accessibilityLabel={t('addOffer')}
        testID="add-offer-button"
      />
    </ScrollView>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    content: { padding: 16, gap: 16, paddingBottom: 40 },
    loading: { marginTop: 24 },
    emptyText: {
      fontSize: fontSizes.body,
      color: colors.textFaint,
      textAlign: 'center',
      paddingVertical: 24,
    },
    error: {
      color: colors.danger,
      backgroundColor: colors.dangerSurface,
      borderRadius: radius.control,
      padding: 12,
      fontSize: fontSizes.body,
    },
    offerCard: {
      backgroundColor: colors.surface,
      borderRadius: radius.panel,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 20,
    },
    offerCardHeader: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
    offerCardBody: { flex: 1 },
    offerSalary: {
      fontVariant: tabularNums,
      fontSize: fontSizes.display,
      fontWeight: '500',
      color: colors.text,
    },
    offerMeta: {
      fontSize: fontSizes.body,
      color: colors.textSubtle,
      marginTop: 4,
      lineHeight: lineHeights.body,
    },
    offerNotes: { fontSize: fontSizes.meta, color: colors.textFaint, marginTop: 8 },
    offerActions: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
    iconButton: { padding: 2 },
  });
}
