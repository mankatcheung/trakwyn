import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { StatCard } from './StatCard';

const GRID_GAP = 8;
/** Screen widths, in points at the default text size, from which a column count fits. */
const FIVE_COLUMN_MIN_WIDTH = 600;
const TWO_COLUMN_MIN_WIDTH = 200;

// Two on a phone, as on the web. Larger text needs the same room as a narrower
// screen, or a one-word label such as "Interviewing" breaks in the middle.
function columnsFor(width: number, fontScale: number): number {
  const effectiveWidth = width / fontScale;
  if (effectiveWidth >= FIVE_COLUMN_MIN_WIDTH) return 5;
  if (effectiveWidth >= TWO_COLUMN_MIN_WIDTH) return 2;
  return 1;
}

// Percentages as literals, so the type is a valid DimensionValue.
const SLOT_WIDTH: Record<number, `${number}%`> = {
  1: '100%',
  2: '50%',
  5: '20%',
};

interface Stat {
  label: string;
  value: number;
}

interface StatGridProps {
  stats: Stat[];
  loading: boolean;
}

export function StatGrid({ stats, loading }: StatGridProps) {
  const { width, fontScale } = useWindowDimensions();
  const columns = columnsFor(width, fontScale);
  // A card left alone on the last row takes the whole of it.
  const hasLoneLastCard = stats.length % columns === 1;
  return (
    <View style={styles.grid} testID="stat-grid">
      {stats.map(({ label, value }, index) => {
        const isLoneCard = hasLoneLastCard && index === stats.length - 1;
        return (
          <View
            key={label}
            style={[styles.slot, { width: isLoneCard ? SLOT_WIDTH[1] : SLOT_WIDTH[columns] }]}
            testID={`stat-slot-${label}`}
          >
            <StatCard label={label} value={value} loading={loading} />
          </View>
        );
      })}
    </View>
  );
}

// The gap is padding inside each slot, cancelled at the edges by the negative
// margin: with `gap` the percentage widths would overflow the row.
const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', margin: -GRID_GAP / 2 },
  slot: { padding: GRID_GAP / 2 },
});
