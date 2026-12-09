import React from 'react';
import { render } from '@testing-library/react-native';
import { Check } from 'lucide-react-native';
import { Icon, ICON_SIZE, ICON_SIZE_SMALL, ICON_STROKE_WIDTH } from '../Icon';

const VIEW_BOX = 24;

async function rendered(element: React.ReactElement) {
  const json = (await render(element)).toJSON();
  if (!json || Array.isArray(json)) throw new Error('expected one root element');
  return json.props as { width: number; fill: string; stroke: string; strokeWidth: number };
}

/** The stroke as drawn on screen: lucide scales it into the 24-unit view box. */
const drawnStroke = (p: { width: number; strokeWidth: number }) =>
  (p.strokeWidth * p.width) / VIEW_BOX;

describe('Icon', () => {
  it('draws every glyph at a 1.5 stroke whatever its size, so icons match', async () => {
    expect(ICON_STROKE_WIDTH).toBe(1.5);
    expect(drawnStroke(await rendered(<Icon icon={Check} color="#123456" />))).toBeCloseTo(1.5);
    const small = await rendered(<Icon icon={Check} color="#123456" size={ICON_SIZE_SMALL} />);
    expect(drawnStroke(small)).toBeCloseTo(1.5);
  });

  it('defaults to 18 and passes the text-role colour through', async () => {
    const props = await rendered(<Icon icon={Check} color="#123456" />);
    expect(ICON_SIZE).toBe(18);
    expect(props.width).toBe(18);
    expect(props.stroke).toBe('#123456');
  });

  it('is outline unless a fill is asked for', async () => {
    expect((await rendered(<Icon icon={Check} color="#111" />)).fill).toBe('none');
    expect((await rendered(<Icon icon={Check} color="#111" fill="#222" />)).fill).toBe('#222');
  });
});
