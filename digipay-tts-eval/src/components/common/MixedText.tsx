import { mixedParts, textDirection } from '../../utils/bidi';

export function MixedText({ text }: { text: string }) {
  return text.split('\n').map((line, index) => {
    const dir = textDirection(line);
    return (
      <bdi key={index} dir={dir} className="mixed-text">
        {index > 0 && '\n'}
        {dir === 'ltr' ? line : mixedParts(line).map((part, i) =>
          i % 2 ? <bdi key={i} dir="ltr">{part}</bdi> : part)}
      </bdi>
    );
  });
}
